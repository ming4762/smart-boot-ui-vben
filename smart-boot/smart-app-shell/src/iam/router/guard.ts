import type { Router } from 'vue-router';

import { LOGIN_PATH } from '@vben/constants';
import { preferences } from '@vben/preferences';
import { useSysPropertiesStore, useUserStore } from '@vben/stores';

import { getUserPermissionApi } from '@smart/common/api';
import { isRememberLoginEnabled } from '@smart/common/utils';

import {
  isAuthenticated,
  restoreSessionAuthentication,
} from '../../shared/auth/authentication';
import {
  setupProgressGuard,
  setupSysPropertiesGuard,
} from '../../shared/router/guards';

/**
 * 注册 IAM 认证页面的访问守卫，恢复登录后继续服务端保存的授权请求。
 *
 * @param router IAM Server 路由实例
 * @param publicRouteNames 无需认证即可访问的路由名称
 */
function setupIamAccessGuard(router: Router, publicRouteNames: string[]) {
  // 每次页面加载最多恢复一次，避免无效 Cookie 或重定向异常导致导航循环。
  let rememberLoginAttempted = false;

  router.beforeEach(async (to) => {
    const userStore = useUserStore();
    const sysPropertiesStore = useSysPropertiesStore();

    if (
      to.path === LOGIN_PATH &&
      sysPropertiesStore.isSessionAuthMode &&
      isRememberLoginEnabled() &&
      !rememberLoginAttempted
    ) {
      rememberLoginAttempted = true;
      try {
        const navigation = await restoreSessionAuthentication(
          async () => {
            await getUserPermissionApi();
            // IAM 只检查已有 Session，权限状态由业务应用加载。
            return true;
          },
          ({ redirectUrl }) => {
            if (!redirectUrl) {
              throw new Error('IAM 登录恢复未返回授权跳转地址');
            }
            // 授权地址由后端从 Session 消费并校验，避免直接信任 URL 中的 from 参数。
            window.location.replace(redirectUrl);
            return false;
          },
        );
        if (navigation !== undefined) {
          return navigation;
        }
      } catch {
        // 保留有效 Cookie，并避免日志输出可能包含认证凭证的请求对象。
        console.error('恢复 IAM 登录状态失败，已跳转系统异常页。');
        return { name: 'InternalError', replace: true };
      }
    }

    const authenticated = isAuthenticated();

    if (publicRouteNames.includes(to.name as string)) {
      if (to.path === LOGIN_PATH && authenticated) {
        return decodeURIComponent(
          (to.query?.redirect as string) ||
            userStore.userInfo?.homePath ||
            preferences.app.defaultHomePath,
        );
      }
      return true;
    }

    if (!authenticated) {
      if (to.meta.ignoreAccess) {
        return true;
      }
      if (to.path !== LOGIN_PATH) {
        return {
          path: LOGIN_PATH,
          query: { redirect: to.fullPath },
          replace: true,
        };
      }
      return true;
    }

    return true;
  });
}

/**
 * 注册 IAM Server 的页面进度、系统参数与认证访问守卫。
 *
 * @param router IAM Server 路由实例
 * @param publicRouteNames 无需认证即可访问的路由名称
 */
function createIamRouterGuard(router: Router, publicRouteNames: string[]) {
  setupProgressGuard(router);
  setupSysPropertiesGuard(router);
  setupIamAccessGuard(router, publicRouteNames);
}

export { createIamRouterGuard };
