import type { AuthApi } from '@smart/common/api';

import {
  useAccessStore,
  useSysPropertiesStore,
  useUserStore,
} from '@vben/stores';

import { rememberLoginApi } from '@smart/common/api';
import {
  isRememberLoginEnabled,
  setRememberLoginEnabled,
} from '@smart/common/utils';

/**
 * 根据服务端配置的认证模式检查前端登录状态。
 *
 * @returns JWT 模式是否有 access token，或 Session 模式是否已加载用户
 */
function isAuthenticated(): boolean {
  const accessStore = useAccessStore();
  const sysPropertiesStore = useSysPropertiesStore();
  const userStore = useUserStore();

  return sysPropertiesStore.isJwtAuthMode
    ? !!accessStore.accessToken
    : !!userStore.userInfo;
}

/**
 * 判断请求失败是否由未认证导致。
 *
 * @param error 请求失败时抛出的未知错误
 * @returns 是否为 HTTP 状态或业务状态表示的未认证错误
 */
function isUnauthorizedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const unauthorizedError = error as {
    code?: number;
    data?: { code?: number };
    response?: { data?: { code?: number }; status?: number };
  };

  // RequestClient 会将 AxiosError 解包为 response.data，需要兼容顶层业务 code。
  return (
    unauthorizedError.code === 401 ||
    unauthorizedError.response?.status === 401 ||
    unauthorizedError.data?.code === 401 ||
    unauthorizedError.response?.data?.code === 401
  );
}

/**
 * 优先使用现有 Session，仅在未认证且启用保持登录时恢复 Session。
 *
 * @param loadSession 检查或加载当前 Session，未认证时须抛出 401 错误
 * @param onRemembered 恢复成功后的处理，由调用方加载权限或继续授权跳转
 * @returns Session 有效或恢复成功时的回调结果；未登录时返回 undefined
 * @throws 非未认证错误，包括网络异常及回调处理失败
 */
async function restoreSessionAuthentication<T>(
  loadSession: () => Promise<T>,
  onRemembered: (result: AuthApi.LoginResult) => Promise<T> | T,
): Promise<T | undefined> {
  try {
    return await loadSession();
  } catch (error) {
    if (!isUnauthorizedError(error)) {
      throw error;
    }
  }

  if (!isRememberLoginEnabled()) {
    return undefined;
  }

  try {
    // 有效 Session 不应调用恢复入口，该入口只由 Remember-Me 过滤器响应。
    return await onRemembered(await rememberLoginApi());
  } catch (error) {
    if (!isUnauthorizedError(error)) {
      throw error;
    }
    // Cookie 缺失或失效属于正常未登录；网络及服务异常不应清除保持登录选择。
    setRememberLoginEnabled(false);
    return undefined;
  }
}

export { isAuthenticated, isUnauthorizedError, restoreSessionAuthentication };
