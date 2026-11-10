<script setup lang="ts">
import type {
  SmartMarkdownLang,
  SmartMarkdownListeners,
  SmartMarkdownProps,
} from './types';

import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  unref,
  useAttrs,
  useTemplateRef,
  watch,
} from 'vue';

import { $t as t } from '@vben/locales';
import { preferences } from '@vben/preferences';

import Vditor from 'vditor';
import vditorPackage from 'vditor/package.json';

import { getTheme } from './getTheme';
import { prepareVditorResources } from './vditor-resources';

defineOptions({
  name: 'SmartMarkdown',
  inheritAttrs: false,
});

const props = withDefaults(defineProps<SmartMarkdownProps>(), {
  value: '',
  width: '100%',
  height: 500,
});
const emit = defineEmits<SmartMarkdownListeners>();

const attrs = useAttrs();

const elRef = useTemplateRef<HTMLDivElement>('elRef');

const editorValueRef = ref(props.value || '');

/** 初始化中的实例需要等 after 完成后才能安全销毁。 */
interface EditorState {
  disposed: boolean;
  instance: null | Vditor;
  ready: boolean;
  resources: ReturnType<typeof prepareVditorResources>;
}

let editorState: EditorState | null = null;

/** 与应用构建插件约定的资源路径，按版本隔离以避免缓存混用。 */
const defaultCdn = `${import.meta.env.BASE_URL}vditor/${vditorPackage.version}`;
const computedCdn = computed(() => props.options?.cdn ?? defaultCdn);

/**
 * 预览
 */
const htmlContentRef = ref('');
const computedIsHtml = computed(() => props.mode === 'html');

/**
 * 国际化语言
 */
const computedLang = computed<SmartMarkdownLang>(() => {
  if (props.lang) {
    return props.lang;
  }
  let lang: SmartMarkdownLang;
  switch (preferences.app.locale) {
    case 'en-US': {
      lang = 'en_US';
      break;
    }
    default: {
      lang = 'zh_CN';
      break;
    }
  }
  return lang;
});

/**
 * 编辑器主题
 */
const computedEditorTheme = computed(() => {
  let theme = props.theme as string | undefined;
  if (!theme) {
    theme = preferences.theme.mode;
  }
  return getTheme(theme);
});

watch(computedEditorTheme, (value) => {
  if (props.mode === 'preview') {
    renderPreview();
  } else if (editorState?.ready) {
    editorState.instance?.setTheme(value as never);
  }
});

/**
 * 编辑器模式
 */
const computedMode = computed(() => {
  if (props.mode === 'html' || props.mode === 'preview') {
    return undefined;
  }
  return props.mode ?? 'ir';
});

/**
 * 编辑器配置
 */
const computedVditorOptions = computed(() => {
  const options: Record<string, any> = {
    placeholder: t('ui.placeholder.input'),
    toolbarConfig: {
      pin: true,
    },
    cache: {
      enable: false,
    },
    ...props.options,
    cdn: unref(computedCdn),
    width: props.width,
    height: props.height,
    lang: unref(computedLang),
    mode: unref(computedMode),
  };
  const theme = unref(computedEditorTheme);
  if (theme === 'dark') {
    options.theme = theme;
    options.preview = {
      ...options.preview,
      theme: {
        current: 'dark',
        ...options.preview?.theme,
      },
    };
  }
  return options;
});

/**
 * 初始化编辑器
 */
const initEditor = () => {
  if (editorState) {
    return;
  }
  const el = unref(elRef);
  if (!el) {
    return;
  }
  const options = unref(computedVditorOptions);
  const state: EditorState = {
    disposed: false,
    instance: null,
    ready: false,
    resources: prepareVditorResources(options.cdn, options.icon),
  };
  editorState = state;
  try {
    state.instance = new Vditor(el, {
      ...options,
      input(value: string) {
        if (state.disposed || !state.ready || editorState !== state) {
          return;
        }
        editorValueRef.value = value;
        emit('update:value', value);
        emit('change', value);
      },
      after() {
        // Vditor 在 after 返回后还会加载图标；下一轮再同步或清理，避免打断内部初始化。
        void nextTick(() => {
          state.ready = true;
          state.resources.markReady();
          if (state.disposed || editorState !== state) {
            disposeEditor(state);
            return;
          }
          state.instance?.setTheme(unref(computedEditorTheme) as never);
          state.instance?.setValue(unref(editorValueRef), true);
        }).catch((error: unknown) => {
          console.error('[SmartMarkdown] 编辑器就绪处理失败', error);
        });
      },
    });
  } catch (error) {
    state.disposed = true;
    editorState = null;
    console.error('[SmartMarkdown] 编辑器初始化失败', error);
  }
};

/** 获取只读展示资源配置，与编辑器使用同一资源地址。 */
const getPreviewOptions = () => {
  return {
    cdn: unref(computedCdn),
    mode: unref(computedEditorTheme) as never,
    theme: {
      current: getTheme(unref(computedEditorTheme), 'content'),
    },
    hljs: {
      style: getTheme(unref(computedEditorTheme), 'code'),
    },
  };
};

const renderPreview = () => {
  const el = unref(elRef);
  if (!el) {
    return;
  }
  Vditor.preview(el, props.value, getPreviewOptions());
};

watch(
  () => props.value,
  async (value) => {
    const editorValue = unref(editorValueRef);
    if (value === editorValue) {
      return;
    }
    editorValueRef.value = value;
    if (unref(computedIsHtml)) {
      htmlContentRef.value = await Vditor.md2html(value, getPreviewOptions());
    } else if (props.mode === 'preview') {
      renderPreview();
    } else {
      if (editorState?.ready) {
        editorState.instance?.setValue(value);
      }
    }
  },
);

/** 清理已经完成初始化的实例；初始化中的实例由过期 after 回调收尾。 */
const disposeEditor = (state: EditorState) => {
  if (!state.ready || !state.instance) {
    return;
  }
  try {
    state.resources.destroyEditor(state.instance);
  } catch (error) {
    console.error('[SmartMarkdown] 编辑器销毁失败', error);
  } finally {
    state.instance = null;
  }
};

/** 使旧实例回调立即失效，避免卸载后继续同步内容或触发事件。 */
const destroy = () => {
  const state = editorState;
  editorState = null;
  if (state) {
    state.disposed = true;
    // 4.0.1 不能取消进行中的 Lute 初始化，提前 destroy 会被后续 initUI 再次绑定监听。
    disposeEditor(state);
  }
};

onMounted(() => {
  if (unref(computedIsHtml)) {
    return;
  }
  if (props.mode === 'preview') {
    renderPreview();
  } else {
    initEditor();
  }
});

onBeforeUnmount(() => {
  destroy();
});
</script>

<template>
  <div v-bind="attrs" v-if="computedIsHtml" v-html="htmlContentRef"></div>
  <div v-bind="attrs" v-else ref="elRef"></div>
</template>

<style></style>
