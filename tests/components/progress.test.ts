import '../helpers/vueComponents';
import { afterEach, expect, mock, test } from 'bun:test';
import { createRenderer, defineComponent, h, nextTick, ref } from 'vue';
import { createPinia } from 'pinia';
import { useUserStore } from '../../src/stores/auth';
import { useSettingsStore } from '../../src/stores/settings';
import { createAppI18n } from '../../src/i18n';
import { createRouter, createMemoryHistory } from 'vue-router';
import { stubFetch } from '../helpers/fetch';
import type { ChartOptions, Scale, TooltipItem, TooltipModel } from 'chart.js';
import { VERVE_COLORS, hexToRgba } from '../../src/utils/colors';
let chartProps:
  | {
      data?: {
        datasets: {
          data: { x: number; y: number }[];
          borderColor: string;
          backgroundColor: string;
          fill: boolean;
          tension: number;
          pointRadius: number;
        }[];
      };
      options?: {
        scales: {
          x: {
            type: string;
            min: number;
            max: number;
            ticks: { callback: (tick: number) => string };
          };
          y: { title: { text: string } };
        };
      };
    }
  | undefined;
mock.module('vue-chartjs', () => ({
  Line: defineComponent({
    props: ['data', 'options', 'ariaLabel'],
    setup(props) {
      chartProps = props;
      return () => h('canvas');
    },
  }),
}));
const { default: Panel } = await import('../../src/views/ProgressView.vue');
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
  const id = ref('one');
  const app = renderer.createApp({ render: () => h(Panel, { planId: id.value }) });
  app.use(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Panel, name: 'progress' },
      { path: '/personal/:kind', component: Panel, name: 'progress-personal' },
      { path: '/exercises/:exerciseId', component: Panel, name: 'progress-exercise' },
    ],
  });
  app.use(router);
  void router.push('/');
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
  return {
    id,
    auth,
    root,
    all,
    content,
    i18n,
    router,
    settings: useSettingsStore(pinia),
    unmount: () => app.unmount(),
  };
}

test('shows empty personal metrics, zero weights, historical names and active chooser options', async () => {
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('/history')) return Response.json({ direction: 'higher', data: [] });
      if (url.includes('/measurements/overview'))
        return Response.json({
          data: [
            {
              kind: 'exercise_weight',
              exercise_id: 'old',
              direction: 'higher',
              latest: {
                measured_at: '2026-01-01T00:00:00Z',
                value: 0,
                source: 'manual',
                measurement_id: 'm',
              },
            },
          ],
        });
      if (url.includes('/exercises/old'))
        return Response.json({
          id: 'old',
          code: 'old',
          name: 'Historic',
          is_active: false,
          muscles: [],
        });
      if (url.includes('/exercises'))
        return Response.json({
          data: [{ id: 'new', code: 'new', name: 'Squat', is_active: true, muscles: [] }],
        });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  await flush();
  expect(view.content()).toContain('Body weight');
  expect(view.content()).toContain('Cycling FTP');
  expect(view.content()).toContain('Historic');
  expect(view.content()).toContain('0 kg');
  expect(view.content()).toContain('Squat');
});

test('localizes failed historical lookup and keeps deep links and chooser usable', async () => {
  const urls: string[] = [];
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      urls.push(url);
      if (url.includes('/history')) return Response.json({ direction: 'higher', data: [] });
      if (url.includes('/measurements/overview'))
        return Response.json({
          data: [
            {
              kind: 'exercise_weight',
              exercise_id: 'lost',
              direction: 'higher',
              latest: {
                measured_at: '2026-01-01T00:00:00Z',
                value: 0,
                source: 'manual',
                measurement_id: 'm',
              },
            },
          ],
        });
      if (url.includes('/exercises/lost'))
        return Response.json({ detail: 'Not found' }, { status: 404 });
      if (url.includes('/exercises'))
        return Response.json({
          data: [
            {
              id: 'fresh',
              code: 'fresh',
              name: url.includes('locale=de') ? 'Kniebeuge' : 'Squat',
              is_active: true,
              muscles: [],
            },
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
  view.i18n.global.locale.value = 'de';
  await flush();
  await flush();
  expect(view.content()).toContain('Übung lost');
  expect(view.content()).toContain('Kniebeuge');
  expect(urls.some((url) => url.includes('/exercises/lost?locale=de'))).toBe(true);
  expect(
    view
      .all(view.root)
      .some(
        (element) =>
          (element.props.targetRoute as { params?: { exerciseId?: string } } | undefined)?.params
            ?.exerciseId === 'lost'
      )
  ).toBe(true);
  await view.router.push({ name: 'progress-exercise', params: { exerciseId: 'fresh' } });
  await flush();
  expect(view.content()).toContain('Kniebeuge');
  expect(view.content()).toContain('Noch keine Messwerte.');
  await view.router.push({ name: 'progress' });
  await flush();
  expect(view.content()).toContain('Körpergewicht');
});

test('catalog retry preserves measurements and failed settings do not invent a timezone', async () => {
  let catalogCalls = 0;
  let overviewCalls = 0;
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('/history')) return Response.json({ direction: 'higher', data: [] });
      if (url.includes('/measurements/overview')) {
        overviewCalls++;
        return Response.json({
          data: [
            {
              kind: 'body_weight',
              direction: 'lower',
              latest: {
                measured_at: '2026-01-01T00:00:00Z',
                value: 70,
                source: 'manual',
                measurement_id: 'm',
              },
            },
          ],
        });
      }
      if (url.includes('/exercises')) {
        catalogCalls++;
        return catalogCalls === 1
          ? Response.json({}, { status: 500 })
          : Response.json({ data: [] });
      }
      return Response.json({}, { status: 500 });
    })
  );
  const view = mount();
  await flush();
  await flush();
  expect(view.content()).toContain('70 kg');
  expect(view.content()).toContain('Date unavailable');
  expect(view.content()).toContain('Could not load exercises.');
  const buttons = view
    .all(view.root)
    .filter((node) => node.tag === 'button' && node.text === 'Try again');
  const retryCatalog = buttons[buttons.length - 1]?.props.onClick as (() => void) | undefined;
  expect(retryCatalog).toBeDefined();
  retryCatalog?.();
  await flush();
  expect(view.content()).toContain('70 kg');
  expect(view.content()).toContain('No exercises found.');
  expect(overviewCalls).toBe(1);
  expect(catalogCalls).toBe(2);
});

