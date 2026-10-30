<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue';

import { SvgDingDingIcon } from '@vben/icons';
import { $t } from '@vben/locales';

import { alert, useVbenModal } from '@vben-core/popup-ui';
import { VbenButton, VbenIconButton } from '@vben-core/shadcn-ui';
import { loadScript } from '@vben-core/shared/utils';

interface Props {
  buttonType?: 'icon' | 'primary';
  clientId?: string;
  corpId?: string;
  /** 每次发起授权前领取与当前浏览器绑定的一次性 state。 */
  getState?: () => Promise<string>;
  // 是否直接在当前页面展示二维码
  inline?: boolean;
  // 登录回调地址
  redirectUri?: string;
  // 是否内嵌二维码登录
  isQrCode?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  buttonType: 'icon',
  clientId: '',
  corpId: '',
  inline: false,
  isQrCode: false,
  redirectUri: '',
  getState: undefined,
});

const containerId = `dingding_qrcode_login_${useId().replaceAll(':', '')}`;
const loginStatus = ref<
  'authorizing' | 'config-error' | 'error' | 'loading' | 'ready'
>('loading');
let qrLoginAttempt = 0;

const [Modal, modalApi] = useVbenModal({
  header: false,
  footer: false,
  fullscreenButton: false,
  class: 'size-75.5 dingding-qrcode-login-modal',
  onOpened() {
    handleQrCodeLogin();
  },
  onClosed() {
    // 关闭弹窗后，旧二维码的回调不能再触发登录或错误弹窗。
    qrLoginAttempt += 1;
  },
});

/**
 * 初始化当前一轮二维码登录，启用钉钉原生扫码确认提示，并忽略 SDK 留下的旧回调。
 */
const handleQrCodeLogin = async () => {
  const attempt = ++qrLoginAttempt;
  const { clientId, corpId, getState, redirectUri } = props;
  // 回调地址必须由服务端配置，避免当前页面 URL 变化导致钉钉回调不一致。
  if (!clientId || !redirectUri?.trim() || !getState) {
    loginStatus.value = 'config-error';
    return;
  }

  loginStatus.value = 'loading';
  try {
    const state = await getState();
    if (!state) {
      throw new Error('钉钉登录state为空');
    }
    if (!(window as any).DTFrameLogin) {
      // 二维码登录 加载资源
      await loadScript(
        'https://g.alicdn.com/dingding/h5-dingtalk-login/0.21.0/ddlogin.js',
      );
    }
    await nextTick();
    if (attempt !== qrLoginAttempt) return;

    let handled = false;
    (window as any).DTFrameLogin(
      {
        id: containerId,
        // 提示模式至少需要 500px 高度，避免内部折叠布局溢出；外层仅展示中心二维码及状态层。
        width: 300,
        height: 500,
      },
      {
        // 注意：redirect_uri 需为完整URL，扫码后钉钉会带code跳转到这里
        redirect_uri: encodeURIComponent(redirectUri),
        client_id: clientId,
        scope: 'openid corpid',
        response_type: 'code',
        state,
        prompt: 'consent',
        // 未限定组织时省略 corpId，由钉钉让用户选择登录组织。
        ...(corpId ? { corpId } : {}),
      },
      async (loginResult: any) => {
        // SDK 重新初始化后可能继续调用旧回调；每轮仅处理首次结果。
        if (attempt !== qrLoginAttempt || handled) {
          return;
        }
        handled = true;
        // 成功回调后遮住已使用的二维码，先更新界面再跳转，避免等待期间仍可重复扫码。
        loginStatus.value = 'authorizing';
        await nextTick();
        if (attempt !== qrLoginAttempt) return;
        const { redirectUrl } = loginResult;
        window.location.href = redirectUrl;
      },
      (errorMsg: string) => {
        if (attempt !== qrLoginAttempt || handled) {
          return;
        }
        handled = true;
        console.error(errorMsg);
        loginStatus.value = 'error';
        alert(`Login Error: ${errorMsg}`);
      },
    );
    if (attempt === qrLoginAttempt && !handled) {
      const iframe = document
        .querySelector(`#${containerId}`)
        ?.querySelector('iframe');
      if (iframe) {
        // 钉钉 iframe 默认隐藏 11041 扫码确认层；此开关由其登录页面处理，SDK 不透传。
        // 开启后授权回调在 iframe 内打开，回调页须先返回同源主页面，再消费一次性授权码。
        const iframeUrl = new URL(iframe.src);
        iframeUrl.searchParams.set('FEShowIframeTips', 'true');
        iframe.src = iframeUrl.toString();
      }
      loginStatus.value = 'ready';
    }
  } catch {
    if (attempt === qrLoginAttempt) {
      loginStatus.value = 'error';
    }
  }
};

