import '../helpers/vueComponents';
import { afterEach, expect, mock, test } from 'bun:test';
import { createRenderer, defineComponent, h, nextTick, ref } from 'vue';
import { createPinia } from 'pinia';
import { useUserStore } from '../../src/stores/auth';
import { createAppI18n } from '../../src/i18n';
import { stubFetch } from '../helpers/fetch';
const { default: Panel } = await import('../../src/components/MeasurementRecords.vue');
class Element {
  children: Element[] = [];
  parent: Element | null = null;
  props: Record<string, unknown> = {};
  text = '';
  value: string | number = '';
  type = '';
  focused = false;
  constructor(readonly tag: string) {}
  get options() {
    return this.children.filter((child) => child.tag === 'option');
  }
  focus() {
    this.focused = true;
  }
  getRootNode() {
    return {};
  }
  listeners: Record<string, (event: Event) => void> = {};
  addEventListener(name: string, callback: (event: Event) => void) {
    this.listeners[name] = callback;
  }
  open = false;
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
  }
  removeEventListener() {}
}
const renderer = createRenderer<Element, Element>({
  createElement: (tag) => new Element(tag),
  createText: (text) => Object.assign(new Element('text'), { text }),
  createComment: () => new Element('comment'),
  setText: (el, text) => {
    el.text = text;
  },
  setElementText: (el, text) => {
    el.text = text;
    el.children = [];
  },
  parentNode: (el) => el.parent,
  nextSibling: (el) => el.parent?.children[el.parent.children.indexOf(el) + 1] ?? null,
  patchProp: (el, key, _old, value: unknown) => {
    el.props[key] = value;
  },
  insert: (el, parent, anchor) => {
    el.parent = parent;
    const index = anchor ? parent.children.indexOf(anchor) : -1;
    parent.children.splice(index < 0 ? parent.children.length : index, 0, el);
  },
  remove: (el) => {
    if (el.parent) el.parent.children.splice(el.parent.children.indexOf(el), 1);
  },
});
const globals = globalThis as unknown as Record<string, unknown>;
const originalDocument = globals.Document;
const originalShadowRoot = globals.ShadowRoot;
const originalFetch = globalThis.fetch;
const originalStorage = globalThis.localStorage;
let cleanup = () => {};
afterEach(() => {
  cleanup();
  globals.Document = originalDocument;
  globals.ShadowRoot = originalShadowRoot;
  globalThis.fetch = originalFetch;
  globalThis.localStorage = originalStorage;
});

async function flush() {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await nextTick();
}
function mount() {
  globals.Document = class {};
  globals.ShadowRoot = class {};
  globalThis.localStorage = {
    getItem: () => null,
    setItem() {},
    removeItem() {},
    clear() {},
    key: () => null,
    length: 0,
  };
  const pinia = createPinia();
  const scope = ref<'yearly' | 'lifetime'>('yearly');
  const year = ref(2026);
  const typeId = ref(1);
  const app = renderer.createApp({
    render: () => h(Panel, { scope: scope.value, year: year.value, typeId: typeId.value }),
  });
  app.use(pinia);
  const i18n = createAppI18n('en');
  app.use(i18n);
  app.component(
    'router-link',
    defineComponent({
      props: ['to'],
      setup(props, { slots }) {
        return () => h('a', { targetRoute: props.to }, slots.default?.());
      },
    })
  );
  const auth = useUserStore(pinia);
  auth.token = 'first';
  const root = new Element('root');
  app.mount(root);
  cleanup = () => app.unmount();
  const all = (node: Element): Element[] => [node, ...node.children.flatMap(all)];
  const content = () =>
    all(root)
      .map((el) => el.text)
      .join(' ');
  return { scope, year, typeId, auth, root, all, content, i18n, unmount: () => app.unmount() };
}

