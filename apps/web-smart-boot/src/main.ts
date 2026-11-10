import { initPreferences } from '@vben/preferences';
import { unmountGlobalLoading } from '@vben/utils';

import { isMicroApp, setupWujieMicroApp } from '@smart/wujie';

import { overridesPreferences } from './preferences';

/**
 * 应用初始化完成之后再进行页面加载渲染
 */
async function initApplication() {
  // name用于指定项目唯一标识
  // 用于区分不同项目的偏好设置以及存储数据的key前缀以及其他一些需要隔离的数据
  const env = import.meta.env.PROD ? 'prod' : 'dev';
  const appVersion = import.meta.env.VITE_APP_VERSION;
  const namespace = `${import.meta.env.VITE_APP_NAMESPACE}-${appVersion}-${env}`;

  // 启动应用并挂载
  // vue应用主要逻辑及视图
  await (isMicroApp()
    ? setupWujieMicroApp(async () => {
        return doInitApplication(namespace);
      })
    : doInitApplication(namespace));

  // 移除并销毁loading
  unmountGlobalLoading();
}

async function doInitApplication(namespace: string) {
  // app偏好设置初始化
  await initPreferences({
    // 登录后会切换为用户级缓存；匿名命名空间不读取历史共享缓存。
    namespace: `${namespace}-anonymous`,
    overrides: overridesPreferences,
  });
  const { bootstrap } = await import('./bootstrap');
  return bootstrap(namespace);
}

// iframe 已转交回调时不初始化应用，避免在主窗口跳转前挂载登录布局。
if (document.documentElement.dataset.dingtalkCallbackForwarding !== 'true') {
  void initApplication();
}
