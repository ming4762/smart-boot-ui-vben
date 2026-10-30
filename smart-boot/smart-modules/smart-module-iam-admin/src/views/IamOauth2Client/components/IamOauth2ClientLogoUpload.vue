<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';

import { VCropper } from '@vben/common-ui';
import { IconifyIcon } from '@vben/icons';

import { warnMessage } from '@smart/common/utils';
import { useWindowSize } from '@vueuse/core';
import { Button, ImagePreviewGroup, Modal, Upload } from 'antdv-next';

import IamOauth2ClientLogo from './IamOauth2ClientLogo.vue';

/** 应用图标由 VCropper 裁剪、压缩为本地 Data URL，仅随客户端表单保存；取消裁剪保留原图。 */
defineProps<{ disabled?: boolean }>();
const emit = defineEmits<{ busyChange: [busy: boolean] }>();
const value = defineModel<null | string>('value');
// 与门户封面统一为 2:1；最长边不超过服务端 512px 限制，超限时按宽度逐级压缩。
const LOGO_ASPECT_RATIO = 2;
const MAX_LOGO_BYTES = 500 * 1024;
const LOGO_OUTPUT_WIDTHS = [512, 384, 256, 192, 128];
const processing = ref(false);
const selecting = ref(false);
// 直接预览当前表单图标，裁剪确认后无需先保存客户端。
const previewOpen = ref(false);
const cropperOpen = ref(false);
const cropSource = ref('');
const cropperRef = ref<InstanceType<typeof VCropper>>();
const { width } = useWindowSize();
const cropperWidth = computed(() =>
  Math.min(500, Math.max(180, width.value - 96)),
);
const busy = computed(
  () => selecting.value || processing.value || cropperOpen.value,
);
let disposed = false;

/** 释放选图临时地址，取消操作不会改变表单里的原图标。 */
function clearCropSource() {
  if (cropSource.value) {
    URL.revokeObjectURL(cropSource.value);
    cropSource.value = '';
  }
}

/** 关闭裁剪窗口并解除外层编辑表单锁定。 */
function closeCropper() {
  if (processing.value) {
    return;
  }
  cropperOpen.value = false;
  clearCropSource();
  emit('busyChange', false);
}

/**
 * 校验源图并打开裁剪窗口，阻止 Upload 自动上传未经确认的原图。
 * @param file 用户选择的 PNG 或 JPG 图片
 * @returns false，禁止默认上传；无效图片显示提示并保留原图标
 */
async function selectLogo(file: File) {
  if (busy.value) {
    return false;
  }
  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    warnMessage('请选择 PNG 或 JPG 图片');
    return false;
  }
  if (file.size === 0 || file.size > 2 * 1024 * 1024) {
    warnMessage('图片不能为空且不能超过 2MB');
    return false;
  }
  selecting.value = true;
  emit('busyChange', true);
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    if (disposed) {
      return false;
    }
    // 原图只用于选区，保存尺寸由裁剪导出控制，不以最终图片的尺寸限制拦截原图。
    cropSource.value = source;
    cropperOpen.value = true;
  } catch {
    warnMessage('图片无法读取，请重新选择');
  } finally {
    selecting.value = false;
    if (!cropperOpen.value) {
      URL.revokeObjectURL(source);
      emit('busyChange', false);
    }
  }
  return false;
}

/**
 * 将已限制大小的裁剪结果转为 Data URL，保持组件只管理本地表单值。
 * @param blob 裁剪后的 PNG 图片
 * @returns 图片 Data URL
 * @throws FileReader 读取失败时拒绝，由裁剪确认逻辑统一提示
 */
function readLogoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener(
      'load',
      () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('图片读取失败'));
        }
      },
      { once: true },
    );
    reader.addEventListener(
      'error',
      () => reject(reader.error ?? new Error('图片读取失败')),
      { once: true },
    );
    reader.addEventListener(
      'abort',
      () => reject(new Error('图片读取已取消')),
      { once: true },
    );
    reader.readAsDataURL(blob);
  });
}

/**
 * 导出与门户封面一致的 2:1 PNG，超限时等比缩小，用户保存客户端表单时才写入数据库。
 * @returns 本地图片处理完成；失败时提示并保留原图及裁剪区域
 */
