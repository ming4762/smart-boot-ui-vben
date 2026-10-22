import type { PermissionId, PermissionRow } from '@smart-module/system';

import type { IamClientType } from './IamClientPermissionManagementView.config';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/** 客户端权限管理使用的后端接口地址。 */
enum Api {
  bindUser = 'iam/oauth2/client/bindUser',
  listClientUser = 'iam/oauth2/client/listClientUser',
  listUnBindUser = 'iam/oauth2/client/listUnBindUser',
  setBindUserUseYn = 'iam/oauth2/client/setBindUserUseYn',
  unBindUser = 'iam/oauth2/client/unBindUser',
  /** IAM Admin 中按资源类型拼接的客户端权限管理接口前缀。 */
  client = 'iam/admin/client',
  /** 当前管理员有权管理的客户端列表。 */
  listManagedClients = 'iam/admin/client/list',
  /** System 服务中指定租户下的用户列表。 */
  listTenantUsers = 'sys/user/listByTenant',
}

/** 客户端选择仅使用后端脱敏摘要。 */
export interface ManagedClient {
  /** 客户端编码。 */
  clientCode: string;
  /** 客户端主键；后端 Long 类型可能以字符串返回。 */
  clientId: PermissionId;
  /** 当前客户端对应的应用编码，功能树导入导出由 System 服务按此范围处理。 */
  applicationCode: null | string;
  /** 客户端显示名称。 */
  clientName: string;
  /** 访问开放类型，用于设置用户访问策略默认值；不属于 OAuth2 认证方式。 */
  clientType: IamClientType | null;
  /** 是否启用。 */
  useYn: boolean;
}

/**
 * 读取当前管理员可管理的客户端。
 *
 * 服务端同时校验平台身份与独立管理权限；组件销毁时通过 signal 中止请求。
 * @param signal 页面请求生命周期信号
 */
export function listManagedClientsApi(signal: AbortSignal) {
  return requestClient.post<ManagedClient[]>(
    Api.listManagedClients,
    {},
    { service: ApiServiceEnum.SMART_SSO_SERVER, signal },
  );
}

/**
 * 创建绑定客户端、租户和生命周期的权限管理请求。
 *
 * 闭包固定保存创建时的管理范围，防止切换客户端或租户后，未完成的异步请求
 * 读取到新的页面状态。
 * @param clientId 目标客户端主键
 * @param tenantId 角色及订阅使用的目标租户主键
 * @param signal 当前权限面板的请求生命周期信号
 */
export function createClientPermissionApi(
  clientId: PermissionId,
  tenantId: PermissionId | undefined,
  signal: AbortSignal,
) {
  /** 请求体最后写入固定范围，调用方传入的同名字段无法覆盖 clientId 和 tenantId。 */
  const post = <T = any>(path: string, body: PermissionRow = {}) =>
    requestClient.post<T>(
      `${Api.client}/${path}`,
      { ...body, clientId, tenantId },
      { service: ApiServiceEnum.SMART_SSO_SERVER, signal },
    );

  /** 查询指定租户下的用户，供角色成员授权面板使用。 */
  const listTenantUsers = (query: PermissionRow, id: PermissionId) =>
    requestClient.post(
      Api.listTenantUsers,
      { ...query, tenantId: id },
      { service: ApiServiceEnum.SMART_SYSTEM, signal },
    );

  return { listTenantUsers, post };
}

/**
 * 获取客户端用户列表
 * @param params 客户端范围内的查询或操作参数
 * @param signal 面板或弹窗生命周期信号，切换范围后中止旧请求
 * @returns 后端查询或操作结果
 * @throws 请求失败时抛出请求异常
 */
export const listClientUserApi = (params: any, signal?: AbortSignal) => {
  return requestClient.post(Api.listClientUser, params, {
    service: ApiServiceEnum.SMART_SSO_SERVER,
    signal,
  });
};

/**
 * 获取未绑定用户列表
 * @param params 客户端范围内的查询或操作参数
 * @param signal 面板或弹窗生命周期信号，切换范围后中止旧请求
 * @returns 后端查询或操作结果
 * @throws 请求失败时抛出请求异常
 */
export const listUnBindUserApi = (params: any, signal?: AbortSignal) => {
  return requestClient.post(Api.listUnBindUser, params, {
    service: ApiServiceEnum.SMART_SSO_SERVER,
    signal,
  });
};

/**
 * 绑定用户
 * @param params 客户端范围内的查询或操作参数
 * @param signal 面板或弹窗生命周期信号，切换范围后中止旧请求
 * @returns 后端查询或操作结果
 * @throws 请求失败时抛出请求异常
 */
export const bindUserApi = (params: any, signal?: AbortSignal) => {
  return requestClient.post(Api.bindUser, params, {
    service: ApiServiceEnum.SMART_SSO_SERVER,
    signal,
  });
};

/**
 * 解绑用户
 * @param params 客户端范围内的查询或操作参数
 * @param signal 面板或弹窗生命周期信号，切换范围后中止旧请求
 * @returns 后端查询或操作结果
 * @throws 请求失败时抛出请求异常
 */
export const unBindUserApi = (params: any, signal?: AbortSignal) => {
  return requestClient.post(Api.unBindUser, params, {
    service: ApiServiceEnum.SMART_SSO_SERVER,
    signal,
  });
};

/**
 * 设置绑定用户使用状态
 * @param params 客户端范围内的查询或操作参数
 * @param signal 面板或弹窗生命周期信号，切换范围后中止旧请求
 * @returns 后端查询或操作结果
 * @throws 请求失败时抛出请求异常
 */
export const setBindUserUseYnApi = (params: any, signal?: AbortSignal) => {
  return requestClient.post(Api.setBindUserUseYn, params, {
    service: ApiServiceEnum.SMART_SSO_SERVER,
    signal,
  });
};
