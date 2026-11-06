<script setup lang="ts">
/** 流程定义中的独立表单草稿；试填数据仅用于运行预览，不参与保存。 */
import type { SmartFormDefinition } from '@vben/plugins/smart-form-renderer';

import { ref, shallowRef, watch } from 'vue';

import { $t } from '@vben/locales';
import { useSmartFormDesigner } from '@vben/plugins/smart-form-designer';
import { useSmartFormRenderer } from '@vben/plugins/smart-form-renderer';

import { Button } from 'antdv-next';

const props = defineProps<{ json?: string; disabled: boolean }>();
const emit = defineEmits<{ change: []; ready: [] }>();
const [Designer, api] = useSmartFormDesigner();
const [Renderer] = useSmartFormRenderer();
const ready = ref(false);
const preview = ref(false);
const previewDefinition = shallowRef<SmartFormDefinition>();
const data = ref({});

/** 初始化及外部复制时恢复 JSON；特殊规则的解析由通用设计器完成。 */
function restore(): void {
  api.setJson(
    props.json ?? '{"rule":[],"option":{"form":{"layout":"vertical"}}}',
  );
  preview.value = false;
}

/** 就绪前先恢复草稿，避免把空设计器当作已保存定义。 */
function onReady(): void {
  restore();
  ready.value = true;
  emit('ready');
}
watch(
  () => props.json,
  () => {
    if (ready.value && props.json !== api.getJson()) restore();
  },
);
// 通过公开序列化 API 跟踪规则和选项；忽略初始化，只将后续设计修改标记为未保存。
watch(
  () => (ready.value ? api.getJson() : undefined),
  (value, previous) => {
    if (previous !== undefined && value !== previous) emit('change');
  },
);

/** 展示实际运行时的表单，重新进入预览时清空试填值。 */
function togglePreview(): void {
  if (!preview.value) {
    previewDefinition.value = api.getDefinition();
    data.value = {};
  }
  preview.value = !preview.value;
}

/**
 * 导出当前独立的表单结构。
 * @returns FormCreate 序列化后的 rule + option 文本，不含试填数据
 * @throws 设计器尚未初始化时抛出错误
 */
function getJson(): string {
  return api.getJson();
}
defineExpose({ getJson });
</script>

<template>
  <div :inert="disabled">
    <div class="mb-3 flex justify-end">
      <Button :disabled="!ready" @click="togglePreview">
        {{
          $t(
            preview
              ? 'bpm.templatePage.backToDesign'
              : 'bpm.templatePage.preview',
          )
        }}
      </Button>
    </div>
    <Designer
      v-show="!preview"
      :config="{ showSaveBtn: false, showPreviewBtn: false }"
      height="calc(100vh - 220px)"
      @ready="onReady"
    />
    <Renderer
      v-if="preview && previewDefinition"
      v-model="data"
      :definition="previewDefinition"
      class="mx-auto max-w-4xl p-6"
    />
  </div>
</template>
