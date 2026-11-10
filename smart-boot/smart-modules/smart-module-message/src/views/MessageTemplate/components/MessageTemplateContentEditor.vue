<script setup lang="ts">
import type { InputProps } from 'antdv-next';

import { defineAsyncComponent } from 'vue';

import { useSizeSetting } from '@vben/hooks';

import { Input } from 'antdv-next';

/** 消息模板正文编辑器：按格式选择编辑方式，保存对应的原文。 */
defineOptions({ name: 'MessageTemplateContentEditor' });

withDefaults(defineProps<{ contentType?: 'HTML' | 'MARKDOWN' | 'TEXT' }>(), {
  contentType: 'TEXT',
});

const value = defineModel<string>('value', { default: '' });
const { getFormSize } = useSizeSetting();
const { TextArea } = Input;

// 按需加载当前格式的编辑器，纯文本不需要加载编辑器插件。
const MarkdownEditor = defineAsyncComponent(async () => {
  const { SmartMarkdown } = await import('@vben/plugins/smart-markdown');
  return SmartMarkdown;
});
const HtmlEditor = defineAsyncComponent(async () => {
  const { SmartTinymceEditor } = await import('@vben/plugins/smart-tinymce');
  return SmartTinymceEditor;
});
</script>

<template>
  <HtmlEditor
    v-if="contentType === 'HTML'"
    v-model:value="value"
    :height="600"
  />
  <MarkdownEditor
    v-else-if="contentType === 'MARKDOWN'"
    v-model:value="value"
    :height="600"
  />
  <TextArea
    v-else
    v-model:value="value"
    :rows="18"
    :size="getFormSize as InputProps['size']"
  />
</template>
