<script setup lang="ts">
import type { Recordable } from '@vben/types';

import { computed, ref, unref } from 'vue';

import { $ct as t } from '@vben/locales';

import { VbenLoading, VbenTooltip } from '@vben-core/shadcn-ui';

/** 文本验证码组件的尺寸与数据加载配置。 */
interface Props {
  height?: string;
  api: () => Promise<any>;
}

const props = withDefaults(defineProps<Props>(), {
  height: '40px',
});

const emit = defineEmits<{ afterRefresh: any }>();

const captchaData = ref<Recordable<any>>({});
const loading = ref(false);

const imageSrc = computed(() => {
  return unref(captchaData).text?.image;
});

/**
 * 加载验证码，并在成功后通知调用方更新验证码数据。
 *
 * @returns 请求结束后完成的 Promise；加载期间重复调用直接返回
 * @throws 将 API 请求异常传递给调用方
 */
const refresh = async () => {
  // 避免并发刷新导致验证码图片与服务端用于校验的数据不一致。
  if (loading.value) {
    return;
  }

  loading.value = true;
  try {
    captchaData.value = await props.api();
    emit('afterRefresh', unref(captchaData));
  } finally {
    // 请求失败时也恢复刷新入口，允许用户重试。
    loading.value = false;
  }
};

/**
 * 使用当前验证码的标识组装服务端校验参数。
 *
 * @param data 用户输入的验证码
 * @returns 包含验证码标识、类型和输入值的校验参数
 * @throws 无
 */
const createValidateParameter = (data: any) => {
  const { key, type } = unref(captchaData);

  return {
    key,
    text: {
      code: data,
    },
    type,
  };
};

const computedImgStyle = computed(() => {
  return {
    height: props.height,
  };
});

defineExpose({
  createValidateParameter,
  refresh,
});

refresh();
</script>

<template>
  <VbenTooltip>
    {{ t('authentication.refreshCode') }}
    <template #trigger>
      <button
        :aria-busy="loading"
        :aria-label="t('authentication.refreshCode')"
        :disabled="loading"
        :style="computedImgStyle"
        class="relative inline-flex min-w-20 cursor-pointer items-center justify-center align-middle disabled:cursor-wait"
        type="button"
        @click="refresh"
      >
        <img
          v-if="imageSrc"
          :alt="t('ui.captcha.alt')"
          :src="imageSrc"
          :style="computedImgStyle"
          class="max-w-full"
        />
        <VbenLoading :spinning="loading" />
      </button>
    </template>
  </VbenTooltip>
</template>

<style scoped></style>
