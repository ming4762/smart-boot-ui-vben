import type { ChangePasswordParams, Recordable, UserInfo } from '@vben/types';

import type { AuthApi } from '../api';

import { nextTick, ref } from 'vue';
import { useRouter } from 'vue-router';

import { ApiServiceEnum, LOGIN_PATH } from '@vben/constants';
import { preferences } from '@vben/preferences';
import {
  resetAllStores,
  resetStoresAfterRouteLeave,
  resetStoresBeforeRouteLeave,
  useAccessStore,
  useSysPropertiesStore,
  useUserStore,
} from '@vben/stores';

import { notification } from 'antdv-next';
import { defineStore } from 'pinia';

import {
  changePasswordApi,
  changeTenantApi,
  dingtalkLoginApi,
  getSystemPropertiesApi,
  getUserPermissionApi,
  loginApi,
  logoutApi,
  requestClient,
} from '../api';
import { $t } from '../locales';
import { setRememberLoginEnabled } from '../utils';
import {
  initializeUserPreferences,
  stopUserPreferenceSync,
} from './user-preference';

export const useAuthStore = defineStore('auth', () => {
  const accessStore = useAccessStore();
  const sysPropertiesStore = useSysPropertiesStore();
  const userStore = useUserStore();
  const router = useRouter();

  const loginLoading = ref(false);
  // 是否显示登录过去期的弹窗
  const showLoginExpired = ref(false);

  /**
   * 解决刷新路由，store持久化丢失问题
   * @param userInfo
   * @param permissions
   */
  const loginSetStore = (userInfo: UserInfo, permissions: string[]) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        userStore.setUserInfo(userInfo);
        accessStore.setAccessCodes(permissions);
        resolve('');
      }, 1);
    });
  };

  const loadUserPermission = async () => {
    const { user, roles, permissions } = await getUserPermissionApi();
    const userPreference = await initializeUserPreferences(user.userId);
    const userInfo = {
      ...user,
      homeFunctionId: userPreference.homeFunctionId,
      homePath: preferences.app.defaultHomePath,
      realName: user.fullName,
      roles,
    };
    await loginSetStore(userInfo, permissions);
    return userInfo;
  };

  const afterLogin = async (
    loginData: AuthApi.LoginResult,
    changeTenant = false,
    onSuccess?: (userInfo: UserInfo) => Promise<void> | void,
  ) => {
    const { token, redirectUrl } = loginData;

    if (redirectUrl) {
      window.location.href = redirectUrl;
      return null;
    }

    if (sysPropertiesStore.isJwtAuthMode) {
      if (!token) {
        return null;
      }
      accessStore.setAccessToken(token);
    } else {
      accessStore.setAccessToken(null);
    }

    const systemProperties = await getSystemPropertiesApi();
    sysPropertiesStore.setProperties({ sysParameter: systemProperties });

    const userInfo = await loadUserPermission();

    if (accessStore.loginExpired) {
      accessStore.setLoginExpired(false);
    } else {
      onSuccess
        ? await onSuccess?.(userInfo)
        : await router.push(
            userInfo.homePath || preferences.app.defaultHomePath,
          );
    }

    if (userInfo?.realName) {
      notification.success({
        title: `${$t('authentication.loginSuccessDesc')}:${userInfo?.realName}`,
        duration: 3,
        description: changeTenant
          ? $t('authentication.changeTenantSuccess')
          : $t('authentication.loginSuccess'),
      });
    }

    return userInfo;
  };

  /**
   * 完成钉钉登录，复用普通登录对 JWT/Session、权限和用户资料的处理。
   *
   * @param code 钉钉授权码
   * @param state 当前浏览器发起授权时使用的 state
   * @returns 当前用户资料；认证失败时抛出
   */
  const completeDingtalkLogin = async (code: string, state: string) => {
    loginLoading.value = true;
    try {
      const loginData = await dingtalkLoginApi(code, state);
      // 回调页不能留在浏览器历史记录中，否则返回时会重复提交一次性授权码。
      const userInfo = await afterLogin(loginData, false, async (userInfo) => {
        await router.replace(
          userInfo.homePath || preferences.app.defaultHomePath,
        );
      });
      if (!userInfo && !loginData.redirectUrl) {
        throw new Error('钉钉登录未返回有效的用户信息');
      }
      return userInfo;
    } finally {
      loginLoading.value = false;
    }
  };

  /**
   * 异步处理登录操作
   * Asynchronously handle the login process
   * @param params 登录表单数据
   * @param onSuccess
   */
  async function authLogin(
    params: Recordable<any>,
    onSuccess?: () => Promise<void> | void,
  ) {
    try {
      loginLoading.value = true;
      const loginData = await loginApi(params as never);
      if (sysPropertiesStore.isSessionAuthMode) {
        setRememberLoginEnabled(params['remember-me'] === true);
      }
      if (loginData.passwordChangeRequired) {
        return {
          passwordChangeRequired: true,
          passwordChangeToken: loginData.passwordChangeToken,
          passwordValidate: loginData.passwordValidate,
          passwordValidateErrorMessage: loginData.passwordValidateErrorMessage,
        };
      }
      return { userInfo: await afterLogin(loginData, false, onSuccess) };
    } finally {
      loginLoading.value = false;
    }
  }

  /**
   * 切换租户
   * @param tenantId 租户ID
   */
  const changeTenant = async (tenantId: number) => {
    const data = await changeTenantApi(tenantId);
    // 重置store
    resetAllStores();
    accessStore.setLoginExpired(false);

    await afterLogin(data, true, async (userInfo) => {
      await router.replace({
        path: userInfo.homePath || preferences.app.defaultHomePath,
        query: {
          timestamp: Date.now(),
        },
      });
    });
  };

  async function logout(redirect: boolean = true) {
    let redirectUrl = null;
    try {
      const result = await logoutApi();
      redirectUrl = result.redirectUrl;
    } catch {
      // 不做任何处理
    }
    stopUserPreferenceSync();
    if (sysPropertiesStore.isSessionAuthMode) {
      setRememberLoginEnabled(false);
    }
    resetStoresBeforeRouteLeave();
    accessStore.setLoginExpired(false);

    // 回登录页带上当前路由地址
    await router.replace({
      path: LOGIN_PATH,
      query: redirect
        ? {
            redirect: encodeURIComponent(router.currentRoute.value.fullPath),
          }
        : {},
    });
    await nextTick();
    resetStoresAfterRouteLeave();

    if (redirectUrl) {
      window.location.replace(redirectUrl);
    }
  }

  /**
   * 登录过期函数
   * @param show 是否显示弹窗
   * @param isConfirm 是否是确认操作
   */
  const loginExpired = (show: boolean, isConfirm: boolean) => {
    showLoginExpired.value = show;
    if (isConfirm) {
      // 弹窗确认事件不消费退出结果，但必须显式标记异步任务由路由流程自行完成。
      void logout();
    }
  };

  // async function fetchUserInfo() {
  //   let userInfo: null | UserInfo = null;
  //   userInfo = await getUserInfoApi();
  //   userStore.setUserInfo(userInfo);
  //   return userInfo;
  // }

  function $reset() {
    loginLoading.value = false;
  }

  /**
   * 申请临时 token
   * @param resource 申请资源
   * @param once 是否只使用一次
   */
  const applyTempToken = async (
    resource: string,
    once = true,
  ): Promise<string> => {
    return requestClient.post(
      'auth/tempToken/apply',
      { resource, once },
      {
        service: ApiServiceEnum.SMART_AUTH,
      },
    );
  };

  /**
   * 修改密码
   * @param data
   */
  const changePassword = (data: ChangePasswordParams) => {
    const userInfo = userStore.userInfo;
    if (!userInfo) {
      throw new Error('用户信息不存在');
    }
    return changePasswordApi({
      oldPassword: data.oldPassword,
      newPassword: data.newPassword,
      newPasswordConfirm: data.newPasswordConfirm,
    });
  };

  /**
   * 获取IAM登录地址
   */
  function getIamLoginUrl(frontendRedirectUri = window.location.href) {
    const sysPropertiesStore = useSysPropertiesStore();
    if (!sysPropertiesStore.isIamClient) {
      return undefined;
    }
    if (!sysPropertiesStore.iamLoginUrl) {
      throw new Error('IAM_LOGIN_URL is required');
    }
    const redirectUrl = encodeURIComponent(frontendRedirectUri);
    return `${requestClient.getApiUrlByService(ApiServiceEnum.SMART_AUTH) + sysPropertiesStore.iamLoginUrl}?frontend_redirect_uri=${redirectUrl}`;
  }

  return {
    $reset,
    authLogin,
    completeDingtalkLogin,
    // fetchUserInfo,
    loginLoading,
    logout,
    applyTempToken,
    loginExpired,
    loadUserPermission,
    showLoginExpired,
    changeTenant,
    changePassword,
    getIamLoginUrl,
  };
});