test('loads detail history only and shows all sources with activity links', async () => {
  const urls: string[] = [];
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      urls.push(url);
      if (url.includes('/history'))
        return Response.json({
          direction: 'higher',
          data: [
            {
              measured_at: '2026-01-02T00:00:00Z',
              value: 0,
              source: 'manual',
              measurement_id: 'm',
            },
            {
              measured_at: '2026-01-02T00:00:00Z',
              value: 12.56789,
              source: 'activity',
              activity_id: 'a',
            },
          ],
        });
      if (url.includes('/overview')) return Response.json({ data: [] });
      if (url.includes('/exercises/'))
        return Response.json({
          id: 'exercise',
          code: 'e',
          name: 'Exercise',
          is_active: true,
          muscles: [],
        });
      if (url.includes('/exercises')) return Response.json({ data: [] });
      return Response.json({
        settings: {
          default_type_id: 1,
          defautl_sub_type_id: null,
          timezone: 'Europe/Berlin',
          locale: 'en',
        },
      });
    })
  );
  const view = mount();
  await flush();
  expect(urls.some((url) => url.includes('/history'))).toBe(false);
  await view.router.push({ name: 'progress-exercise', params: { exerciseId: 'exercise' } });
  await flush();
  expect(urls.some((url) => url.includes('/measurements/exercise_weights/exercise/history'))).toBe(
    true
  );
  expect(view.content()).toContain('0 kg');
  expect(view.all(view.root).some((node) => node.tag === 'template')).toBe(false);
  expect(view.content()).not.toContain('12.56789 kg');
  expect(view.content()).toContain('Manual');
  expect(
    view
      .all(view.root)
      .some(
        (element) =>
          (element.props.targetRoute as { name?: string } | undefined)?.name === 'activity-detail'
      )
  ).toBe(false);
  expect(view.all(view.root).some((node) => node.tag === 'ul')).toBe(false);
  expect(
    view
      .all(view.root)
      .some((node) => node.tag === 'button' && node.props['aria-label'] === 'Next measurement')
  ).toBe(false);
  expect(view.content()).not.toContain('1 / 2');
  const chart = view
    .all(view.root)
    .find(
      (node) =>
        String(node.props.tabindex) === '0' &&
        node.props['aria-label'] === 'Measurement history chart'
    );
  expect(chart).toBeDefined();
  const keydown = chart?.props.onKeydown as
    ((event: { key: string; preventDefault: () => void }) => void) | undefined;
  keydown?.({ key: 'ArrowRight', preventDefault() {} });
  await nextTick();
  expect(view.content()).toContain('12.56789 kg');
  expect(view.content()).not.toContain('0 kg');
  keydown?.({ key: 'ArrowRight', preventDefault() {} });
  await nextTick();
  expect(view.content()).toContain('12.56789 kg');
  keydown?.({ key: 'ArrowLeft', preventDefault() {} });
  await nextTick();
  expect(view.content()).toContain('0 kg');
  keydown?.({ key: 'ArrowLeft', preventDefault() {} });
  await nextTick();
  expect(view.content()).toContain('0 kg');
  keydown?.({ key: 'ArrowRight', preventDefault() {} });
  await nextTick();
  expect(chartProps?.data?.datasets[0]?.data).toEqual([
    { x: Date.parse('2026-01-02T00:00:00Z'), y: 0 },
    { x: Date.parse('2026-01-02T00:00:00Z'), y: 12.56789 },
  ]);
  expect(chartProps?.options?.scales.x.type).toBe('linear');
  expect(chartProps?.options?.scales.y.title.text).toBe('kg');
  expect(chartProps?.data?.datasets[0]).toMatchObject({
    borderColor: VERVE_COLORS.dark,
    backgroundColor: hexToRgba(VERVE_COLORS.dark, 0.2),
    fill: true,
    tension: 0,
  });
  const chartOptions = chartProps?.options as ChartOptions<'line'>;
  expect(chartOptions.interaction).toEqual({ mode: 'nearest', intersect: false });
  const kgTicks = chartOptions.scales?.y?.ticks;
  expect(kgTicks).toMatchObject({ precision: 1 });
  expect(kgTicks).not.toHaveProperty('stepSize');
  expect(kgTicks?.callback?.call({} as Scale, 74.80000000000001, 0, [])).toBe('74.8');
  view.i18n.global.locale.value = 'de';
  await nextTick();
  const germanTicks = (chartProps?.options as ChartOptions<'line'>).scales?.y?.ticks;
  expect(germanTicks?.callback?.call({} as Scale, 74.80000000000001, 0, [])).toBe('74,8');
  view.i18n.global.locale.value = 'en';
  await nextTick();
  expect(chartOptions.plugins?.annotation?.annotations).toMatchObject({
    selected: { type: 'line', borderDash: [6, 6] },
  });
  const tooltip = chartOptions.plugins?.tooltip?.callbacks?.label;
  expect(
    tooltip?.call(
      {} as TooltipModel<'line'>,
      { parsed: { x: 0, y: 12.56789 } } as TooltipItem<'line'>
    )
  ).toBe('12.56789 kg');
  chartOptions.onHover?.({} as never, [{ index: 0 } as never], {} as never);
  await nextTick();
  expect(view.content()).toContain('0 kg');
  expect(view.all(view.root).some((node) => node.tag === 'template')).toBe(false);
  expect(view.content()).not.toContain('12.56789 kg');
  keydown?.({ key: 'ArrowRight', preventDefault() {} });
  await nextTick();
  const instant = Date.parse('2026-01-02T00:00:00Z');
  expect(chartProps?.options?.scales.x.min).toBe(instant - 3600000);
  expect(chartProps?.options?.scales.x.max).toBe(instant + 3600000);
  const originalTick = chartProps?.options?.scales.x.ticks.callback(instant);
  expect(originalTick).toContain('1:00');
  if (view.settings.userSettings) view.settings.userSettings.timezone = 'America/New_York';
  await nextTick();
  expect(chartProps?.options?.scales.x.ticks.callback(instant)).not.toBe(originalTick);
  expect(chartProps?.options?.scales.x.ticks.callback(instant)).toContain('7:00');
  expect(view.content()).not.toContain('Manual');
  expect(view.content()).toContain('Activity');
  expect(
    view
      .all(view.root)
      .some(
        (element) =>
          (element.props.targetRoute as { name?: string; params?: { id?: string } } | undefined)
            ?.name === 'activity-detail' &&
          (element.props.targetRoute as { params?: { id?: string } }).params?.id === 'a'
      )
  ).toBe(true);
});

