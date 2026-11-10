import type { App } from 'vue';

import { createApp, defineComponent, h, nextTick, ref } from 'vue';

import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import SmartMarkdown from '../smart-markdown.vue';

/** 记录 Vditor 的公开交互，主动控制 after 以覆盖异步初始化边界。 */
interface EditorFixture {
  options: Record<string, any>;
  destroy: ReturnType<typeof vi.fn>;
  setTheme: ReturnType<typeof vi.fn>;
  setValue: ReturnType<typeof vi.fn>;
}

const mocks = vi.hoisted(() => ({
  instances: [] as EditorFixture[],
  preview: vi.fn(),
  md2html: vi.fn(),
}));

vi.mock('@vben/locales', () => ({ $t: (key: string) => key }));
vi.mock('@vben/preferences', () => ({
  preferences: { app: { locale: 'zh-CN' }, theme: { mode: 'light' } },
}));
vi.mock('vditor', () => ({
  default: class {
    static md2html = mocks.md2html;
    static preview = mocks.preview;

    constructor(_element: HTMLElement, options: Record<string, any>) {
      const fixture: EditorFixture = {
        options,
        destroy: vi.fn(),
        setTheme: vi.fn(),
        setValue: vi.fn(),
      };
      mocks.instances.push(fixture);
      return fixture;
    }
  },
}));

let app: App | undefined;
let host: HTMLDivElement;

/**
 * 获取已创建的编辑器替身，缺失时直接使测试失败，避免静默跳过交互断言。
 * @param index 编辑器实例在创建记录中的下标
 * @returns 已存在的编辑器替身
 * @throws 编辑器尚未创建时抛出断言错误
 */
function getEditor(index = 0): EditorFixture {
  const editor = mocks.instances[index];
  assert(editor, `编辑器实例 ${index} 应已创建`);
  return editor;
}

/** 使用真实组件挂载，Vditor 本身由可控制就绪时机的替身提供。 */
async function mount(component: ReturnType<typeof defineComponent>) {
  host = document.createElement('div');
  document.body.append(host);
  app = createApp(component);
  app.mount(host);
  await nextTick();
}

/** 模拟 Vditor 完成初始化，并等待组件的延后就绪同步。 */
async function ready(editor: EditorFixture) {
  editor.options.after();
  await nextTick();
}

beforeEach(() => {
  mocks.instances.length = 0;
  mocks.preview.mockReset().mockResolvedValue(undefined);
  mocks.md2html.mockReset().mockResolvedValue('<p>转换内容</p>');
});

afterEach(() => {
  app?.unmount();
  app = undefined;
  host?.remove();
  vi.restoreAllMocks();
});

