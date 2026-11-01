import type { PermissionId, PermissionRow } from '@smart-module/system';

import type { ApplicationType } from '../IamApplication/IamApplicationListView.api';
import type { IamApplicationAccessPolicy } from './IamApplicationPermissionManagementView.config';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/** 应用权限管理使用的后端接口地址。 */
enum Api {
  bindUser = 'iam/application/bindUser',
  listApplicationUser = 'iam/application/listApplicationUser',
  listUnBindUser = 'iam/application/listUnBindUser',
  setBindUserUseYn = 'iam/application/setBindUserUseYn',
  unBindUser = 'iam/application/unBindUser',
  /** IAM Admin 中按资源类型拼接的应用权限管理接口前缀。 */
  application = 'iam/admin/application',
  /** 当前管理员有权管理的应用列表。 */
  listManagedApplications = 'iam/admin/application/list',
  /** System 服务中指定租户下的用户列表。 */
  listTenantUsers = 'sys/user/listByTenant',
}

/** 应用选择仅使用后端脱敏摘要。 */
export interface ManagedApplication {
  /** 接入方式来自服务端，LINK 只管理用户访问。 */
  applicationType: ApplicationType;
  /** 应用主键；后端 Long 类型可能以字符串返回。 */
  applicationId: PermissionId;
  /** 当前应用对应的应用编码，功能树导入导出由 System 服务按此范围处理。 */
  applicationCode: null | string;
  /** 应用显示名称。 */
  applicationName: string;
  /** 访问开放类型，用于设置用户访问策略默认值；不属于 OAuth2 认证方式。 */
  accessPolicy: IamApplicationAccessPolicy | null;
  /** 是否启用。 */
  useYn: boolean;
}

/**
 * 读取当前管理员可管理的应用。
 *
 * 应用选择沿用服务端 URL 权限校验；组件销毁时通过 signal 中止请求。
 * @param signal 页面请求生命周期信号
 */
export function listManagedApplicationsApi(signal: AbortSignal) {
  return requestClient.post<ManagedApplication[]>(
    Api.listManagedApplications,
    {},
    { service: ApiServiceEnum.SMART_SSO_SERVER, signal },
  );
}

/**
 * 创建绑定应用、租户和生命周期的权限管理请求。
 *
 * 闭包固定保存创建时的管理范围，防止切换应用或租户后，未完成的异步请求
 * 读取到新的页面状态。
 * @param applicationId 目标应用主键
 * @param tenantId 角色及订阅使用的目标租户主键
 * @param signal 当前权限面板的请求生命周期信号
 */
export function createApplicationPermissionApi(
  applicationId: PermissionId,
  tenantId: PermissionId | undefined,
  signal: AbortSignal,
) {
  /** 请求体最后写入固定范围，调用方传入的同名字段无法覆盖 applicationId 和 tenantId。 */
  const post = <T = any>(path: string, body: PermissionRow = {}) =>
    requestClient.post<T>(
      `${Api.application}/${path}`,
      { ...body, applicationId, tenantId },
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
 * 获取应用用户列表
 * @param params 应用范围内的查询或操作参数
 * @param signal 面板或弹窗生命周期信号，切换范围后中止旧请求
 * @returns 后端查询或操作结果
 * @throws 请求失败时抛出请求异常
 */
export const listApplicationUserApi = (params: any, signal?: AbortSignal) => {
  // SmartTable 将筛选放入 parameter，后端将访问记录条件作为独立 DTO 字段接收。
  const filters = params.parameter ?? {};
  const accessStrategy =
    params.accessStrategy ??
    filters.accessStrategy ??
    filters['accessStrategy@='];
  const enabled =
    params.applicationUserUseYn ??
    filters.applicationUserUseYn ??
    filters['applicationUserUseYn@='];
  return requestClient.post(
    Api.listApplicationUser,
    {
      ...params,
      // 后端使用系统用户分页，访问关系的审计字段不参与 SQL 排序。
      sortName:
        String(params.sortName ?? 'seq')
          .split(',')
          .map((field) => field.replace(/^user\./, ''))
          .filter((field) =>
            ['fullName', 'seq', 'username', 'useYn'].includes(field),
          )
          .join(',') || 'seq',
      accessStrategy,
      applicationUserUseYn:
        enabled === null || enabled === undefined || enabled === ''
          ? null
          : [1, '1', true, 'true'].includes(enabled),
    },
    {
      service: ApiServiceEnum.SMART_SSO_SERVER,
      signal,
    },
  );
};

/**
 * 获取未绑定用户列表
 * @param params 应用范围内的查询或操作参数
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
 * @param params 应用范围内的查询或操作参数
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
 * @param params 应用范围内的查询或操作参数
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
 * @param params 应用范围内的查询或操作参数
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