test('history retries failures and ignores a late result after switching detail', async () => {
  let resolveFirst: (response: Response) => void = () => {};
  let attempts = 0;
  const urls: string[] = [];
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      urls.push(url);
      if (url.includes('/personal_metrics/body_weight/history'))
        return new Promise<Response>((resolve) => {
          resolveFirst = resolve;
        });
      if (url.includes('/personal_metrics/cycling_ftp/history')) {
        attempts++;
        return attempts === 1
          ? Response.json({}, { status: 500 })
          : Response.json({
              direction: 'higher',
              data: [
                {
                  measured_at: '2026-01-01T00:00:00Z',
                  value: 250,
                  source: 'manual',
                  measurement_id: 'ftp',
                },
              ],
            });
      }
      if (url.includes('/overview') || url.includes('/exercises'))
        return Response.json({ data: [] });
      return Response.json({
        settings: {
          default_type_id: 1,
          defautl_sub_type_id: null,
          timezone: 'Europe/Berlin',
          locale: 'en',
        },
      });
    })
  );
  const view = mount();
  await flush();
  await view.router.push({ name: 'progress-personal', params: { kind: 'body_weight' } });
  await flush();
  expect(view.content()).toContain('Loading history');
  await view.router.push({ name: 'progress-personal', params: { kind: 'cycling_ftp' } });
  await flush();
  expect(view.content()).toContain('Could not load history.');
  resolveFirst(
    Response.json({
      direction: 'lower',
      data: [
        { measured_at: '2026-01-01T00:00:00Z', value: 80, source: 'manual', measurement_id: 'old' },
      ],
    })
  );
  await flush();
  expect(view.content()).not.toContain('80 kg');
  const retry = view
    .all(view.root)
    .find((node) => node.tag === 'button' && node.text === 'Try again')?.props.onClick as
    (() => void) | undefined;
  retry?.();
  await flush();
  expect(view.content()).toContain('250 W');
  expect((chartProps?.options as ChartOptions<'line'>).scales?.y?.ticks).not.toHaveProperty(
    'precision'
  );
  const before = urls.filter((url) => url.includes('/history')).length;
  view.i18n.global.locale.value = 'de';
  await flush();
  expect(view.content()).toContain('Manuell');
  expect(urls.filter((url) => url.includes('/history')).length).toBe(before);
  await view.router.push({ name: 'progress' });
  await flush();
  expect(view.content()).not.toContain('250 W');
});

