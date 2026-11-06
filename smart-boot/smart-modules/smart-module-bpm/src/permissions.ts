import type { BpmEntryArea } from './types/bpm';

/** 后端功能权限码；实例管理权限与操作权限需要同时具备。 */
export const BPM_PERMISSIONS = {
  category: {
    list: 'smart:bpm:category:list',
    get: 'smart:bpm:category:get',
    save: 'smart:bpm:category:save',
    update: 'smart:bpm:category:update',
    delete: 'smart:bpm:category:delete',
  },
  template: {
    list: 'smart:bpm:template:list',
    get: 'smart:bpm:template:get',
    save: 'smart:bpm:template:save',
    update: 'smart:bpm:template:update',
    delete: 'smart:bpm:template:delete',
  },
  model: {
    list: 'smart:bpm:model:list',
    get: 'smart:bpm:model:get',
    save: 'smart:bpm:model:save',
    update: 'smart:bpm:model:update',
    validate: 'smart:bpm:model:validate',
    publish: 'smart:bpm:model:publish',
    listVersions: 'smart:bpm:model:listVersions',
  },
  definition: {
    suspend: 'smart:bpm:definition:suspend',
    activate: 'smart:bpm:definition:activate',
  },
  instance: {
    list: 'smart:bpm:instance:list',
    get: 'smart:bpm:instance:get',
    manage: 'smart:bpm:instance:manage',
    cancel: 'smart:bpm:instance:cancel',
    withdraw: 'smart:bpm:instance:withdraw',
  },
  workbench: {
    list: 'smart:bpm:workbench:list',
    get: 'smart:bpm:workbench:get',
    approve: 'smart:bpm:task:approve',
    reject: 'smart:bpm:task:reject',
  },
} as const;

/** 各页面的最小权限；菜单由后台配置，页面权限使用认证服务返回的权限码。 */
export const BPM_ENTRY_PERMISSIONS: Record<BpmEntryArea, readonly string[]> = {
  category: [BPM_PERMISSIONS.category.list],
  model: [BPM_PERMISSIONS.model.list],
  instance: [BPM_PERMISSIONS.instance.manage, BPM_PERMISSIONS.instance.list],
  workbench: [BPM_PERMISSIONS.workbench.list],
};

/**
 * 判断入口所需的全部功能权限；实例关系仍由后端检查。
 * @param area 入口类型
 * @param codes 当前认证服务返回的权限码
 * @returns 是否允许请求该入口的数据；菜单显示由后台配置决定
 */
export function canAccessBpmEntry(
  area: BpmEntryArea,
  codes: readonly string[],
): boolean {
  return (
    BPM_ENTRY_PERMISSIONS[area]?.every((code) => codes.includes(code)) ?? false
  );
}
