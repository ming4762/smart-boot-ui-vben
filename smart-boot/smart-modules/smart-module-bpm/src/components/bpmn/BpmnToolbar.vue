<script setup lang="ts">
/** 编辑器与只读查看器共用工具栏；仅发出操作事件，命令和文件处理由调用方负责。 */
import type { ButtonProps } from 'antdv-next';

import { useSizeSetting } from '@vben/hooks';
import { $t } from '@vben/locales';

import { SmartIconButton } from '@smart/components';
import { SpaceCompact, Tooltip } from 'antdv-next';

defineProps<{
  disabled: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  readOnly?: boolean;
  zoom: number;
}>();

defineEmits<{
  new: [];
  import: [];
  download: [];
  undo: [];
  redo: [];
  zoomIn: [];
  zoomOut: [];
  center: [];
}>();

const { getButtonSize } = useSizeSetting();
</script>

<template>
  <div
    class="bpmn-toolbar bg-card flex shrink-0 flex-wrap items-center gap-3 border-b px-4 py-2"
    role="group"
    :aria-label="$t(readOnly ? 'bpm.viewer.toolbar' : 'bpm.designer.toolbar')"
  >
    <SpaceCompact v-if="!readOnly">
      <SmartIconButton
        :size="getButtonSize as ButtonProps['size']"
        :disabled="disabled"
        pre-icon="ant-design:file-add-outlined"
        @click="$emit('new')"
      >
        {{ $t('bpm.designer.new') }}
      </SmartIconButton>
      <SmartIconButton
        :size="getButtonSize as ButtonProps['size']"
        :disabled="disabled"
        pre-icon="ant-design:upload-outlined"
        @click="$emit('import')"
      >
        {{ $t('bpm.designer.importFile') }}
      </SmartIconButton>
      <SmartIconButton
        :size="getButtonSize as ButtonProps['size']"
        :disabled="disabled"
        pre-icon="ant-design:download-outlined"
        @click="$emit('download')"
      >
        {{ $t('bpm.designer.download') }}
      </SmartIconButton>
    </SpaceCompact>
    <div v-if="!readOnly" class="flex items-center gap-2 border-l pl-3">
      <Tooltip :title="$t('bpm.designer.undo')">
        <span class="inline-flex">
          <SmartIconButton
            :size="getButtonSize as ButtonProps['size']"
            :disabled="disabled || !canUndo"
            :aria-label="$t('bpm.designer.undo')"
            pre-icon="ant-design:undo-outlined"
            @click="$emit('undo')"
          />
        </span>
      </Tooltip>
      <Tooltip :title="$t('bpm.designer.redo')">
        <span class="inline-flex">
          <SmartIconButton
            :size="getButtonSize as ButtonProps['size']"
            :disabled="disabled || !canRedo"
            :aria-label="$t('bpm.designer.redo')"
            pre-icon="ant-design:redo-outlined"
            @click="$emit('redo')"
          />
        </span>
      </Tooltip>
    </div>
    <div class="ms-auto flex items-center gap-2">
      <Tooltip :title="$t('bpm.designer.zoomOut')">
        <span class="inline-flex">
          <SmartIconButton
            :size="getButtonSize as ButtonProps['size']"
            :disabled="disabled || zoom <= 0.2"
            :aria-label="$t('bpm.designer.zoomOut')"
            pre-icon="ant-design:zoom-out-outlined"
            @click="$emit('zoomOut')"
          />
        </span>
      </Tooltip>
      <output
        class="text-muted-foreground min-w-12 text-center text-xs tabular-nums"
        :aria-label="$t('bpm.designer.zoom')"
      >
        {{ Math.round(zoom * 100) }}%
      </output>
      <Tooltip :title="$t('bpm.designer.zoomIn')">
        <span class="inline-flex">
          <SmartIconButton
            :size="getButtonSize as ButtonProps['size']"
            :disabled="disabled || zoom >= 4"
            :aria-label="$t('bpm.designer.zoomIn')"
            pre-icon="ant-design:zoom-in-outlined"
            @click="$emit('zoomIn')"
          />
        </span>
      </Tooltip>
      <Tooltip :title="$t('bpm.designer.center')">
        <span class="inline-flex">
          <SmartIconButton
            :size="getButtonSize as ButtonProps['size']"
            :disabled="disabled"
            :aria-label="$t('bpm.designer.center')"
            pre-icon="ant-design:fullscreen-outlined"
            @click="$emit('center')"
          />
        </span>
      </Tooltip>
    </div>
  </div>
</template>

<style scoped>
@media (max-width: 640px) {
  .bpmn-toolbar :deep(button) {
    min-width: 44px;
    min-height: 44px;
  }
}
</style>
