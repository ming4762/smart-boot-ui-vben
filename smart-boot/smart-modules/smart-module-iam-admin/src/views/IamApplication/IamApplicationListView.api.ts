import { ApiServiceEnum, requestClient } from '@smart/common/api';

/** Long 主键可能以字符串返回，始终保留原值，禁止通过 Number 转换。 */
export type ApplicationId = number | string;
/** 接入方式与访问策略是两个独立维度。 */
export type ApplicationType = 'LINK' | 'OAUTH2';
/** 默认访问策略，独立于 OAuth2/LINK 接入方式。 */
export type ApplicationAccessPolicy = 'PRIVATE' | 'PUBLIC';

/** OAuth2 完整保存配置；null 密钥表示编辑时保留原值。 */
export interface ApplicationOauth2Save {
  clientId: string;
  clientSecret: null | string;
  clientSecretExpire: null | string;
  clientAuthenticationMethods: string[];
  authorizationGrantTypes: string[];
  redirectUri: string[];
  postLogoutRedirectUri: string[];
  serverLogoutAllowed: boolean;
  scopes: string[];
  clientSettings: null | string;
  tokenSettings: null | string;
}
/** 保存请求只包含可写字段，LINK 不携带 OAuth2 对象。 */
export interface ApplicationSave {
  id?: ApplicationId;
  applicationCode: string;
  applicationName: string;
  applicationType: ApplicationType;
  accessPolicy: ApplicationAccessPolicy;
  entryUrl: string;
  logoBase64: null | string;
  seq: number;
  remark: null | string;
  oauth2?: ApplicationOauth2Save;
}
/** 详情仅返回密钥配置状态，不返回明文或编码密钥。 */
export interface ApplicationDetail extends Omit<ApplicationSave, 'oauth2'> {
  oauth2?: Omit<ApplicationOauth2Save, 'clientSecret'> & {
    clientSecretConfigured: boolean;
  };
}
/** 明文仅在本次生成时展示；编码密钥提交后才生效。 */
export interface ClientSecretPair {
  clientSecret: string;
  serverSecret: string;
}
/** 初始化状态包含默认套餐已有的订阅租户。 */
export interface ApplicationInitializationStatus {
  initialized: boolean;
  subscribedTenantIds: ApplicationId[];
}
/** 覆盖必须由用户明确确认，应用只能是非保留 OAUTH2。 */
export interface InitializeApplicationParameter {
  applicationId: ApplicationId;
  overwrite: boolean;
  tenantIds: ApplicationId[];
}
/** 新后端统一路径，无旧客户端接口别名。 */
const base = 'iam/application';
/** 生成密钥对，无落库副作用；失败由请求层提示并抛出异常。 */
export const generateClientSecretApi = () =>
  requestClient.post<ClientSecretPair>(`${base}/generateSecret`, undefined, {
    service: ApiServiceEnum.SMART_SSO_SERVER,
  });
/**
 * @param applicationId 目标应用 ID
 * @returns 初始化状态；失败抛出请求异常。
 */
export const getInitializationStatusApi = (applicationId: ApplicationId) =>
  requestClient.post<ApplicationInitializationStatus>(
    `${base}/initializationStatus`,
    applicationId,
    { service: ApiServiceEnum.SMART_SSO_SERVER },
  );
/**
 * @param parameter 已确认的初始化范围
 * @returns 初始化结果；失败抛出请求异常。
 */
export const initializeApplicationApi = (
  parameter: InitializeApplicationParameter,
) =>
  requestClient.post<boolean>(`${base}/initialize`, parameter, {
    service: ApiServiceEnum.SMART_SSO_SERVER,
  });
/**
 * @param params 租户表格查询
 * @returns 租户分页结果；失败抛出请求异常。
 */
export const listTenantApi = (params: any) =>
  requestClient.post('/sys/tenant/manager/list', params, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
/**
 * @param params 应用表格查询
 * @returns 安全列表；失败抛出请求异常。
 */
export const listApi = (params: any) =>
  requestClient.post(`${base}/list`, params, {
    service: ApiServiceEnum.SMART_SSO_SERVER,
  });
/**
 * @param models 完整应用表单
 * @returns 事务保存结果；失败抛出请求异常。
 */
export const batchSaveUpdateApi = (models: ApplicationSave[]) =>
  requestClient.post(`${base}/saveUpdateBatch`, models, {
    service: ApiServiceEnum.SMART_SSO_SERVER,
  });
/**
 * @param rows 待删应用
 * @returns 删除结果；保留应用或请求失败时抛出异常。
 */
export const deleteApi = (rows: { id: ApplicationId }[]) =>
  requestClient.post(
    `${base}/batchDeleteById`,
    rows.map((item) => item.id),
    { service: ApiServiceEnum.SMART_SSO_SERVER },
  );
/**
 * @param id 应用 ID
 * @returns 不含密钥的详情；失败抛出请求异常。
 */
export const getByIdApi = (id: ApplicationId) =>
  requestClient.post<ApplicationDetail>(`${base}/getById`, id, {
    service: ApiServiceEnum.SMART_SSO_SERVER,
  });
/**
 * @param rows 选中应用
 * @param useYn 目标启停状态
 * @returns 操作结果；失败抛出请求异常。
 */
export const setUseYnApi = (rows: { id: ApplicationId }[], useYn: boolean) =>
  requestClient.post(
    `${base}/setUseYn`,
    { idList: rows.map((item) => item.id), useYn },
    { service: ApiServiceEnum.SMART_SSO_SERVER },
  );
