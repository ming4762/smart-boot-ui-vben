/**
 * 该文件可自行根据业务逻辑进行调整
 */
import type { ErrorMessageMode, RequestClientOptions } from '@vben/request';

import { useAppConfig } from '@vben/hooks';
import { i18n } from '@vben/locales';
import { preferences } from '@vben/preferences';
import {
  authenticateResponseInterceptor,
  defaultResponseInterceptor,
  errorMessageResponseInterceptor,
  RequestClient,
} from '@vben/request';
import { useAccessStore, useSysPropertiesStore } from '@vben/stores';
import { getCurrentTimezone } from '@vben/utils';

import { useAuthStore } from '../store';
import {
  createErrorModal,
  errorMessage,
  isRememberLoginEnabled,
} from '../utils';
import { refreshTokenApi, rememberLoginApi } from './core';

const { apiURL, apiMode } = useAppConfig(import.meta.env, import.meta.env.PROD);

function createRequestClient(baseURL: string, options?: RequestClientOptions) {
  const client = new RequestClient({
    ...options,
    baseURL,
  });

  /**
   * 重新认证逻辑
   */
  async function doReAuthenticate() {
    console.warn('Access token or refresh token is invalid or expired. ');
    const accessStore = useAccessStore();
    const authStore = useAuthStore();
    accessStore.setAccessToken(null);
    if (
      preferences.app.loginExpiredMode === 'modal' &&
      accessStore.isAccessChecked
    ) {
      accessStore.setLoginExpired(true);
    } else {
      await authStore.logout();
    }
  }

  /**
   * 刷新当前认证状态。
   *
   * JWT 模式刷新 access token；SESSION 模式使用 HttpOnly Remember-Me Cookie
   * 重新创建 Session。返回空字符串时，请求拦截器会继续使用 Cookie 重试请求。
   */
  async function doRefreshToken() {
    const accessStore = useAccessStore();
    const sysPropertiesStore = useSysPropertiesStore();
    if (sysPropertiesStore.isSessionAuthMode) {
      if (!isRememberLoginEnabled()) {
        throw new Error('Remember-Me is not enabled');
      }
      await rememberLoginApi();
      return '';
    }
    const newToken = await refreshTokenApi();
    if (newToken === null) {
      throw new Error('Refresh token failed');
    }
    accessStore.setAccessToken(newToken);
    return newToken;
  }

  function formatToken(token: null | string) {
    return token || null;
  }

  /**
   * 是否允许自动恢复认证状态。
   *
   * SESSION 模式仅在用户选择保持登录时尝试 Remember-Me；JWT 模式沿用刷新令牌开关。
   */
  async function isEnableRefreshToken() {
    const sysPropertiesStore = useSysPropertiesStore();
    return (
      (sysPropertiesStore.isSessionAuthMode && isRememberLoginEnabled()) ||
      (preferences.app.enableRefreshToken && sysPropertiesStore.isJwtAuthMode)
    );
  }

  // 请求头处理
  client.addRequestInterceptor({
    fulfilled: async (config) => {
      const accessStore = useAccessStore();
      const sysPropertiesStore = useSysPropertiesStore();

      if (sysPropertiesStore.isJwtAuthMode) {
        config.headers.Authorization = formatToken(accessStore.accessToken);
      } else {
        delete config.headers.Authorization;
        config.withCredentials = true;
      }
      // 优先保留请求显式指定的 Accept-Language（例如切换语言预加载远端词条），
      // 否则使用当前生效的 i18n 语言，避免切换提交前读取到旧的偏好设置。
      config.headers['Accept-Language'] =
        config.headers['Accept-Language'] ||
        i18n.global.locale.value ||
        preferences.app.locale;
      // 设置用户时区
      config.headers['X-User-Timezone'] = getCurrentTimezone();
      return config;
    },
  });

  // response数据解构
  // client.addResponseInterceptor<HttpResponse>({
  //   fulfilled: (response) => {
  //     const { data: responseData, status } = response;
  //
  //     const { code, data } = responseData;
  //     if (status >= 200 && status < 400 && code === 200) {
  //       return data;
  //     }
  //     // eslint-disable-next-line prefer-promise-reject-errors
  //     return Promise.reject({
  //       config: response.config,
  //       isSystemError: true,
  //       response,
  //     });
  //   },
  // });
  // 处理返回的响应数据格式
  client.addResponseInterceptor(
    defaultResponseInterceptor({
      codeField: 'code',
      dataField: 'data',
      successCode: 200,
    }),
  );

  // token过期的处理（基于刷新token）
  client.addResponseInterceptor(
    authenticateResponseInterceptor({
      client,
      doReAuthenticate,
      doRefreshToken,
      enableRefreshToken: isEnableRefreshToken,
      formatToken,
    }),
  );

  // token过期的处理（基于jwt后台过期）
  // client.addResponseInterceptor({
  //   rejected: (error) => {
  //     console.log('=========')
  //     const { response } = error;
  //     // 如果不是 401 错误，直接抛出异常
  //     if (
  //       response?.data?.code !== 401 ||
  //       error.config?.authErrorProcessed === false
  //     ) {
  //       throw error;
  //     }
  //     const authStore = useAuthStore();
  //     if (preferences.app.loginExpiredMode === 'modal') {
  //       authStore.loginExpired(true, false);
  //     } else {
  //       errorMessage(t('ui.fallback.http.unauthorized'));
  //       authStore.logout();
  //     }
  //     return Promise.reject(Object.assign(error, { isProcessed: true }));
  //   },
  // });

  // 通用的错误处理,如果没有进入上面的错误处理逻辑，就会进入这里
  client.addResponseInterceptor(
    errorMessageResponseInterceptor((msg: string, error) => {
      if (error.isProcessed) {
        return;
      }
      // 这里可以根据业务进行定制,你可以拿到 error 内的信息进行定制化处理，根据不同的 code 做不同的提示，而不是直接使用 message.error 提示 msg
      // 当前mock接口返回的错误字段是 error 或者 message
      let responseData: any = {};
      if (error.data) {
        responseData = error.data;
      } else if (error?.response?.data) {
        responseData = error?.response?.data;
      }
      const errorMessageStr =
        responseData?.error ?? responseData?.message ?? msg;
      // 如果没有错误信息，则会根据状态码进行提示
      const errorMessageMode = error?.config?.errorMessageMode as
        | ErrorMessageMode
        | undefined;
      if (errorMessageMode === 'modal') {
        createErrorModal({
          content: errorMessageStr,
          zIndex: 10_000,
        });
        // 保留异常传播，并告知调用方错误已展示，避免重复提示。
        error.isProcessed = true;
      } else if (!errorMessageMode || errorMessageMode === 'message') {
        errorMessage(responseData.code ? responseData : errorMessageStr);
        error.isProcessed = true;
      } else {
        console.error(errorMessageStr);
      }
    }),
  );

  return client;
}

export const requestClient = createRequestClient(apiURL, {
  responseReturn: 'data',
  isStandalone: apiMode === 'standalone',
});

export const baseRequestClient = new RequestClient({
  baseURL: apiURL,
  isStandalone: apiMode === 'standalone',
});

export { ApiServiceEnum } from '@vben/constants';
