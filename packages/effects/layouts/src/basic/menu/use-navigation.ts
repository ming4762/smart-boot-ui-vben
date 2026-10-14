import type {
  RouteLocationNormalized,
  RouteRecordNormalized,
} from 'vue-router';

import { useRouter } from 'vue-router';

import { preferences } from '@vben/preferences';
import { getTabKey, useTabbarStore } from '@vben/stores';
import {
  isEqual,
  isHttpUrl,
  openRouteInNewWindow,
  openWindow,
} from '@vben/utils';

/**
 * 创建菜单导航方法，复用已打开页面的路由状态。
 *
 * @returns 菜单导航及新窗口打开判断方法
 */
function useNavigation() {
  const router = useRouter();
  const tabbarStore = useTabbarStore();
  const routeMetaMap = new Map<string, RouteRecordNormalized>();

  // 初始化路由映射
  const initRouteMetaMap = () => {
    const routes = router.getRoutes();
    routes.forEach((route) => {
      routeMetaMap.set(route.path, route);
    });
  };

  initRouteMetaMap();

  // 监听路由变化
  router.afterEach(() => {
    initRouteMetaMap();
  });

  // 检查是否应该在新窗口打开
  const shouldOpenInNewWindow = (path: string): boolean => {
    if (isHttpUrl(path)) {
      return true;
    }
    const route = routeMetaMap.get(path);
    // 如果有外链或者设置了在新窗口打开，返回 true
    return !!(route?.meta?.link || route?.meta?.openInNewWindow);
  };

  const resolveHref = (path: string): string => {
    return router.resolve(path).href;
  };

  /**
   * 根据菜单目标恢复当前页面或已打开 Tab 的 query 与 hash。
   *
   * @param path 目标菜单路径
   * @param query 合并后的菜单配置参数
   * @returns 保留页面状态且满足菜单业务参数的路由目标
   * @throws 路由解析失败时抛出 Vue Router 的异常
   */
  const resolveNavigationTarget = (
    path: string,
    query: Record<string, any>,
  ) => {
    const target = router.resolve({ path, query });
    // 收藏标识只决定菜单激活位置，不参与业务页面实例的匹配。
    const businessQuery = Object.entries(target.query).filter(
      ([key]) => key !== '_favoriteMenuId',
    );
    /** 仅恢复同路径且满足显式业务参数的页面，避免串用其他租户的上下文。 */
    const matchesTarget = (candidate: RouteLocationNormalized) =>
      candidate.path === target.path &&
      businessQuery.every(([key, value]) =>
        isEqual(candidate.query[key], value),
      );

    let savedRoute: RouteLocationNormalized | undefined;
    if (matchesTarget(router.currentRoute.value)) {
      // 当前路由优先，避免 query 刚变化但 Tab 尚未同步时恢复旧值。
      savedRoute = router.currentRoute.value;
    } else if (preferences.tabbar.enable) {
      const tabs = tabbarStore.getTabs.filter(matchesTarget);
      const tabsByKey = new Map(
        tabs.map((tab) => [tab.key ?? getTabKey(tab), tab]),
      );
      const recentKey = preferences.tabbar.visitHistory
        ? tabbarStore.visitHistory
            .toArray()
            .toReversed()
            .find((key) => tabsByKey.has(key))
        : undefined;
      // 无访问历史时取列表中最后一个匹配 Tab，不修改 Store 中的历史记录。
      savedRoute =
        recentKey === undefined ? tabs.at(-1) : tabsByKey.get(recentKey);
    }

    // 保留显式 undefined 的清除语义，避免恢复被菜单要求移除的参数。
    const nextQuery = { ...savedRoute?.query, ...query };
    return {
      path: target.path,
      query: nextQuery,
      hash: target.hash || savedRoute?.hash,
    };
  };

  /**
   * 按菜单配置导航，内部页面优先恢复匹配的已打开页面状态。
   *
   * @param path 目标菜单路径
   * @param menuQuery 菜单参数，优先于路由 meta.query
   * @returns 导航完成后的 Promise
   * @throws 路由导航失败时透传异常
   */
  const navigation = async (
    path: string,
    menuQuery: Record<string, any> = {},
  ) => {
    try {
      const route = routeMetaMap.get(path);
      const { openInNewWindow = false, query = {}, link } = route?.meta ?? {};

      // 检查是否有外链
      if (link && typeof link === 'string') {
        openWindow(link, { target: '_blank' });
        return;
      }

      if (isHttpUrl(path)) {
        openWindow(path, { target: '_blank' });
      } else if (openInNewWindow) {
        openRouteInNewWindow(resolveHref(path));
      } else {
        const target = resolveNavigationTarget(path, {
          ...query,
          ...menuQuery,
        });
        // 普通菜单必须清除恢复路由中的收藏标识，收藏入口则使用自身标识。
        if (!('_favoriteMenuId' in menuQuery)) {
          delete target.query._favoriteMenuId;
        }
        await router.push(target);
      }
    } catch (error) {
      console.error('Navigation failed:', error);
      throw error;
    }
  };

  const willOpenedByWindow = (path: string) => {
    return shouldOpenInNewWindow(path);
  };

  return { navigation, willOpenedByWindow };
}

export { useNavigation };
