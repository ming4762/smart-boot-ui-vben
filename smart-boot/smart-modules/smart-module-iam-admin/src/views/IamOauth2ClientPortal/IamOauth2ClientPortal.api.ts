import { ApiServiceEnum, requestClient } from '@smart/common/api';

/** 当前用户有权访问的门户应用，客户端主键统一使用数值类型。 */
export interface IamOauth2ClientPortalItem {
  /** OAuth2 Client ID，对应客户端管理表单中的 clientId。 */
  clientCode: string;
  clientName: string;
  id: number;
  initiateLoginUri: string;
  logoBase64?: null | string;
  remark?: string;
}

/**
 * 查询当前用户授权的应用入口。
 * @returns 应用入口列表；请求失败时由拦截器提示并抛出异常
 */
export const listPortalClientApi = () => {
  return requestClient.post<IamOauth2ClientPortalItem[]>(
    '/iam/user/portal/listClients',
    {},
    {
      service: ApiServiceEnum.SMART_SSO_SERVER,
    },
  );
};

/**
 * 查询当前登录用户的应用门户收藏。
 * @returns 收藏的客户端数值 ID 列表；请求失败时抛出异常
 */
export const getPortalFavoritesApi = () =>
  requestClient.post<number[]>(
    '/iam/user/portal/listFavorites',
    {},
    { service: ApiServiceEnum.SMART_SSO_SERVER },
  );

/**
 * 将一个应用加入当前用户的 sys_user_preference 收藏。
 * @param clientId 客户端数值 ID
 * @returns 是否保存成功；请求失败时抛出异常并由拦截器提示
 */
export const savePortalFavoriteApi = (clientId: number) =>
  requestClient.post<boolean>(
    '/iam/user/portal/saveFavorite',
    { clientId },
    { service: ApiServiceEnum.SMART_SSO_SERVER },
  );

/**
 * 取消当前用户的一个应用收藏。
 * @param clientId 客户端数值 ID
 * @returns 是否取消成功；请求失败时抛出异常并由拦截器提示
 */
export const cancelPortalFavoriteApi = (clientId: number) =>
  requestClient.post<boolean>(
    '/iam/user/portal/cancelFavorite',
    { clientId },
    { service: ApiServiceEnum.SMART_SSO_SERVER },
  );
