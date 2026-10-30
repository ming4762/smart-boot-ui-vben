import { ApiServiceEnum, requestClient } from '@smart/common/api';

/** 当前用户有权访问的门户应用，ID 同时兼容长整型的字符串序列化。 */
export interface IamOauth2ClientPortalItem {
  /** OAuth2 Client ID，对应客户端管理表单中的 clientId。 */
  clientCode: string;
  clientName: string;
  id: number | string;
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
    'iam/oauth2/client/portal',
    {},
    {
      service: ApiServiceEnum.SMART_SSO_SERVER,
    },
  );
};

/**
 * 查询当前登录用户的收藏，读取失败时禁止用空列表覆盖已有收藏。
 * @returns 收藏的客户端 ID 字符串列表；请求失败时抛出异常
 */
export const getPortalFavoritesApi = () =>
  requestClient.post<string[]>(
    '/sys/userPreference/getCurrentUserIamPortalFavorites',
    {},
    { service: ApiServiceEnum.SMART_SYSTEM },
  );

/**
 * 保存当前用户的应用收藏至 sys_user_preference。
 * @param clientIds 客户端 ID 字符串列表，避免浏览器丢失长整型精度
 * @returns 是否保存成功；请求失败时抛出异常并由拦截器提示
 */
export const savePortalFavoritesApi = (clientIds: string[]) =>
  requestClient.post<boolean>(
    '/sys/userPreference/saveCurrentUserIamPortalFavorites',
    { clientIds },
    { service: ApiServiceEnum.SMART_SYSTEM },
  );
