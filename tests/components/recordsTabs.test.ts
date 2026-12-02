import '../helpers/vueComponents';
import { afterEach, expect, mock, test } from 'bun:test';
import { createRenderer, defineComponent, h, nextTick } from 'vue';
import { createPinia } from 'pinia';
import { useUserStore } from '../../src/stores/auth';
import { useRecordsStore } from '../../src/stores/records';
import { createAppI18n } from '../../src/i18n';
import { stubFetch } from '../helpers/fetch';
const { default: Panel } = await import('../../src/views/RecordsView.vue');
class Element {
  children: Element[] = [];
  parent: Element | null = null;
  props: Record<string, unknown> = {};
  text = '';
  value: string | number = '';
  type = '';
  style = { display: '' };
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
  const app = renderer.createApp(Panel);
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
  return {
    auth,
    root,
    all,
    content,
    i18n,
    records: useRecordsStore(pinia),
    unmount: () => app.unmount(),
  };
}

test('switches tabs with keyboard without refetching and keeps shared filters', async () => {
  const calls: string[] = [];
  globalThis.fetch = stubFetch(
    mock(async (input) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('/highlights/measurements') || url.includes('/highlights/'))
        return Response.json({ data: {} });
      if (url.includes('/activity_types'))
        return Response.json({ data: [{ id: 1, name: 'Run', sub_types: [] }] });
      if (url.includes('/users/me/settings'))
        return Response.json({
          settings: {
            default_type_id: 1,
            defautl_sub_type_id: null,
            timezone: 'UTC',
            locale: 'en',
          },
        });
      return Response.json({ id: 'u', name: 'User', email: 'u@example.com' });
    })
  );
  const view = mount();
  await flush();
  await flush();
  const tabs = view.all(view.root).filter((node) => node.props.role === 'tab');
  expect(tabs).toHaveLength(2);
  expect(tabs[0]?.props['aria-selected']).toBe(true);
  view.records.scope = 'lifetime';
  view.records.year = 2025;
  view.records.typeId = 2;
  await flush();
  const before = calls.length;
  (tabs[0]?.props.onKeydown as (event: { key: string; preventDefault: () => void }) => void)({
    key: 'ArrowRight',
    preventDefault() {},
  });
  await nextTick();
  expect(tabs[1]?.props['aria-selected']).toBe(true);
  expect(tabs[1]?.focused).toBe(true);
  expect(
    view.all(view.root).find((node) => node.props['aria-label'] === 'Activity type')?.parent?.style
      .display
  ).toBe('none');
  expect(view.records.scope).toBe('lifetime');
  expect(view.records.year).toBe(2025);
  expect(view.records.typeId).toBe(2);
  expect(
    view.all(view.root).find((node) => node.props.id === 'records-panel-activities')?.style.display
  ).toBe('none');
  expect(
    view.all(view.root).find((node) => node.props.id === 'records-panel-measurements')?.style
      .display
  ).not.toBe('none');
  expect(calls).toHaveLength(before);
  (tabs[1]?.props.onKeydown as (event: { key: string; preventDefault: () => void }) => void)({
    key: 'Home',
    preventDefault() {},
  });
  await nextTick();
  expect(tabs[0]?.props['aria-selected']).toBe(true);
  expect(calls).toHaveLength(before);
});