test('adds a personal measurement using account-local time', async () => {
  const writes: { url: string; body: unknown }[] = [];
  globalThis.fetch = stubFetch(
    mock(async (input, init) => {
      const url = String(input);
      if (init?.method === 'POST') {
        writes.push({ url, body: JSON.parse(String(init.body)) });
        return Response.json(
          { id: 'm', measured_at: '2026-01-01T11:00:00.000Z', kind: 'body_weight', value: 70 },
          { status: 201 }
        );
      }
      if (url.includes('/history')) return Response.json({ direction: 'lower', data: [] });
      if (url.includes('/overview') || url.includes('/exercises'))
        return Response.json({ data: [] });
      return Response.json({
        settings: {
          default_type_id: 1,
          defautl_sub_type_id: null,
          timezone: 'Europe/Berlin',
          locale: 'en',
        },
      });
    })
  );
  const view = mount();
  await flush();
  await view.router.push({ name: 'progress-personal', params: { kind: 'body_weight' } });
  await flush();
  const add = view
    .all(view.root)
    .find((node) => node.tag === 'button' && node.text === 'Add measurement');
  expect(add).toBeDefined();
  (add?.props.onClick as (() => void) | undefined)?.();
  await nextTick();
  const inputs = view.all(view.root).filter((node) => node.tag === 'input');
  const time = inputs.find((node) => node.props.type === 'datetime-local');
  const number = inputs.find((node) => node.props.type === 'number');
  expect(time).toBeDefined();
  expect(number).toBeDefined();
  time!.value = '2026-01-01T12:00';
  time!.listeners.input?.({ target: time } as unknown as Event);
  number!.value = '0';
  number!.listeners.input?.({ target: number } as unknown as Event);
  await nextTick();
  const invalidForm = view.all(view.root).find((node) => node.tag === 'form');
  (invalidForm?.props.onSubmit as (event: { preventDefault: () => void }) => void)({
    preventDefault() {},
  });
  await nextTick();
  expect(view.content()).toContain('Enter a valid value');
  expect(writes).toHaveLength(0);
  number!.value = '70';
  number!.listeners.input?.({ target: number } as unknown as Event);
  await nextTick();
  const form = view.all(view.root).find((node) => node.tag === 'form');
  (form?.props.onSubmit as ((event: { preventDefault: () => void }) => void) | undefined)?.({
    preventDefault() {},
  });
  await flush();
  expect(writes).toEqual([
    {
      url: `${import.meta.env.VITE_API_BASE_URL}/measurements/personal_metrics`,
      body: { measured_at: '2026-01-01T11:00:00.000Z', kind: 'body_weight', value: 70 },
    },
  ]);
});

