<script setup lang="ts">
import { ref, watch } from 'vue';

import { IconifyIcon } from '@vben/icons';

/** 展示本地图标，图片缺失或加载失败时优先显示应用简称，否则回退默认图标。 */
const props = defineProps<{
  /** 门户传入应用简称，表单未传入时保留默认图标。 */
  fallbackText?: string;
  /** 封面使用 cover 铺满裁切，图标和表单默认 contain 完整显示。 */
  fit?: 'contain' | 'cover';
  logoBase64?: null | string;
  /** 门户封面使用较大的默认内容，表单预览保留紧凑尺寸。 */
  variant?: 'cover' | 'icon';
}>();
const failed = ref(false);

// 更换表单图片后重新尝试展示，避免上一次失败阻止新图显示。
watch(
  () => props.logoBase64,
  () => {
    failed.value = false;
  },
);
</script>

<template>
  <span
    aria-hidden="true"
    class="flex size-full items-center justify-center overflow-hidden rounded-[inherit]"
  >
    <img
      v-if="logoBase64 && !failed"
      :src="logoBase64"
      alt=""
      class="size-full"
      :class="fit === 'cover' ? 'object-cover' : 'object-contain'"
      @error="failed = true"
    />
    <span
      v-else-if="fallbackText"
      class="iam-application-logo-initials select-none font-semibold leading-none tracking-tight"
      :class="variant === 'cover' ? 'text-5xl' : 'text-2xl'"
    >
      {{ fallbackText }}
    </span>
    <IconifyIcon
      v-else
      :class="variant === 'cover' ? 'size-12' : 'size-6'"
      icon="lucide:app-window"
    />
  </span>
</template>
