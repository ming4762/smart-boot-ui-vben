import type { App, Component } from 'vue';

import { createApp, defineComponent, h, nextTick, ref } from 'vue';

import { afterEach, assert, describe, expect, it, vi } from 'vitest';

import { useSmartMarkdown } from '../use-smart-markdown';

// 只替换编辑器视图，保留真实 Vue 生命周期和 Store，验证 hook 的公共契约。
vi.mock('../smart-markdown.vue', async () => {
  const { defineComponent, h } = await import('vue');
  return {
    default: defineComponent({
      inheritAttrs: false,
      props: {
        value: { type: String, default: undefined },
        height: { type: [Number, String], default: undefined },
        theme: { type: String, default: undefined },
        options: { type: Object, default: undefined },
      },
      emits: ['update:value', 'change'],
      setup(props, { attrs, emit, slots }) {
        return () =>
          h('section', { ...attrs, 'data-theme': props.theme }, [
            h('textarea', {
              value: props.value,
              'data-height': props.height,
              'data-options': JSON.stringify(props.options),
              onInput: (event: Event) => {
                const value = (event.target as HTMLTextAreaElement).value;
                emit('update:value', value);
                emit('change', value);
              },
            }),
            slots.default?.(),
          ]);
      },
    }),
  };
});

let app: App | undefined;
let host: HTMLDivElement;

/** 挂载宿主组件，通过 DOM 观察 hook 传入的值和事件。 */
async function mount(component: Component) {
  host = document.createElement('div');
  document.body.append(host);
  app = createApp(component);
  app.mount(host);
  await nextTick();
}

/**
 * 通过真实 input 事件模拟用户编辑，确保输入元素存在后再操作。
 * @param value 模拟输入的 Markdown 内容
 * @returns 等待 Vue 完成输入后的响应式更新
 * @throws 输入元素未渲染时抛出断言错误
 */
async function input(value: string) {
  const textarea = host.querySelector('textarea');
  assert(textarea, 'Markdown 输入元素应已渲染');
  textarea.value = value;
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  await nextTick();
}

afterEach(() => {
  app?.unmount();
  app = undefined;
  host?.remove();
});