test('groups exercise records by ID with independent ranks and reports missing IDs', async () => {
  const calls: string[] = [];
  const record = (exercise_id: string | null, id: string) => ({
    metric: 'exercise_weight',
    rank: 1,
    scope: 'yearly',
    measured_at: '2026-01-01T00:00:00Z',
    value: 0,
    source: 'manual',
    measurement_id: id,
    exercise_id,
  });
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('/highlights/measurements'))
        return Response.json({
          data: { arbitrary_key: [record('one', 'a'), record('two', 'b'), record(null, 'c')] },
        });
      if (url.includes('/exercises/')) return Response.json({}, { status: 404 });
      if (url.includes('/exercises'))
        return Response.json({
          data: [
            { id: 'one', name: 'Squat', code: 'squat', is_active: true, muscles: [] },
            { id: 'two', name: 'Press', code: 'press', is_active: true, muscles: [] },
          ],
        });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  await flush();
  expect(view.content()).toContain('Squat');
  expect(view.content()).toContain('Press');
  expect(view.all(view.root).filter((node) => node.text.includes('Rank #1'))).toHaveLength(1);
  const select = view.all(view.root).find((node) => node.tag === 'select');
  expect(select).toBeDefined();
  expect(select?.options.map((option) => option.text)).toEqual(['Squat', 'Press']);
  (select?.props.onChange as ((event: { target: { value: string } }) => void) | undefined)?.({
    target: { value: 'exercise_weight:two' },
  });
  await nextTick();
  expect(view.all(view.root).filter((node) => node.text.includes('Rank #1'))).toHaveLength(1);
  expect(
    view
      .all(view.root)
      .some(
        (node) =>
          (node.props.targetRoute as { params?: { exerciseId?: string } } | undefined)?.params
            ?.exerciseId === 'two'
      )
  ).toBe(true);
  expect(view.content()).toContain('1 exercise record could not be assigned');
  const count = calls.filter((url) => url.includes('/highlights/measurements')).length;
  view.typeId.value = 2;
  await flush();
  expect(calls.filter((url) => url.includes('/highlights/measurements'))).toHaveLength(count);
  view.scope.value = 'lifetime';
  await flush();
  await flush();
  expect(
    view
      .all(view.root)
      .some(
        (node) =>
          (node.props.targetRoute as { params?: { exerciseId?: string } } | undefined)?.params
            ?.exerciseId === 'two'
      )
  ).toBe(true);
  view.i18n.global.locale.value = 'de';
  await flush();
  await flush();
  expect(
    view
      .all(view.root)
      .some(
        (node) =>
          (node.props.targetRoute as { params?: { exerciseId?: string } } | undefined)?.params
            ?.exerciseId === 'two'
      )
  ).toBe(true);
  expect(calls.filter((url) => url.includes('/highlights/measurements'))).toHaveLength(count + 1);
});

test('range guard skips unsupported years and lifetime omits year', async () => {
  const calls: string[] = [];
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('/highlights/measurements')) {
        calls.push(url);
        return Response.json({ data: {} });
      }
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  expect(calls).toEqual([`${import.meta.env.VITE_API_BASE_URL}/highlights/measurements?year=2026`]);
  view.year.value = 1999;
  await flush();
  expect(view.content()).toContain('2000–9998');
  expect(calls).toHaveLength(1);
  view.year.value = 9999;
  await flush();
  expect(calls).toHaveLength(1);
  view.scope.value = 'lifetime';
  await flush();
  expect(calls[1]).toBe(`${import.meta.env.VITE_API_BASE_URL}/highlights/measurements`);
  view.year.value = 2001;
  await flush();
  expect(calls).toHaveLength(2);
});

test('discards a late year result and independently retries record failures', async () => {
  let finish: (value: Response) => void = () => {};
  let calls2025 = 0;
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('year=2026'))
        return new Promise<Response>((resolve) => {
          finish = resolve;
        });
      if (url.includes('year=2025')) {
        calls2025++;
        return calls2025 === 1
          ? Response.json({}, { status: 500 })
          : Response.json({
              data: {
                any: [
                  {
                    metric: 'cycling_ftp',
                    rank: 2,
                    scope: 'yearly',
                    measured_at: '2025-01-01T00:00:00Z',
                    value: 250,
                    source: 'manual',
                    measurement_id: 'm',
                  },
                ],
              },
            });
      }
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  view.year.value = 2025;
  await flush();
  expect(view.content()).toContain('Could not load measurement records.');
  finish(
    Response.json({
      data: {
        old: [
          {
            metric: 'body_weight',
            rank: 1,
            scope: 'yearly',
            measured_at: '2026-01-01T00:00:00Z',
            value: 70,
            source: 'manual',
            measurement_id: 'old',
          },
        ],
      },
    })
  );
  await flush();
  expect(view.content()).not.toContain('70 kg');
  (
    view.all(view.root).find((node) => node.tag === 'button' && node.text === 'Try again')?.props
      .onClick as () => void
  )();
  await flush();
  expect(view.content()).toContain('250 W');
  expect(view.content()).toContain('Rank #2');
  expect(calls2025).toBe(2);
});