async function confirmCrop() {
  if (processing.value || !cropperRef.value) {
    return;
  }
  processing.value = true;
  try {
    let blob: Blob | undefined;
    try {
      // PNG 不支持通过 quality 降低体积，逐级缩小尺寸以保留透明背景。
      for (const size of LOGO_OUTPUT_WIDTHS) {
        // VCropper 会乘以屏幕像素比，反向换算以限制最终图片的物理尺寸。
        const targetSize = size / (window.devicePixelRatio || 1);
        const result = await cropperRef.value.getCropImage(
          'image/png',
          1,
          'blob',
          targetSize,
          targetSize / LOGO_ASPECT_RATIO,
        );
        if (!(result instanceof Blob) || result.size === 0) {
          warnMessage('裁剪失败，请重新选择图片');
          return;
        }
        blob = result;
        if (blob.size <= MAX_LOGO_BYTES) {
          break;
        }
      }
      if (!blob || blob.size > MAX_LOGO_BYTES) {
        warnMessage('图片压缩后仍超过 500KB，请选择更简洁的图标');
        return;
      }
    } catch {
      warnMessage('裁剪失败，请重新选择图片');
      return;
    }
    const dataUrl = await readLogoDataUrl(blob);
    if (disposed) {
      return;
    }
    value.value = dataUrl;
    processing.value = false;
    closeCropper();
  } catch {
    warnMessage('图片处理失败，请重新选择图片');
  } finally {
    processing.value = false;
  }
}

onBeforeUnmount(() => {
  disposed = true;
  clearCropSource();
});
</script>

<template>
  <div class="flex w-full items-center gap-4">
    <button
      type="button"
      :disabled="!value"
      :aria-label="value ? '预览应用图标' : '未设置应用图标'"
      :title="value ? '点击预览' : undefined"
      class="bg-muted text-muted-foreground focus-visible:ring-ring flex h-20 w-40 shrink-0 cursor-zoom-in items-center justify-center rounded-xl border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-default"
      @click="previewOpen = true"
    >
      <IamOauth2ClientLogo :logo-base64="value" />
    </button>
    <ImagePreviewGroup
      v-if="value"
      :items="[value]"
      :preview="{
        open: previewOpen,
        onOpenChange: (open: boolean) => (previewOpen = open),
      }"
    />
    <div class="min-w-0">
      <div class="flex flex-wrap items-center gap-2">
        <Upload
          accept="image/png,image/jpeg"
          :before-upload="selectLogo"
          :disabled="disabled || busy"
          :show-upload-list="false"
        >
          <Button :disabled="disabled || busy" :loading="processing">
            <template #icon>
              <IconifyIcon aria-hidden="true" icon="lucide:upload" />
            </template>
            {{ value ? '更换并裁剪' : '选择并裁剪' }}
          </Button>
        </Upload>
        <Button
          v-if="value"
          :disabled="disabled || busy"
          type="text"
          @click="value = null"
        >
          移除
        </Button>
      </div>
      <p class="text-muted-foreground mb-0 mt-2 text-xs leading-5">
        原图支持 PNG、JPG，最大 2MB；裁剪后自动压缩至 500KB 内，保存表单后生效
      </p>
    </div>
    <Modal
      :open="cropperOpen"
      title="裁剪应用图标"
      centered
      :width="548"
      :mask-closable="false"
      :closable="!processing"
      :keyboard="!processing"
      :confirm-loading="processing"
      :cancel-button-props="{ disabled: processing }"
      destroy-on-hidden
      cancel-text="取消"
      ok-text="确认裁剪"
      @ok="confirmCrop"
      @cancel="closeCropper"
    >
      <p class="text-muted-foreground mb-4 text-sm">
        按门户封面 2:1 比例裁剪，拖动裁剪框选择区域，拖动边角可调整大小。
      </p>
      <div class="flex min-h-48 items-center justify-center overflow-hidden">
        <VCropper
          v-if="cropSource"
          ref="cropperRef"
          :img="cropSource"
          :width="cropperWidth"
          :height="400"
          :aspect-ratio="`${LOGO_ASPECT_RATIO}:1`"
        />
      </div>
    </Modal>
  </div>
</template>