describe('smartMarkdown 组件', () => {
  it('就绪前缓存最新内容和主题，不提前调用 Vditor 方法', async () => {
    const value = ref('初始内容');
    const theme = ref<'dark' | 'light'>('light');
    await mount(
      defineComponent(
        () => () =>
          h(SmartMarkdown, { value: value.value, theme: theme.value }),
      ),
    );
    const editor = getEditor();
    value.value = '就绪前更新';
    theme.value = 'dark';
    await nextTick();

    expect(editor.setValue).not.toHaveBeenCalled();
    expect(editor.setTheme).not.toHaveBeenCalled();
    await ready(editor);
    expect(editor.setValue).toHaveBeenCalledExactlyOnceWith('就绪前更新', true);
    expect(editor.setTheme).toHaveBeenCalledExactlyOnceWith('dark');

    value.value = '就绪后更新';
    await nextTick();
    expect(editor.setValue).toHaveBeenLastCalledWith('就绪后更新');
  });

  it('直接使用组件时支持 v-model 和 change，输入不会回写造成循环', async () => {
    const value = ref('初始内容');
    const onChange = vi.fn();
    await mount(
      defineComponent(
        () => () =>
          h(SmartMarkdown, {
            value: value.value,
            onChange,
            'onUpdate:value': (content: string) => (value.value = content),
          }),
      ),
    );
    const editor = getEditor();
    await ready(editor);
    editor.setValue.mockClear();

    editor.options.input('用户编辑');
    await nextTick();

    expect(value.value).toBe('用户编辑');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('用户编辑');
    expect(editor.setValue).not.toHaveBeenCalled();
  });

  it('就绪前忽略输入回调', async () => {
    const onChange = vi.fn();
    const onUpdate = vi.fn();
    await mount(
      defineComponent(
        () => () => h(SmartMarkdown, { onChange, 'onUpdate:value': onUpdate }),
      ),
    );

    getEditor().options.input('初始化中的回调');

    expect(onUpdate).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('提前卸载使回调失效，等待 after 返回后再销毁且不写入内容', async () => {
    const onChange = vi.fn();
    const onUpdate = vi.fn();
    await mount(
      defineComponent(
        () => () => h(SmartMarkdown, { onChange, 'onUpdate:value': onUpdate }),
      ),
    );
    const editor = getEditor();
    assert(app, '宿主应用应已挂载');
    app.unmount();
    app = undefined;
    expect(editor.destroy).not.toHaveBeenCalled();

    editor.options.after();
    expect(editor.destroy).not.toHaveBeenCalled();
    await nextTick();
    editor.options.input('卸载后回调');

    expect(editor.destroy).toHaveBeenCalledOnce();
    expect(editor.setValue).not.toHaveBeenCalled();
    expect(editor.setTheme).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('已就绪的实例在卸载时销毁一次，旧回调不影响新实例', async () => {
    const key = ref(0);
    const onChange = vi.fn();
    await mount(
      defineComponent(
        () => () =>
          h(SmartMarkdown, { key: key.value, value: '新实例内容', onChange }),
      ),
    );
    const oldEditor = getEditor();
    await ready(oldEditor);
    key.value++;
    await nextTick();
    const newEditor = getEditor(1);
    await ready(newEditor);
    oldEditor.options.input('旧实例内容');

    expect(oldEditor.destroy).toHaveBeenCalledOnce();
    expect(newEditor.destroy).not.toHaveBeenCalled();
    expect(newEditor.setValue).toHaveBeenCalledExactlyOnceWith(
      '新实例内容',
      true,
    );
    expect(onChange).not.toHaveBeenCalled();

    assert(app, '宿主应用应已挂载');
    app.unmount();
    app = undefined;
    expect(newEditor.destroy).toHaveBeenCalledOnce();
  });

  it('编辑器默认使用应用 base 下的 Vditor 4.0.1 资源', async () => {
    await mount(defineComponent(() => () => h(SmartMarkdown)));

    expect(getEditor().options.cdn).toBe(
      `${import.meta.env.BASE_URL}vditor/4.0.1`,
    );
  });

  it('编辑器允许覆盖资源根地址', async () => {
    await mount(
      defineComponent(
        () => () =>
          h(SmartMarkdown, { options: { cdn: '/assets/vditor/4.0.1' } }),
      ),
    );

    expect(getEditor().options.cdn).toBe('/assets/vditor/4.0.1');
  });

  it.each([undefined, '/assets/vditor/4.0.1'])(
    'preview 模式使用相同的资源地址（%s）并响应内容更新',
    async (cdn) => {
      const value = ref('预览内容');
      await mount(
        defineComponent(
          () => () =>
            h(SmartMarkdown, {
              mode: 'preview',
              value: value.value,
              options: cdn ? { cdn } : undefined,
            }),
        ),
      );
      expect(mocks.instances).toHaveLength(0);
      expect(mocks.preview).toHaveBeenCalledWith(
        expect.any(HTMLElement),
        '预览内容',
        expect.objectContaining({
          cdn: cdn ?? `${import.meta.env.BASE_URL}vditor/4.0.1`,
        }),
      );

      value.value = '更新预览';
      await nextTick();
      expect(mocks.preview).toHaveBeenLastCalledWith(
        expect.any(HTMLElement),
        '更新预览',
        expect.objectContaining({
          cdn: cdn ?? `${import.meta.env.BASE_URL}vditor/4.0.1`,
        }),
      );
    },
  );

  it('html 内容更新时使用相同的自定义资源配置', async () => {
    const value = ref('转换前');
    await mount(
      defineComponent(
        () => () =>
          h(SmartMarkdown, {
            mode: 'html',
            value: value.value,
            options: { cdn: '/assets/vditor/4.0.1' },
          }),
      ),
    );
    value.value = '转换内容';
    await nextTick();
    await nextTick();

    expect(mocks.md2html).toHaveBeenCalledExactlyOnceWith(
      '转换内容',
      expect.objectContaining({ cdn: '/assets/vditor/4.0.1' }),
    );
    expect(host.querySelector('p')?.textContent).toBe('转换内容');
  });
});