describe('useSmartMarkdown', () => {
  it('支持默认空内容、挂载前赋值和实例状态隔离', async () => {
    const [Markdown, api] = useSmartMarkdown();
    const [, otherApi] = useSmartMarkdown({ value: '独立内容' });
    expect(api.getValue()).toBe('');
    api.setValue('挂载前内容');

    await mount(defineComponent(() => () => h(Markdown)));

    expect(host.querySelector('textarea')?.value).toBe('挂载前内容');
    expect(otherApi.getValue()).toBe('独立内容');
  });

  it('aPI 更新内容并通知选择器订阅，不主动触发组件事件', async () => {
    const [Markdown, api] = useSmartMarkdown({ value: '初始值' });
    const onChange = vi.fn();
    const onUpdate = vi.fn();
    await mount(
      defineComponent(() => {
        const content = api.useStore((state) => state.value ?? '');
        return () =>
          h('div', [
            h(Markdown, { onChange, 'onUpdate:value': onUpdate }),
            h('output', content.value),
          ]);
      }),
    );

    api.setValue('API 内容');
    await nextTick();

    expect(api.getValue()).toBe('API 内容');
    expect(host.querySelector('textarea')?.value).toBe('API 内容');
    expect(host.querySelector('output')?.textContent).toBe('API 内容');
    expect(onUpdate).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('用户输入先更新 API 再透传 update:value 和 change 事件', async () => {
    const [Markdown, api] = useSmartMarkdown();
    const observed: string[] = [];
    const onUpdate = vi.fn((value: string) => {
      observed.push(`update:${value}:${api.getValue()}`);
    });
    const onChange = vi.fn((value: string) => {
      observed.push(`change:${value}:${api.getValue()}`);
    });
    await mount(
      defineComponent(
        () => () => h(Markdown, { onChange, 'onUpdate:value': onUpdate }),
      ),
    );

    await input('用户输入');

    expect(observed).toEqual([
      'update:用户输入:用户输入',
      'change:用户输入:用户输入',
    ]);
    expect(onUpdate).toHaveBeenCalledExactlyOnceWith('用户输入');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('用户输入');
  });

  it('合并嵌套配置、替换数组并支持函数式更新', async () => {
    const [Markdown, api] = useSmartMarkdown({
      height: 300,
      options: {
        preview: { delay: 100, markdown: { toc: true } },
        toolbar: ['bold', 'italic'],
      },
    });
    await mount(defineComponent(() => () => h(Markdown)));

    api.setState({ options: { preview: { delay: 200 }, toolbar: ['link'] } });
    api.setState((previous) => ({ height: Number(previous.height) + 50 }));
    await nextTick();

    const textarea = host.querySelector('textarea');
    assert(textarea, 'Markdown 输入元素应已渲染');
    expect(textarea.dataset.height).toBe('350');
    const options = textarea.dataset.options;
    assert(options, '编辑器配置应已传入输入元素');
    expect(JSON.parse(options)).toEqual({
      preview: { delay: 200, markdown: { toc: true } },
      toolbar: ['link'],
    });
  });

  it('组件显式属性优先，外部受控内容变化同步 API', async () => {
    const [Markdown, api] = useSmartMarkdown({ value: 'hook', height: 300 });
    const value = ref('外部绑定');
    await mount(
      defineComponent(
        () => () => h(Markdown, { value: value.value, height: 400 }),
      ),
    );
    expect(api.getValue()).toBe('外部绑定');
    api.setState({ height: 500 });
    await nextTick();
    expect(host.querySelector('textarea')?.dataset.height).toBe('400');

    value.value = '';
    await nextTick();
    expect(host.querySelector('textarea')?.value).toBe('');
    expect(api.getValue()).toBe('');
  });

  it('支持 v-model 形式的绑定和用户输入回写', async () => {
    const [Markdown, api] = useSmartMarkdown();
    const value = ref('绑定内容');
    await mount(
      defineComponent(
        () => () =>
          h(Markdown, {
            value: value.value,
            'onUpdate:value': (content: string) => (value.value = content),
          }),
      ),
    );

    await input('新的绑定内容');

    expect(value.value).toBe('新的绑定内容');
    expect(api.getValue()).toBe('新的绑定内容');
    expect(host.querySelector('textarea')?.value).toBe('新的绑定内容');
  });

  it('透传属性与插槽且不会重复触发原生事件', async () => {
    const [Markdown] = useSmartMarkdown();
    const onClick = vi.fn();
    await mount(
      defineComponent(
        () => () =>
          h(
            Markdown,
            { 'data-example': 'markdown', class: 'custom', onClick },
            { default: () => h('span', '插槽内容') },
          ),
      ),
    );

    const section = host.querySelector('section');
    assert(section, 'Markdown 容器应已渲染');
    expect(section.dataset.example).toBe('markdown');
    expect(section.classList.contains('custom')).toBe(true);
    expect(section.querySelector('span')?.textContent).toBe('插槽内容');
    section.click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('卸载期间保留 API 状态并在重挂载时恢复', async () => {
    const [Markdown, api] = useSmartMarkdown({ value: '初始内容' });
    const visible = ref(true);
    await mount(
      defineComponent(() => () => (visible.value ? h(Markdown) : null)),
    );
    await input('卸载前编辑');
    visible.value = false;
    await nextTick();
    expect(host.querySelector('textarea')).toBeNull();
    expect(api.getValue()).toBe('卸载前编辑');

    api.setValue('卸载期间更新');
    visible.value = true;
    await nextTick();

    expect(host.querySelector('textarea')?.value).toBe('卸载期间更新');
  });
});
