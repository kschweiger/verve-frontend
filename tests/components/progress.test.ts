import '../helpers/vueComponents';
import { afterEach, expect, mock, test } from 'bun:test';
import { createRenderer, defineComponent, h, nextTick, ref } from 'vue';
import { createPinia } from 'pinia';
import { useUserStore } from '../../src/stores/auth';
import { createAppI18n } from '../../src/i18n';
import { createRouter, createMemoryHistory } from 'vue-router';
import { stubFetch } from '../helpers/fetch';
const { default: Panel } = await import('../../src/views/ProgressView.vue');
class Element {
  children: Element[] = [];
  parent: Element | null = null;
  props: Record<string, unknown> = {};
  text = '';
  value: string | number = '';
  type = '';
  constructor(readonly tag: string) {}
  get options() {
    return this.children.filter((child) => child.tag === 'option');
  }
  focus() {}
  getRootNode() {
    return {};
  }
  listeners: Record<string, (event: Event) => void> = {};
  addEventListener(name: string, callback: (event: Event) => void) {
    this.listeners[name] = callback;
  }
  showModal() {}
  close() {}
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
  return { id, auth, root, all, content, i18n, router };
}

test('shows empty personal metrics, zero weights, historical names and active chooser options', async () => {
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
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