test('retains records on catalog failure and resolves inactive names independently', async () => {
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('/highlights/measurements'))
        return Response.json({
          data: {
            arbitrary: [
              {
                metric: 'exercise_weight',
                rank: 1,
                scope: 'yearly',
                measured_at: '2026-01-01T00:30:00Z',
                value: 42,
                source: 'activity',
                activity_id: 'activity',
                exercise_id: 'inactive',
              },
              {
                metric: 'exercise_weight',
                rank: 1,
                scope: 'yearly',
                measured_at: '2026-01-01T00:30:00Z',
                value: 0,
                source: 'manual',
                measurement_id: 'm',
                exercise_id: 'missing',
              },
            ],
          },
        });
      if (url.includes('/exercises/inactive'))
        return Response.json({
          id: 'inactive',
          code: 'i',
          name: 'Historic',
          is_active: false,
          muscles: [],
        });
      if (url.includes('/exercises')) return Response.json({}, { status: 500 });
      return Response.json({
        settings: {
          default_type_id: 1,
          defautl_sub_type_id: null,
          timezone: 'America/Los_Angeles',
          locale: 'en',
        },
      });
    })
  );
  const view = mount();
  await flush();
  await flush();
  expect(view.content()).toContain('Historic');
  expect(view.content()).toContain('Exercise missing');
  expect(view.content()).toContain('42 kg');
  expect(view.content()).toContain('Dec 31, 2025');
  expect(
    view
      .all(view.root)
      .some(
        (node) =>
          (node.props.targetRoute as { name?: string; params?: { id?: string } } | undefined)
            ?.name === 'activity-detail' &&
          (node.props.targetRoute as { params?: { id?: string } }).params?.id === 'activity'
      )
  ).toBe(true);
  const select = view.all(view.root).find((node) => node.tag === 'select');
  (select?.props.onChange as (event: { target: { value: string } }) => void)({
    target: { value: 'exercise_weight:missing' },
  });
  await nextTick();
  expect(view.content()).toContain('0 kg');
  expect(view.content()).not.toContain('42 kg');
});

test('locale changes ignore stale exercise names without reloading records', async () => {
  let finishEnglish: (response: Response) => void = () => {};
  let recordCalls = 0;
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('/highlights/measurements')) {
        recordCalls++;
        return Response.json({
          data: {
            any: [
              {
                metric: 'exercise_weight',
                rank: 1,
                scope: 'yearly',
                measured_at: '2026-01-01T00:00:00Z',
                value: 10,
                source: 'manual',
                measurement_id: 'm',
                exercise_id: 'e',
              },
            ],
          },
        });
      }
      if (url.includes('/exercises?locale=en'))
        return new Promise<Response>((resolve) => {
          finishEnglish = resolve;
        });
      if (url.includes('/exercises?locale=de'))
        return Response.json({
          data: [{ id: 'e', code: 'e', name: 'Kniebeuge', is_active: true, muscles: [] }],
        });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  expect(view.content()).toContain('10 kg');
  view.i18n.global.locale.value = 'de';
  await flush();
  expect(view.content()).toContain('Kniebeuge');
  finishEnglish(
    Response.json({ data: [{ id: 'e', code: 'e', name: 'Squat', is_active: true, muscles: [] }] })
  );
  await flush();
  expect(view.content()).toContain('Kniebeuge');
  expect(view.content()).not.toContain('Squat');
  expect(recordCalls).toBe(1);
});

test('account change discards pending measurement records', async () => {
  let finish: (response: Response) => void = () => {};
  let count = 0;
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('/highlights/measurements')) {
        count++;
        return count === 1
          ? new Promise<Response>((resolve) => {
              finish = resolve;
            })
          : Response.json({ data: {} });
      }
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  view.auth.token = 'second';
  await flush();
  finish(
    Response.json({
      data: {
        any: [
          {
            metric: 'body_weight',
            rank: 1,
            scope: 'yearly',
            measured_at: '2026-01-01T00:00:00Z',
            value: 70,
            source: 'manual',
            measurement_id: 'm',
          },
        ],
      },
    })
  );
  await flush();
  expect(view.content()).toContain('No measurement records found.');
  expect(view.content()).not.toContain('70 kg');
});

test('measurement groups put personal metrics first and fall back when selection disappears', async () => {
  const row = (
    metric: 'body_weight' | 'cycling_ftp' | 'exercise_weight',
    id: string,
    exercise_id?: string
  ) => ({
    metric,
    rank: 1,
    scope: 'yearly',
    measured_at: '2026-01-01T00:00:00Z',
    value: 10,
    source: 'manual',
    measurement_id: id,
    ...(exercise_id ? { exercise_id } : {}),
  });
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('/highlights/measurements'))
        return Response.json({
          data: {
            any: url.includes('year=2025')
              ? [row('body_weight', 'b')]
              : [
                  row('exercise_weight', 'e', 'squat'),
                  row('cycling_ftp', 'f'),
                  row('body_weight', 'b'),
                ],
          },
        });
      if (url.includes('/exercises'))
        return Response.json({
          data: [{ id: 'squat', code: 's', name: 'Squat', is_active: true, muscles: [] }],
        });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  await flush();
  const select = view.all(view.root).find((node) => node.tag === 'select');
  expect(select?.options.map((option) => option.text)).toEqual([
    'Body weight',
    'Cycling FTP',
    'Squat',
  ]);
  (select?.props.onChange as (event: { target: { value: string } }) => void)({
    target: { value: 'exercise_weight:squat' },
  });
  await nextTick();
  view.year.value = 2025;
  await flush();
  expect(view.all(view.root).some((node) => node.tag === 'select')).toBe(false);
  expect(
    view
      .all(view.root)
      .some(
        (node) =>
          (node.props.targetRoute as { params?: { kind?: string } } | undefined)?.params?.kind ===
          'body_weight'
      )
  ).toBe(true);
});
