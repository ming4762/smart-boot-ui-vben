import type {
  FunctionGrantAdapter,
  FunctionManagementAdapter,
  FunctionSelection,
  PackageManagementAdapter,
  PermissionId,
  PermissionRow,
  ResourceManagementAdapter,
  RoleManagementAdapter,
  SubscriptionManagementAdapter,
} from '@smart-module/system';

import { createApplicationPermissionApi } from './IamApplicationPermissionManagementView.api';
import {
  functionTypeValues,
  getResourcePermissions,
  resourceFields,
  subscriptionPermissions,
} from './IamApplicationPermissionManagementView.config';

/**
 * IAM 列表无服务端分页，按既有表格搜索条件在当前应用结果内过滤及排序。
 * @param rows 当前应用范围内的完整资源列表
 * @param query 表格传入的筛选和排序条件
 */
function filterRows(rows: PermissionRow[], query: PermissionRow) {
  let result = [...rows];
  for (const [expression, value] of Object.entries(query?.parameter ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    const [field, operator] = expression.split('@');
    if (!field || !rows.some((row) => field in row)) continue;
    const normal = (input: unknown) => {
      if (input === true) return '1';
      if (input === false) return '0';
      if (input === undefined || input === null) return '';
      // 表格筛选通常传入标量；对象显式序列化，避免退化成无意义的 [object Object]。
      if (typeof input === 'string') return input;
      if (
        typeof input === 'bigint' ||
        typeof input === 'number' ||
        typeof input === 'symbol'
      ) {
        return input.toString();
      }
      return JSON.stringify(input) ?? '';
    };
    result = result.filter((row) => {
      const actual = normal(row[field]);
      if (operator === 'in' && Array.isArray(value)) {
        return value.some(
          (item) =>
            normal(item) === actual ||
            functionTypeValues[actual] === normal(item),
        );
      }
      return operator === '='
        ? actual === normal(value)
        : actual.toLowerCase().includes(normal(value).toLowerCase());
    });
  }
  const sortName = query?.sortName ?? 'seq';
  result.sort((a, b) =>
    String(a[sortName] ?? '').localeCompare(
      String(b[sortName] ?? ''),
      undefined,
      { numeric: true },
    ),
  );
  return query?.sortOrder === 'desc' ? result.toReversed() : result;
}

/**
 * 创建不可变应用/租户范围。切换时父组件中止 signal 并重新创建，异步请求不得读取新的 scope。
 * @param applicationId 目标应用
 * @param tenantId 角色和订阅的目标租户；未选择时不会发起这两类请求
 * @param signal 该面板实例的请求生命周期
 * @returns 与当前应用和租户绑定的权限适配器
 * @throws 未选择应用时抛出异常
 */
export function createIamPermissionAdapters(
  applicationId: PermissionId,
  tenantId: PermissionId | undefined,
  signal: AbortSignal,
) {
  if (applicationId === undefined || applicationId === null)
    throw new Error('请先选择应用');
  const scopeKey = `iam-application-${applicationId}-tenant-${tenantId ?? 'none'}`;
  const { listTenantUsers, post } = createApplicationPermissionApi(
    applicationId,
    tenantId,
    signal,
  );

  /** 返回当前租户主键，并阻止依赖租户范围的操作在未选择租户时发出请求。 */
  const requireTenant = () => {
    if (tenantId === undefined || tenantId === null)
      throw new Error('请先选择目标租户');
    return tenantId;
  };

  /**
   * 创建指定资源域的通用增删改查适配器。
   * @param domain IAM Admin 接口中的资源域
   * @param key 该资源用于查询和删除的主键字段
   */
  const createResource = (
    domain: string,
    key: string,
  ): ResourceManagementAdapter => {
    const scopedToTenant =
      domain === 'role' || domain === 'tenant-subscription';

    /** 获取固定应用范围内的完整列表；角色和订阅还必须绑定目标租户。 */
    const listAll = async () => {
      if (scopedToTenant) requireTenant();
      return post<PermissionRow[]>(`${domain}/list`);
    };

    /** 获取单条资源的可编辑数据。 */
    const get = async (row: PermissionRow) => {
      if (scopedToTenant) requireTenant();
      if (domain === 'tenant-subscription') {
        // 订阅接口没有单条查询端点，从同一租户的列表中定位并复制目标记录。
        const rows = await listAll();
        const item = rows.find(
          (candidate) => String(candidate.id) === String(row.id),
        );
        if (!item) throw new Error('订阅不存在，请刷新');
        return { ...item };
      }
      return post<PermissionRow>(`${domain}/getById`, { id: row[key] });
    };

    /** 按资源字段白名单逐条保存，避免透传表格辅助字段和只读字段。 */
    const save = async (rows: PermissionRow[]) => {
      // 编辑器每次保存一条；若工具传入多条，失败即停止，不并发扩大部分成功范围。
      for (const row of rows) {
        const data = Object.fromEntries(
          (resourceFields[domain] ?? [])
            .filter(
              (field) =>
                row[field] !== undefined &&
                (field !== key || Boolean(row[field])),
            )
            .map((field) => [field, row[field]]),
        );
        if (scopedToTenant) data.tenantId = requireTenant();
        for (const field of ['effectTime', 'expireTime']) {
          const value = data[field];
          if (value && typeof value !== 'string')
            data[field] = value.toISOString();
        }
        await post(`${domain}/save`, { data });
      }
    };
    return {
      scopeKey: `${scopeKey}-${domain}`,
      dataPermission: false,
      paged: false,
      permissions: getResourcePermissions(domain),
      list: async (query) => filterRows(await listAll(), query),
      get,
      save,
      remove: (rows) => {
        if (scopedToTenant) requireTenant();
        return post(`${domain}/delete`, { ids: rows.map((row) => row[key]) });
      },
      setUseYn: async (rows, useYn) => {
        const data = await Promise.all(rows.map((row) => get(row)));
        return save(data.map((row) => ({ ...row, useYn })));
      },
    };
  };

  /** 功能菜单资源适配器，同时为角色和套餐的功能授权树提供数据源。 */
  const functions: FunctionManagementAdapter = createResource(
    'function',
    'functionId',
  );

  /** 创建角色或租户套餐的功能授权适配器。 */
  const grant = (domain: string): FunctionGrantAdapter => ({
    permission: `iam:application:${domain}:grant-function`,
    listFunctions: () => functions.list({ sortName: 'seq' }),
    load: (id) => {
      if (domain === 'role') requireTenant();
      return post<FunctionSelection>(`${domain}/function/list`, { id });
    },
    save: (id, selection) => {
      if (domain === 'role') {
        requireTenant();
      }
      return post(`${domain}/function/save`, { id, ...selection });
    },
  });

  /** 角色资源适配器，扩展租户用户查询及角色成员授权能力。 */
  const roles: RoleManagementAdapter = {
    ...createResource('role', 'roleId'),
    grant: grant('role'),
    listUsers: (query) => listTenantUsers(query, requireTenant()),
    listRoleUsers: async (ids) => {
      requireTenant();
      const userIds = await post<PermissionId[]>('role/user/list', {
        id: ids[0],
      });
      return userIds.map((userId) => ({ userId }));
    },
    saveRoleUsers: (id, userIdList) => {
      requireTenant();
      return post('role/user/save', { id, userIdList });
    },
  };

  /** 租户套餐资源适配器，扩展套餐功能授权能力。 */
  const packages: PackageManagementAdapter = {
    ...createResource('tenant-package', 'id'),
    grant: grant('tenant-package'),
  };

  /** 订阅的基础资源操作，供扩展后的订阅适配器复用。 */
  const baseSubscription = createResource('tenant-subscription', 'id');

  /** 租户订阅适配器，提供同一应用下的套餐候选项。 */
  const subscriptions: SubscriptionManagementAdapter = {
    ...baseSubscription,
    permissions: subscriptionPermissions,
    listPackages: () => packages.list({}),
  };
  return { functions, roles, packages, subscriptions };
}
