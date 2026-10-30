<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useAuthStore } from '@smart/common/store';

/** 业务后台与 IAM 共用钉钉授权回调，由后端使用临时授权码建立系统登录态。 */
defineOptions({ name: 'DingtalkCallback' });

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const errorMessage = ref('');

/** 从回调参数中读取单值，拒绝重复参数造成的歧义。 */
function singleQueryValue(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/** iframe 回调先返回同源主页面，主页面只提交一次授权码；后端的一次性 state 拒绝重放。 */
onMounted(async () => {
  if (window.parent !== window) {
    // 钉钉开启扫码确认提示后会在 iframe 内回调；先返回同源主页面，避免重复兑换授权码。
    try {
      if (window.parent.location.origin === window.location.origin) {
        window.parent.location.replace(window.location.href);
        return;
      }
    } catch {
      // 跨域父页面不能接收授权回调，保留错误提示且不建立 iframe 内的登录态。
    }
    errorMessage.value = '钉钉登录回调无法返回主页面，请返回登录页重试';
    return;
  }

  // 授权码是一次性凭证，读取后立即从地址栏清除，避免留在浏览器历史中。
  const code =
    singleQueryValue(route.query.code) ??
    singleQueryValue(route.query.authCode);
  const state = singleQueryValue(route.query.state);
  const authorizationError = singleQueryValue(route.query.error);
  window.history.replaceState(
    window.history.state,
    '',
    window.location.pathname,
  );

  if (authorizationError) {
    errorMessage.value = '钉钉授权未完成，请返回登录页重试';
    return;
  }
  if (!code || !state) {
    errorMessage.value = '钉钉登录回调缺少必要参数';
    return;
  }
  try {
    await authStore.completeDingtalkLogin(code, state);
  } catch (error) {
    // 优先展示服务端的公开业务提示，避免将来源配置问题误报为授权失效。
    const responseMessage = (
      error as null | { response?: { data?: { message?: unknown } } }
    )?.response?.data?.message;
    errorMessage.value =
      typeof responseMessage === 'string' && responseMessage.trim()
        ? responseMessage
        : '钉钉登录失败，请重试';
  }
});
</script>

<template>
  <div
    class="mx-auto flex w-full max-w-md flex-col items-center gap-4 p-6 text-center"
  >
    <template v-if="errorMessage">
      <p role="alert">{{ errorMessage }}</p>
      <button
        class="min-h-11 rounded-md bg-primary px-5 text-primary-foreground"
        type="button"
        @click="router.replace('/auth/login')"
      >
        返回登录
      </button>
    </template>
    <p v-else role="status">正在完成钉钉登录…</p>
  </div>
</template>