/**
 * 移动端先领取与浏览器绑定的 state，再打开钉钉授权页。
 */
const handleLogin = async () => {
  const { clientId, corpId, getState, isQrCode, redirectUri } = props;
  if (!clientId || !redirectUri?.trim() || !getState) {
    alert($t('authentication.dingdingLoginConfigError'));
    return;
  }
  if (isQrCode) {
    // 内嵌二维码登录
    modalApi.open();
  } else {
    try {
      const state = await getState();
      if (!state) {
        throw new Error('钉钉登录state为空');
      }
      // 未限定组织时不传 corpid，保留钉钉的组织选择流程。
      window.location.href = `https://login.dingtalk.com/oauth2/auth?redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&client_id=${encodeURIComponent(clientId)}&scope=openid&prompt=consent&state=${encodeURIComponent(state)}${corpId ? `&corpid=${encodeURIComponent(corpId)}` : ''}`;
    } catch {
      alert($t('authentication.dingdingQrLoadError'));
    }
  }
};

onMounted(() => {
  if (props.inline) {
    void handleQrCodeLogin();
  }
});

onBeforeUnmount(() => {
  qrLoginAttempt += 1;
});
</script>

<template>
  <div v-if="inline" class="dingding-inline-login relative size-[300px]">
    <div
      v-if="loginStatus !== 'ready'"
      aria-live="polite"
      class="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background px-6 text-center"
      role="status"
    >
      <template
        v-if="loginStatus === 'loading' || loginStatus === 'authorizing'"
      >
        <span
          class="mb-3 size-6 animate-spin rounded-full border-2 border-primary/20 border-t-primary"
        ></span>
        <span class="text-sm text-muted-foreground">
          {{
            loginStatus === 'authorizing'
              ? $t('authentication.dingdingQrAuthorizing')
              : $t('authentication.dingdingQrLoading')
          }}
        </span>
      </template>
      <template v-else>
        <SvgDingDingIcon class="mb-3 size-9 text-muted-foreground" />
        <span class="text-sm font-medium text-foreground">
          {{
            loginStatus === 'config-error'
              ? $t('authentication.dingdingLoginConfigError')
              : $t('authentication.dingdingQrLoadError')
          }}
        </span>
        <button
          v-if="loginStatus === 'error'"
          class="mt-3 min-h-11 cursor-pointer rounded-lg px-4 text-sm font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          type="button"
          @click="handleQrCodeLogin"
        >
          {{ $t('authentication.dingdingQrRetry') }}
        </button>
      </template>
    </div>
    <!-- SDK 不支持主题色，暗黑模式调低亮度并保留深色二维码，避免反相影响扫码。 -->
    <div
      :id="containerId"
      class="dingding-qrcode-viewport dark:brightness-[0.65]"
    ></div>
  </div>
  <div v-else-if="buttonType === 'primary'" class="w-full">
    <VbenButton class="min-h-12 w-full gap-2" @click="handleLogin">
      <SvgDingDingIcon class="size-5" />
      {{ $t('authentication.dingdingQuickLogin') }}
    </VbenButton>
  </div>
  <div v-else>
    <VbenIconButton
      @click="handleLogin"
      :tooltip="$t('authentication.dingdingLogin')"
      tooltip-side="top"
    >
      <SvgDingDingIcon />
    </VbenIconButton>
    <Modal>
      <div class="relative size-[300px]">
        <div
          v-if="loginStatus === 'authorizing'"
          aria-live="polite"
          class="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background px-6 text-center"
          role="status"
        >
          <span
            class="mb-3 size-6 animate-spin rounded-full border-2 border-primary/20 border-t-primary"
          ></span>
          <span class="text-sm text-muted-foreground">
            {{ $t('authentication.dingdingQrAuthorizing') }}
          </span>
        </div>
        <div :id="containerId" class="dingding-qrcode-viewport"></div>
      </div>
    </Modal>
  </div>
</template>

<style>
.dingding-qrcode-login-modal {
  .relative {
    padding: 0 !important;
  }
}

.dingding-qrcode-viewport {
  /* 跨域 iframe 无法修改内部样式，仅展示中心 200px 二维码和确认层，裁掉顶部重复说明。 */
  position: absolute;
  inset: 50px;
  overflow: hidden;
}

.dingding-qrcode-viewport iframe {
  position: absolute;
  top: 50%;
  left: 50%;
  display: block;
  transform: translate(-50%, -50%);
}
</style>
