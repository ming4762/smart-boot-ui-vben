import { initPreferences } from '@vben/preferences';
import { unmountGlobalLoading } from '@vben/utils';

import { overridesPreferences } from './preferences';

/**
 * 初始化偏好设置并挂载应用，完成后移除全局 loading。
 * @returns 应用挂载完成后结束的 Promise
 * @throws 偏好设置初始化、模块加载或应用挂载失败时透传异常
 */
async function bootstrap() {
  const env = import.meta.env.PROD ? 'prod' : 'dev';
  const appVersion = import.meta.env.VITE_APP_VERSION;
  const namespace = `${import.meta.env.VITE_APP_NAMESPACE}-${appVersion}-${env}`;

  // 初始化 preferences
  await initPreferences({
    namespace,
    overrides: overridesPreferences,
  });

  // 启动应用
  const { bootstrap: appBootstrap } = await import('./bootstrap');
  await appBootstrap(namespace);

  unmountGlobalLoading();
}

// iframe 已转交回调时不初始化应用，避免在主窗口跳转前挂载登录布局。
if (document.documentElement.dataset.dingtalkCallbackForwarding !== 'true') {
  void bootstrap();
}