test('creates zero exercise weight and retains the draft on failure', async () => {
  const writes: unknown[] = [];
  globalThis.fetch = stubFetch(
    mock(async (input, init) => {
      const url = String(input);
      if (init?.method === 'POST') {
        writes.push(JSON.parse(String(init.body)));
        return Response.json({}, { status: writes.length === 1 ? 500 : 201 });
      }
      if (url.includes('/history')) return Response.json({ direction: 'higher', data: [] });
      if (url.includes('/overview')) return Response.json({ data: [] });
      if (url.includes('/exercises'))
        return url.includes('/exercises/e?')
          ? Response.json({ id: 'e', code: 'e', name: 'Squat', is_active: true, muscles: [] })
          : Response.json({
              data: [{ id: 'e', code: 'e', name: 'Squat', is_active: true, muscles: [] }],
            });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  await view.router.push({ name: 'progress-exercise', params: { exerciseId: 'e' } });
  await flush();
  const click = (text: string) =>
    (
      view.all(view.root).find((node) => node.tag === 'button' && node.text === text)?.props
        .onClick as (() => void) | undefined
    )?.();
  click('Add measurement');
  await nextTick();
  const time = view.all(view.root).find((node) => node.props.type === 'datetime-local')!;
  const number = view.all(view.root).find((node) => node.props.type === 'number')!;
  time.value = '2026-01-01T12:00';
  time.listeners.input?.({ target: time } as unknown as Event);
  number.value = '0';
  number.listeners.input?.({ target: number } as unknown as Event);
  await nextTick();
  const submit = () =>
    (
      view.all(view.root).find((node) => node.tag === 'form')?.props.onSubmit as
        ((e: { preventDefault: () => void }) => void) | undefined
    )?.({ preventDefault() {} });
  submit();
  await flush();
  expect(view.content()).toContain('Could not save your change.');
  expect(view.all(view.root).some((node) => node.tag === 'form')).toBe(true);
  submit();
  await flush();
  expect(writes).toEqual([
    { exercise_id: 'e', measured_at: '2026-01-01T12:00:00.000Z', weight: 0 },
    { exercise_id: 'e', measured_at: '2026-01-01T12:00:00.000Z', weight: 0 },
  ]);
});

test('edits only changed value, confirms delete, and retries failed refresh without repeating write', async () => {
  const writes: { method: string; url: string; body?: unknown }[] = [];
  let historyCalls = 0;
  const point = {
    measured_at: '2026-01-01T10:00:34.123Z',
    value: 70,
    source: 'manual',
    measurement_id: 'id',
  };
  globalThis.fetch = stubFetch(
    mock(async (input, init) => {
      const url = String(input);
      if (init?.method === 'PATCH' || init?.method === 'DELETE') {
        writes.push({
          method: init.method,
          url,
          ...(init.body ? { body: JSON.parse(String(init.body)) } : {}),
        });
        return init.method === 'DELETE'
          ? new Response(null, { status: 204 })
          : Response.json({
              id: 'id',
              kind: 'body_weight',
              measured_at: point.measured_at,
              value: 71,
            });
      }
      if (url.includes('/history')) {
        historyCalls++;
        return historyCalls === 2
          ? Response.json({}, { status: 500 })
          : Response.json({ direction: 'lower', data: [point] });
      }
      if (url.includes('/overview') || url.includes('/exercises'))
        return Response.json({ data: [] });
      return Response.json({
        settings: {
          default_type_id: 1,
          defautl_sub_type_id: null,
          timezone: 'Europe/Berlin',
          locale: 'en',
        },
      });
    })
  );
  const view = mount();
  await flush();
  await view.router.push({ name: 'progress-personal', params: { kind: 'body_weight' } });
  await flush();
  const click = (text: string) =>
    (
      view.all(view.root).find((node) => node.tag === 'button' && node.text === text)?.props
        .onClick as (() => void) | undefined
    )?.();
  click('Edit');
  await nextTick();
  expect(view.all(view.root).find((node) => node.props.type === 'datetime-local')?.focused).toBe(
    true
  );
  (
    view.all(view.root).find((node) => node.tag === 'form')?.props.onSubmit as (e: {
      preventDefault: () => void;
    }) => void
  )({ preventDefault() {} });
  await flush();
  expect(writes).toHaveLength(0);
  expect(view.all(view.root).some((node) => node.tag === 'form')).toBe(false);
  click('Edit');
  await nextTick();
  const number = view.all(view.root).find((node) => node.props.type === 'number')!;
  number.value = '71';
  number.listeners.input?.({ target: number } as unknown as Event);
  await nextTick();
  (
    view.all(view.root).find((node) => node.tag === 'form')?.props.onSubmit as (e: {
      preventDefault: () => void;
    }) => void
  )({ preventDefault() {} });
  await flush();
  expect(writes[0]?.body).toEqual({ value: 71 });
  expect(view.content()).toContain('Could not load history.');
  click('Try again');
  await flush();
  expect(writes).toHaveLength(1);
  click('Delete');
  await nextTick();
  expect(view.content()).toContain('Delete this measurement?');
  expect(
    view.all(view.root).find((node) => node.tag === 'button' && node.text === 'Cancel')?.focused
  ).toBe(true);
  const deletes = view
    .all(view.root)
    .filter((node) => node.tag === 'button' && node.text === 'Delete');
  (deletes[deletes.length - 1]?.props.onClick as (() => void) | undefined)?.();
  await flush();
  expect(writes[1]?.method).toBe('DELETE');
  expect(writes[1]?.url).toContain('/personal_metrics/id');
});

test('direction changes send only the selected personal metric direction', async () => {
  const writes: string[] = [];
  globalThis.fetch = stubFetch(
    mock(async (input, init) => {
      const url = String(input);
      if (init?.method === 'PATCH') {
        writes.push(url);
        return new Response(null, { status: 204 });
      }
      if (url.includes('/history')) return Response.json({ direction: 'lower', data: [] });
      if (url.includes('/overview') || url.includes('/exercises'))
        return Response.json({ data: [] });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  await view.router.push({ name: 'progress-personal', params: { kind: 'body_weight' } });
  await flush();
  const select = view.all(view.root).find((node) => node.tag === 'select')!;
  const options = select.children.filter((node) => node.tag === 'option');
  options.forEach((option, index) => {
    option.value = index === 0 ? 'higher' : 'lower';
    Object.assign(option, { selected: index === 0 });
  });
  select.listeners.change?.({ target: select } as unknown as Event);
  await nextTick();
  const save = view
    .all(view.root)
    .find((node) => node.tag === 'button' && node.text === 'Save direction');
  (save?.props.onClick as (() => void) | undefined)?.();
  await flush();
  expect(writes).toEqual([
    `${import.meta.env.VITE_API_BASE_URL}/measurements/personal_metrics/body_weight/direction?direction=higher`,
  ]);
});

test('pending write remains exclusive when returning to the same detail', async () => {
  let finish: (value: Response) => void = () => {};
  let count = 0;
  globalThis.fetch = stubFetch(
    mock(async (input, init) => {
      const url = String(input);
      if (init?.method === 'POST') {
        count++;
        return new Promise<Response>((resolve) => {
          finish = resolve;
        });
      }
      if (url.includes('/history')) return Response.json({ direction: 'higher', data: [] });
      if (url.includes('/overview') || url.includes('/exercises'))
        return Response.json({ data: [] });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  await view.router.push({ name: 'progress-personal', params: { kind: 'body_weight' } });
  await flush();
  const add = () =>
    view.all(view.root).find((node) => node.tag === 'button' && node.text === 'Add measurement');
  (add()?.props.onClick as () => void)();
  await nextTick();
  const number = view.all(view.root).find((node) => node.props.type === 'number')!;
  number.value = '70';
  number.listeners.input?.({ target: number } as unknown as Event);
  await nextTick();
  (
    view.all(view.root).find((node) => node.tag === 'form')?.props.onSubmit as (e: {
      preventDefault: () => void;
    }) => void
  )({ preventDefault() {} });
  await flush();
  await view.router.push({ name: 'progress' });
  await view.router.push({ name: 'progress-personal', params: { kind: 'body_weight' } });
  await flush();
  expect(add()?.props.disabled).toBe(true);
  expect(count).toBe(1);
  finish(
    Response.json(
      { id: 'm', kind: 'body_weight', measured_at: '2026-01-01T00:00:00Z', value: 70 },
      { status: 201 }
    )
  );
  await flush();
  expect(add()?.props.disabled).toBe(false);
  expect(count).toBe(1);
});

test('inactive exercises and activity points cannot be added or edited', async () => {
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('/history'))
        return Response.json({
          direction: 'lower',
          data: [
            { measured_at: '2026-01-01T00:00:00Z', value: 0, source: 'activity', activity_id: 'a' },
          ],
        });
      if (url.includes('/overview')) return Response.json({ data: [] });
      if (url.includes('/exercises/old'))
        return Response.json({
          id: 'old',
          code: 'old',
          name: 'Old',
          is_active: false,
          muscles: [],
        });
      if (url.includes('/exercises')) return Response.json({ data: [] });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  await view.router.push({ name: 'progress-exercise', params: { exerciseId: 'old' } });
  await flush();
  const buttons = view
    .all(view.root)
    .filter((node) => node.tag === 'button')
    .map((node) => node.text);
  expect(buttons).not.toContain('Add measurement');
  expect(buttons).not.toContain('Edit');
  expect(buttons).not.toContain('Delete');
  expect(view.content()).toContain('Lower is better');
  expect((chartProps?.options as ChartOptions<'line'>).scales?.y).toMatchObject({
    suggestedMin: 0,
    suggestedMax: 0.1,
  });
});

test('remounted view unlocks and refreshes after a pending write succeeds', async () => {
  let finish: (value: Response) => void = () => {};
  let historyReads = 0;
  globalThis.fetch = stubFetch(
    mock(async (input, init) => {
      const url = String(input);
      if (init?.method === 'POST')
        return new Promise<Response>((resolve) => {
          finish = resolve;
        });
      if (url.includes('/history')) {
        historyReads++;
        return Response.json({ direction: 'higher', data: [] });
      }
      if (url.includes('/overview') || url.includes('/exercises'))
        return Response.json({ data: [] });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const first = mount();
  await flush();
  await first.router.push({ name: 'progress-personal', params: { kind: 'body_weight' } });
  await flush();
  (
    first.all(first.root).find((node) => node.tag === 'button' && node.text === 'Add measurement')
      ?.props.onClick as () => void
  )();
  await nextTick();
  const number = first.all(first.root).find((node) => node.props.type === 'number')!;
  number.value = '70';
  number.listeners.input?.({ target: number } as unknown as Event);
  await nextTick();
  (
    first.all(first.root).find((node) => node.tag === 'form')?.props.onSubmit as (e: {
      preventDefault: () => void;
    }) => void
  )({ preventDefault() {} });
  await flush();
  first.unmount();
  const second = mount();
  await flush();
  await second.router.push({ name: 'progress-personal', params: { kind: 'body_weight' } });
  await flush();
  const add = () =>
    second
      .all(second.root)
      .find((node) => node.tag === 'button' && node.text === 'Add measurement');
  expect(add()?.props.disabled).toBe(true);
  const before = historyReads;
  finish(
    Response.json(
      { id: 'm', kind: 'body_weight', measured_at: '2026-01-01T00:00:00Z', value: 70 },
      { status: 201 }
    )
  );
  await flush();
  expect(add()?.props.disabled).toBe(false);
  expect(historyReads).toBe(before + 1);
});

test('row controls add personal and exercise measurements without a second picker', async () => {
  const writes: unknown[] = [];
  globalThis.fetch = stubFetch(
    mock(async (input, init) => {
      const url = String(input);
      if (init?.method === 'POST') {
        writes.push(JSON.parse(String(init.body)));
        return Response.json({}, { status: 201 });
      }
      if (url.includes('/overview')) return Response.json({ data: [] });
      if (url.includes('/exercises'))
        return Response.json({
          data: [
            { id: 'squat', code: 'squat', name: 'Squat', is_active: true, muscles: [] },
            { id: 'old', code: 'old', name: 'Old', is_active: false, muscles: [] },
          ],
        });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  const button = (label: string) =>
    view.all(view.root).find((node) => node.tag === 'button' && node.props['aria-label'] === label);
  expect(button('Add measurement for Body weight')).toBeDefined();
  expect(button('Add measurement for Cycling FTP')).toBeDefined();
  expect(button('Add measurement for Old')).toBeUndefined();
  (button('Add measurement for Body weight')?.props.onClick as (() => void) | undefined)?.();
  await nextTick();
  expect(view.all(view.root).find((node) => node.tag === 'dialog')?.open).toBe(true);
  expect(view.all(view.root).filter((node) => node.tag === 'select')).toHaveLength(0);
  expect(button('Add measurement for Body weight')?.props.disabled).toBe(true);
  expect(view.all(view.root).find((node) => node.props.type === 'datetime-local')?.focused).toBe(
    true
  );
  const enter = async (value: string) => {
    const time = view.all(view.root).find((node) => node.props.type === 'datetime-local')!;
    const number = view.all(view.root).find((node) => node.props.type === 'number')!;
    time.value = '2026-01-01T10:00';
    time.listeners.input?.({ target: time } as unknown as Event);
    number.value = value;
    number.listeners.input?.({ target: number } as unknown as Event);
    await nextTick();
    (
      view.all(view.root).find((node) => node.tag === 'form')?.props.onSubmit as (e: {
        preventDefault: () => void;
      }) => void
    )({ preventDefault() {} });
    await flush();
  };
  await enter('70');
  expect(writes[0]).toEqual({
    kind: 'body_weight',
    measured_at: '2026-01-01T10:00:00.000Z',
    value: 70,
  });
  (button('Add measurement for Squat')?.props.onClick as (() => void) | undefined)?.();
  await nextTick();
  expect(view.content()).toContain('Squat');
  await enter('0');
  expect(writes[1]).toEqual({
    exercise_id: 'squat',
    measured_at: '2026-01-01T10:00:00.000Z',
    weight: 0,
  });
  expect(view.router.currentRoute.value.name).toBe('progress');
});

test('measured active exercises expose add actions but historical inactive exercises do not', async () => {
  const point = {
    measured_at: '2026-01-01T10:00:00Z',
    value: 0,
    source: 'manual',
    measurement_id: 'm',
  };
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('/overview'))
        return Response.json({
          data: [
            { kind: 'exercise_weight', exercise_id: 'squat', direction: 'higher', latest: point },
            { kind: 'exercise_weight', exercise_id: 'old', direction: 'higher', latest: point },
          ],
        });
      if (url.includes('/exercises/old'))
        return Response.json({
          id: 'old',
          code: 'old',
          name: 'Historic',
          is_active: false,
          muscles: [],
        });
      if (url.includes('/exercises'))
        return Response.json({
          data: [{ id: 'squat', code: 'squat', name: 'Squat', is_active: true, muscles: [] }],
        });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  await flush();
  expect(
    view
      .all(view.root)
      .filter(
        (node) => node.tag === 'button' && node.props['aria-label'] === 'Add measurement for Squat'
      )
  ).toHaveLength(2);
  expect(
    view
      .all(view.root)
      .some(
        (node) =>
          node.tag === 'button' && node.props['aria-label'] === 'Add measurement for Historic'
      )
  ).toBe(false);
  expect(
    view
      .all(view.root)
      .some(
        (node) =>
          (node.props.targetRoute as { params?: { exerciseId?: string } } | undefined)?.params
            ?.exerciseId === 'old'
      )
  ).toBe(true);
});

test('shows an overview error if its timezone cannot initialize the form', async () => {
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('/overview') || url.includes('/exercises'))
        return Response.json({ data: [] });
      return Response.json({
        settings: {
          default_type_id: 1,
          defautl_sub_type_id: null,
          timezone: 'Mars/Olympus',
          locale: 'en',
        },
      });
    })
  );
  const view = mount();
  await flush();
  (
    view
      .all(view.root)
      .find(
        (node) =>
          node.tag === 'button' && node.props['aria-label'] === 'Add measurement for Body weight'
      )?.props.onClick as () => void
  )();
  await nextTick();
  expect(view.content()).toContain('Enter a valid date and time in your account timezone.');
  expect(view.all(view.root).some((node) => node.tag === 'form')).toBe(false);
});

test('overview dialog handles Escape, pending writes, and restores origin focus', async () => {
  let finish: (value: Response) => void = () => {};
  globalThis.fetch = stubFetch(
    mock(async (input, init) => {
      const url = String(input);
      if (init?.method === 'POST')
        return new Promise<Response>((resolve) => {
          finish = resolve;
        });
      if (url.includes('/overview') || url.includes('/exercises'))
        return Response.json({ data: [] });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  const origin = view
    .all(view.root)
    .find((node) => node.props['aria-label'] === 'Add measurement for Body weight')!;
  const open = () =>
    (origin.props.onClick as (event: { currentTarget: Element }) => void)({
      currentTarget: origin,
    });
  open();
  await nextTick();
  let dialog = view.all(view.root).find((node) => node.tag === 'dialog')!;
  expect(dialog.open).toBe(true);
  expect(dialog.props['aria-labelledby']).toBe('overview-measurement-title');
  (dialog.props.onCancel as (event: { preventDefault: () => void }) => void)({
    preventDefault() {},
  });
  await nextTick();
  expect(dialog.open).toBe(false);
  expect(origin.focused).toBe(true);
  origin.focused = false;
  open();
  await nextTick();
  dialog = view.all(view.root).find((node) => node.tag === 'dialog')!;
  const number = view.all(view.root).find((node) => node.props.type === 'number')!;
  number.value = '70';
  number.listeners.input?.({ target: number } as unknown as Event);
  await nextTick();
  (
    view.all(view.root).find((node) => node.tag === 'form')?.props.onSubmit as (e: {
      preventDefault: () => void;
    }) => void
  )({ preventDefault() {} });
  await flush();
  (dialog.props.onCancel as (event: { preventDefault: () => void }) => void)({
    preventDefault() {},
  });
  await nextTick();
  expect(dialog.open).toBe(true);
  expect(view.all(view.root).some((node) => node.tag === 'form')).toBe(true);
  finish(
    Response.json(
      { id: 'm', kind: 'body_weight', measured_at: '2026-01-01T00:00:00Z', value: 70 },
      { status: 201 }
    )
  );
  await flush();
  expect(dialog.open).toBe(false);
  expect(origin.focused).toBe(true);
});

test('failed overview write keeps the dialog and navigation closes it', async () => {
  globalThis.fetch = stubFetch(
    mock(async (input, init) => {
      const url = String(input);
      if (init?.method === 'POST') return Response.json({}, { status: 500 });
      if (url.includes('/overview') || url.includes('/exercises'))
        return Response.json({ data: [] });
      if (url.includes('/history')) return Response.json({ direction: 'higher', data: [] });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  (
    view
      .all(view.root)
      .find((node) => node.props['aria-label'] === 'Add measurement for Body weight')?.props
      .onClick as () => void
  )();
  await nextTick();
  const dialog = view.all(view.root).find((node) => node.tag === 'dialog')!;
  const number = view.all(view.root).find((node) => node.props.type === 'number')!;
  number.value = '71';
  number.listeners.input?.({ target: number } as unknown as Event);
  await nextTick();
  (
    view.all(view.root).find((node) => node.tag === 'form')?.props.onSubmit as (e: {
      preventDefault: () => void;
    }) => void
  )({ preventDefault() {} });
  await flush();
  expect(dialog.open).toBe(true);
  expect(view.content()).toContain('Could not save your change.');
  expect(Number(number.value)).toBe(71);
  await view.router.push({ name: 'progress-personal', params: { kind: 'body_weight' } });
  await flush();
  expect(dialog.open).toBe(false);
  expect(view.all(view.root).some((node) => node.tag === 'dialog')).toBe(false);
});

test('history chart uses exact chronological endpoints for irregular timestamps', async () => {
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      if (url.includes('/history'))
        return Response.json({
          direction: 'lower',
          data: [
            {
              measured_at: '2026-03-10T12:00:00Z',
              value: 72,
              source: 'manual',
              measurement_id: 'c',
            },
            {
              measured_at: '2026-01-01T10:00:00Z',
              value: 70,
              source: 'manual',
              measurement_id: 'a',
            },
            {
              measured_at: '2026-01-02T10:00:00Z',
              value: 71,
              source: 'manual',
              measurement_id: 'b',
            },
          ],
        });
      if (url.includes('/overview') || url.includes('/exercises'))
        return Response.json({ data: [] });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  await view.router.push({ name: 'progress-personal', params: { kind: 'body_weight' } });
  await flush();
  const times = ['2026-01-01T10:00:00Z', '2026-01-02T10:00:00Z', '2026-03-10T12:00:00Z'].map(
    Date.parse
  );
  expect(chartProps?.data?.datasets[0]?.data.map((point) => point.x)).toEqual(times);
  expect(chartProps?.options?.scales.x).toMatchObject({ type: 'linear', bounds: 'data' });
  expect(chartProps?.options?.scales.x.min).toBeUndefined();
  expect(chartProps?.options?.scales.x.max).toBeUndefined();
});

test('creates the first cycling FTP measurement from an empty overview', async () => {
  const writes: unknown[] = [];
  globalThis.fetch = stubFetch(
    mock(async (input, init) => {
      const url = String(input);
      if (init?.method === 'POST') {
        writes.push(JSON.parse(String(init.body)));
        return Response.json(
          { id: 'm', kind: 'cycling_ftp', measured_at: '2024-01-15T12:00:00.000Z', value: 215 },
          { status: 201 }
        );
      }
      if (url.includes('/overview') || url.includes('/exercises'))
        return Response.json({ data: [] });
      return Response.json({
        settings: {
          default_type_id: 1,
          defautl_sub_type_id: null,
          timezone: 'Europe/Berlin',
          locale: 'en',
        },
      });
    })
  );
  const view = mount();
  await flush();
  const add = view
    .all(view.root)
    .find((node) => node.props['aria-label'] === 'Add measurement for Cycling FTP');
  expect(add).toBeDefined();
  (add?.props.onClick as (() => void) | undefined)?.();
  await nextTick();
  expect(view.content()).toContain('Value (W)');
  const time = view.all(view.root).find((node) => node.props.type === 'datetime-local')!;
  const value = view.all(view.root).find((node) => node.props.type === 'number')!;
  time.value = '2024-01-15T13:00';
  time.listeners.input?.({ target: time } as unknown as Event);
  value.value = '215';
  value.listeners.input?.({ target: value } as unknown as Event);
  await nextTick();
  (
    view.all(view.root).find((node) => node.tag === 'form')?.props.onSubmit as (e: {
      preventDefault: () => void;
    }) => void
  )({ preventDefault() {} });
  await flush();
  expect(writes).toEqual([
    { kind: 'cycling_ftp', measured_at: '2024-01-15T12:00:00.000Z', value: 215 },
  ]);
  expect(view.router.currentRoute.value.name).toBe('progress');
});

test('deleting the last manual point refreshes to an empty detail and overview', async () => {
  let deleted = false;
  const point = {
    measured_at: '2026-01-01T10:00:00Z',
    value: 70,
    source: 'manual',
    measurement_id: 'm',
  };
  globalThis.fetch = stubFetch(
    mock(async (input, init) => {
      const url = String(input);
      if (init?.method === 'DELETE') {
        deleted = true;
        return new Response(null, { status: 204 });
      }
      if (url.includes('/history'))
        return Response.json({ direction: 'lower', data: deleted ? [] : [point] });
      if (url.includes('/overview'))
        return Response.json({
          data: deleted ? [] : [{ kind: 'body_weight', direction: 'lower', latest: point }],
        });
      if (url.includes('/exercises')) return Response.json({ data: [] });
      return Response.json({
        settings: { default_type_id: 1, defautl_sub_type_id: null, timezone: 'UTC', locale: 'en' },
      });
    })
  );
  const view = mount();
  await flush();
  await view.router.push({ name: 'progress-personal', params: { kind: 'body_weight' } });
  await flush();
  const click = (node: Element | undefined) =>
    (node?.props.onClick as (() => void) | undefined)?.();
  click(view.all(view.root).find((node) => node.tag === 'button' && node.text === 'Delete'));
  await nextTick();
  const buttons = view
    .all(view.root)
    .filter((node) => node.tag === 'button' && node.text === 'Delete');
  click(buttons[buttons.length - 1]);
  await flush();
  expect(view.content()).toContain('No measurements yet.');
  expect(view.content()).not.toContain('70 kg');
  expect(view.all(view.root).some((node) => node.tag === 'canvas')).toBe(false);
  expect(view.content()).not.toContain('Delete this measurement?');
  await view.router.push({ name: 'progress' });
  await flush();
  expect(view.content()).toContain('Body weight');
  expect(view.content()).not.toContain('70 kg');
  expect(
    view
      .all(view.root)
      .some((node) => node.props['aria-label'] === 'Add measurement for Body weight')
  ).toBe(true);
});
