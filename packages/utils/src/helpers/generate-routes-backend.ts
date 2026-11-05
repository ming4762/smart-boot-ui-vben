import type { RouteRecordRaw } from 'vue-router';

import type {
  ComponentRecordType,
  GenerateMenuAndRoutesOptions,
  RouteRecordStringComponent,
} from '@vben-core/typings';

import { isFunction, mapTree } from '@vben-core/shared/utils';

/**
 * 判断路由是否在菜单中显示但访问时展示 403（让用户知悉功能并申请权限）
 */
function menuHasVisibleWithForbidden(route: RouteRecordRaw): boolean {
  return !!route.meta?.menuVisibleWithForbidden;
}

/**
 * 动态生成路由 - 后端方式
 * 对 meta.menuVisibleWithForbidden 为 true 的项直接替换为 403 组件，让用户知悉功能并申请权限。
 */
async function generateRoutesByBackend(
  options: GenerateMenuAndRoutesOptions,
): Promise<RouteRecordRaw[]> {
  const {
    fetchMenuListAsync,
    layoutMap = {},
    pageMap = {},
    forbiddenComponent,
  } = options;

  try {
    const menuRoutes = await fetchMenuListAsync?.();
    if (!menuRoutes) {
      return [];
    }

    const normalizePageMap: ComponentRecordType = {};

    for (const [key, value] of Object.entries(pageMap)) {
      normalizePageMap[normalizeViewPath(key)] = value;
    }

    let routes = convertRoutes(menuRoutes, layoutMap, normalizePageMap);

    if (forbiddenComponent) {
      routes = mapTree(routes, (route) => {
        if (menuHasVisibleWithForbidden(route)) {
          route.component = forbiddenComponent;
        }
        return route;
      });
    }

    return routes;
  } catch (error) {
    console.error(error);
    throw error;
  }
}

/**
 * 转换后端路由组件，并在遍历完成后统一报告缺失组件。
 *
 * @param routes 后端返回的路由树
 * @param layoutMap 布局组件映射
 * @param pageMap 已规范化路径的页面组件映射
 * @returns 转换后的路由树
 */
function convertRoutes(
  routes: RouteRecordStringComponent[],
  layoutMap: ComponentRecordType,
  pageMap: ComponentRecordType,
): RouteRecordRaw[] {
  // 保留缺失组件及对应路由，避免逐条输出错误造成提示刷屏。
  const invalidComponents: Array<{
    component: string;
    route: RouteRecordRaw;
  }> = [];
  const convertedRoutes = mapTree(routes, (node) => {
    const route = node as unknown as RouteRecordRaw;
    const { component, name, meta } = node;
    if (!name) {
      console.error('route name is required', route);
    }

    // layout转换
    if (component && layoutMap[component]) {
      route.component = layoutMap[component];
      // 页面组件转换
    } else if (component) {
      const normalizePath = normalizeViewPath(component);
      const pageKey = normalizePath.endsWith('.vue')
        ? normalizePath
        : `${normalizePath}.vue`;
      if (pageMap[pageKey]) {
        route.component = pageMap[pageKey];
      } else {
        invalidComponents.push({ component: pageKey, route });
        route.component = pageMap['/_core/fallback/not-found.vue'];
      }
    }
    // 路由参数处理
    if (meta?.queryToProps) {
      const originalPropsHandler = route.props || {};
      route.props = (route) => {
        const originalProps = isFunction(originalPropsHandler)
          ? originalPropsHandler(route)
          : originalPropsHandler;
        const { _favoriteMenuId: _ignoredFavoriteMenuId, ...businessQuery } =
          route.query;
        return {
          ...originalProps,
          ...businessQuery,
        };
      };
    }

    return route;
  });

  if (invalidComponents.length > 0) {
    console.error('route components are invalid:', invalidComponents);
  }

  return convertedRoutes;
}

function normalizeViewPath(path: string): string {
  // 去除相对路径前缀
  const normalizedPath = path.replace(/^(\.\/|\.\.\/)+/, '');

  // 确保路径以 '/' 开头
  const viewPath = normalizedPath.startsWith('/')
    ? normalizedPath
    : `/${normalizedPath}`;

  // 这里耦合了vben-admin的目录结构
  return viewPath.replace(/^\/views/, '');
}
export { generateRoutesByBackend };
