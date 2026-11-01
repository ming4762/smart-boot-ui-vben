import type {
  ApplicationId,
  ApplicationType,
} from '../IamApplication/IamApplicationListView.api';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/** 当前用户有权访问的门户应用，应用主键保留后端 Long 的字符串或数值表示。 */
export interface IamApplicationPortalItem {
  /** 业务应用编码，不是 OAuth2 协议 clientId。 */
  applicationCode: string;
  applicationName: string;
  id: ApplicationId;
  applicationType: ApplicationType;
  entryUrl: string;
  logoBase64?: null | string;
  remark?: string;
}

/**
 * 查询当前用户授权的应用入口。
 * @returns 应用入口列表；请求失败时由拦截器提示并抛出异常
 */
export const listPortalApplicationApi = () => {
  return requestClient.post<IamApplicationPortalItem[]>(
    '/iam/user/portal/listApplications',
    {},
    {
      service: ApiServiceEnum.SMART_SSO_SERVER,
    },
  );
};

/**
 * 查询当前登录用户的应用门户收藏。
 * @returns 收藏的应用数值 ID 列表；请求失败时抛出异常
 */
export const getPortalFavoritesApi = () =>
  requestClient.post<ApplicationId[]>(
    '/iam/user/portal/listFavorites',
    {},
    { service: ApiServiceEnum.SMART_SSO_SERVER },
  );

/**
 * 将一个应用加入当前用户的 sys_user_preference 收藏。
 * @param applicationId 应用数值 ID
 * @returns 是否保存成功；请求失败时抛出异常并由拦截器提示
 */
export const savePortalFavoriteApi = (applicationId: ApplicationId) =>
  requestClient.post<boolean>(
    '/iam/user/portal/saveFavorite',
    { applicationId },
    { service: ApiServiceEnum.SMART_SSO_SERVER },
  );

/**
 * 取消当前用户的一个应用收藏。
 * @param applicationId 应用数值 ID
 * @returns 是否取消成功；请求失败时抛出异常并由拦截器提示
 */
export const cancelPortalFavoriteApi = (applicationId: ApplicationId) =>
  requestClient.post<boolean>(
    '/iam/user/portal/cancelFavorite',
    { applicationId },
    { service: ApiServiceEnum.SMART_SSO_SERVER },
  );
