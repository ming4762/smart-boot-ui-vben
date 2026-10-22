import type { Recordable } from '@vben/types';

import type {
  UserAccount,
  UserId,
  UserManagementRow,
  UserManagementSelection,
} from './UserManagementPanel.types';

import { listToTree } from '@vben/utils';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/**
 * 查询指定租户用户；返回分页或非分页结果，请求失败由请求层抛出。
 * @param parameter 包含目标租户、分页、排序及搜索条件的参数
 * @returns 目标租户用户列表或分页结果
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const listApi = (parameter: Recordable<any>) =>
  requestClient.post('sys/user/listWithAccount', parameter, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });

/**
 * 查询选中用户在目标租户的完整编辑数据，失败由请求层抛出。
 * @param selection 目标租户和用户ID
 * @returns 包含目标租户部门的用户编辑数据
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const getUserByIdWithDeptApi = (
  selection: UserManagementSelection,
): Promise<UserManagementRow> =>
  requestClient.post(
    'sys/user/getUserByTenantIdWithDept',
    {
      id: selection.userId,
      tenantId: selection.tenantId,
    },
    { service: ApiServiceEnum.SMART_SYSTEM },
  );

/**
 * 查询用户与共享账户详情；先由后端验证目标租户绑定，失败时抛出请求错误。
 * @param selection 目标租户和用户ID
 * @returns 共享用户和账户详情
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const getByIdApi = (
  selection: UserManagementSelection,
): Promise<UserManagementRow> =>
  requestClient.post(
    'sys/user/getManagementDetail',
    {
      id: selection.userId,
      tenantId: selection.tenantId,
    },
    { service: ApiServiceEnum.SMART_SYSTEM },
  );

/**
 * 保存共享账户设置及操作范围；校验账户ID、用户ID和租户绑定失败时由后端拒绝。
 * @param data 账户设置、账户ID及租户和用户上下文
 * @returns 保存结果
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const saveAccountSettingApi = (
  data: UserAccount & { tenantId: UserId },
) =>
  requestClient.post('sys/user/saveAccountSetting', data, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });

/**
 * 更新租户关系的启停状态；平台需传入目标租户，失败时抛出请求错误。
 * @param rows 用户记录
 * @param useYn 是否启用
 * @param params 平台指定目标租户的参数，tenantIdList 仅传当前目标租户
 * @returns 租户关系更新结果
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const setUseYnApi = (
  rows: UserManagementRow[],
  useYn: boolean,
  params?: Recordable<any>,
) =>
  requestClient.post(
    'sys/user/setUseYn',
    {
      idList: rows.map((row) => row.userId),
      useYn,
      ...params,
    },
    { service: ApiServiceEnum.SMART_SYSTEM },
  );

/**
 * 查询目标租户部门列表，供部门树和表单复用；越权或查询失败时拒绝请求。
 * @param tenantId 目标租户ID
 * @returns 目标租户部门列表
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const getDeptListApi = (tenantId: UserId): Promise<Recordable<any>[]> =>
  requestClient.post(
    'sys/user/listManagementDepartments',
    { tenantId },
    { service: ApiServiceEnum.SMART_SYSTEM },
  );

/**
 * 将目标租户部门转换为表单树；底层查询失败时抛出请求错误。
 * @param tenantId 目标租户ID
 * @returns 部门树数据
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const getDeptTreeListApi = async (tenantId: UserId) => {
  const rows = await getDeptListApi(tenantId);
  return (
    listToTree(
      rows,
      (row) => row.deptId,
      (row) => row.parentId,
      0,
    ) || []
  );
};

/**
 * 查询目标租户的可选启用角色；权限不足或查询失败时抛出请求错误。
 * @param tenantId 目标租户ID
 * @returns 目标租户启用角色
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const listRolesApi = (tenantId: UserId): Promise<Recordable<any>[]> =>
  requestClient.post(
    'sys/user/listManagementRoles',
    { tenantId },
    { service: ApiServiceEnum.SMART_SYSTEM },
  );

/**
 * 回显用户在目标租户的角色；不能读取其他租户角色，失败时抛出请求错误。
 * @param selection 目标租户和用户ID
 * @returns 用户在目标租户的角色
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const listUserRolesApi = (
  selection: UserManagementSelection,
): Promise<Recordable<any>[]> =>
  requestClient.post(
    'sys/user/listUserRole',
    { id: selection.userId, tenantId: selection.tenantId },
    { service: ApiServiceEnum.SMART_SYSTEM },
  );

/**
 * 替换用户在目标租户的角色关系；角色归属或操作权限无效时拒绝请求。
 * @param data 用户、目标租户及待保存角色ID
 * @returns 角色保存结果
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const setUserRoleApi = (
  data: UserManagementSelection & { roleIdList: UserId[] },
) =>
  requestClient.post('sys/user/setRole', data, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });

/**
 * 重置共享用户密码，返回仅供本次展示的明文；失败时抛出请求错误。
 * @param selection 目标租户和用户ID
 * @returns 仅供本次展示的新密码
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const resetPassword = (
  selection: UserManagementSelection,
): Promise<string> =>
  requestClient.post(
    'sys/user/resetPassword',
    { id: selection.userId, tenantId: selection.tenantId },
    { service: ApiServiceEnum.SMART_SYSTEM },
  );

/**
 * 解锁共享账户；后端验证用户、权限和目标租户，失败时抛出请求错误。
 * @param selection 目标租户和用户ID
 * @returns 解锁结果
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const unlockUserAccountApi = (selection: UserManagementSelection) =>
  requestClient.post(
    'sys/user/unlockUserAccount',
    { id: selection.userId, tenantId: selection.tenantId },
    { service: ApiServiceEnum.SMART_SYSTEM },
  );

/**
 * 平台查询目标租户尚未绑定的用户；普通租户或权限不足时拒绝请求。
 * @param parameter 目标租户和候选用户搜索条件
 * @returns 尚未绑定目标租户的用户列表
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const listNoBindUserApi = (parameter: Recordable<any>) =>
  requestClient.post('/sys/tenant/manager/listNoBindUser', parameter, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });

/**
 * 平台绑定用户，可同时创建缺失账户；失败时整个事务回滚。
 * @param data 目标租户、用户ID及是否创建账户
 * @returns 本次创建的账户初始密码
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const bindTenantUserApi = (data: {
  createAccount: boolean;
  tenantId: UserId;
  userIdList: UserId[];
}): Promise<Record<string, string>> =>
  requestClient.post('/sys/tenant/manager/bindTenantUser', data, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });

/**
 * 解绑并清理目标租户的部门、角色关系；用户和其他租户关系保留，失败时事务回滚。
 * @param data 目标租户及待解绑用户ID
 * @returns 解绑结果
 * @throws 权限、数据校验或请求失败时由请求层抛出错误
 */
export const removeBindUserApi = (data: {
  tenantId: UserId;
  userIdList: UserId[];
}) =>
  requestClient.post('/sys/tenant/manager/removeBindUser', data, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
