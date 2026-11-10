import type { Router } from 'vue-router';

import { preferences } from '@vben/preferences';
import { useSysPropertiesStore } from '@vben/stores';
import { startProgress, stopProgress } from '@vben/utils';

import {
  getAuthPropertiesApi,
  getSystemPropertiesApi,
} from '@smart/common/api';

/**
 * 注册页面加载状态与进度条守卫。
 *
 * @param router 路由实例
 */
function setupProgressGuard(router: Router) {
  const loadedPaths = new Set<string>();

  router.beforeEach((to) => {
    to.meta.loaded = loadedPaths.has(to.path);
    if (!to.meta.loaded && preferences.transition.progress) {
      void startProgress();
    }
    return true;
  });

  router.afterEach((to) => {
    loadedPaths.add(to.path);
    if (preferences.transition.progress) {
      void stopProgress();
    }
  });
}

/**
 * 注册应用所需的系统参数守卫。
 *
 * 必须在认证判断守卫之前注册，避免 Store 的默认 JWT 模式影响认证流程。
 *
 * @param router 路由实例
 */
function setupSysPropertiesGuard(router: Router) {
  router.beforeEach(async () => {
    const sysPropertiesStore = useSysPropertiesStore();

    if (sysPropertiesStore.captcha && sysPropertiesStore.sysParameter) {
      return true;
    }

    const [authProperties, systemProperties] = await Promise.all([
      getAuthPropertiesApi(),
      getSystemPropertiesApi(),
    ]);

    sysPropertiesStore.setProperties({
      ...authProperties,
      sysParameter: systemProperties,
    });

    return true;
  });
}

export { setupProgressGuard, setupSysPropertiesGuard };
