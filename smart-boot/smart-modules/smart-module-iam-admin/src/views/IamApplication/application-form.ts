import type {
  ApplicationDetail,
  ApplicationSave,
} from './IamApplicationListView.api';

import { withDefaultClientScopes } from './IamApplicationListView.config';

/**
 * 将安全详情展开为表单字段。协议对象只在 API 边界组装，隐藏字段不会透传到 LINK。
 * @param detail 安全应用详情
 * @returns 独立表单值；不还原或复用已保存的密钥
 */
export function toApplicationForm(detail: ApplicationDetail) {
  const { oauth2, ...application } = detail;
  return {
    ...application,
    ...oauth2,
    clientSecret: null,
    scopes: withDefaultClientScopes(oauth2?.scopes),
  };
}

/**
 * 通过字段白名单生成嵌套保存请求，并校验类型相关的入口限制。
 * @param values 表单当前值（可能含已隐藏的 OAuth2 字段）
 * @returns 只包含可写字段的请求
 * @throws 入口格式非法、新建 OAuth2 未生成密钥时抛出本地错误
 */
export function toApplicationSave(
  values: Record<string, any>,
): ApplicationSave {
  let url: URL;
  try {
    url = new URL(values.entryUrl);
  } catch {
    throw new Error('入口地址必须是完整的 HTTP(S) 地址');
  }
  // LINK 可携带查询和片段，OAuth2 入口受认证发起地址约束；禁止 URL 用户信息。
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !url.hostname ||
    url.username ||
    url.password ||
    (values.applicationType === 'OAUTH2' &&
      (url.search ||
        url.hash ||
        values.entryUrl.includes('?') ||
        values.entryUrl.includes('#')))
  ) {
    throw new Error('入口地址不合法；OAuth2 入口不能包含查询参数或片段');
  }
  const result: ApplicationSave = {
    id: values.id || undefined,
    applicationCode: values.applicationCode,
    applicationName: values.applicationName,
    applicationType: values.applicationType,
    accessPolicy: values.accessPolicy,
    entryUrl: values.entryUrl,
    logoBase64: values.logoBase64 || null,
    seq: values.seq,
    remark: values.remark || null,
  };
  if (values.applicationType === 'OAUTH2') {
    if (!values.id && !values.clientSecret)
      throw new Error('请生成并保存 OAuth2 客户端密钥');
    const expiry = values.clientSecretExpire;
    let clientSecretExpire = null;
    if (expiry) {
      clientSecretExpire =
        typeof expiry === 'string' ? expiry : expiry.toISOString();
    }
    result.oauth2 = {
      clientId: values.clientId,
      // 编辑空值表示保留；绝不将详情的 configured 标记或审计字段作为密钥提交。
      clientSecret: values.clientSecret || null,
      clientSecretExpire,
      clientAuthenticationMethods: values.clientAuthenticationMethods ?? [],
      authorizationGrantTypes: values.authorizationGrantTypes ?? [],
      redirectUri: values.redirectUri ?? [],
      postLogoutRedirectUri: values.postLogoutRedirectUri ?? [],
      serverLogoutAllowed: values.serverLogoutAllowed ?? false,
      scopes: withDefaultClientScopes(values.scopes),
      clientSettings: values.clientSettings || null,
      tokenSettings: values.tokenSettings || null,
    };
  }
  return result;
}

/**
 * 复制基础及协议设置，要求重新填写业务/协议标识并生成密钥。
 * @param detail 原应用的安全详情
 * @returns 新建表单初值，不复用 ID、密钥状态或密钥到期时间
 */
export function copyApplicationForm(detail: ApplicationDetail) {
  return {
    ...toApplicationForm(detail),
    id: undefined,
    applicationCode: '',
    applicationName: '',
    clientId: '',
    clientSecret: null,
    clientSecretConfigured: false,
    clientSecretExpire: null,
  };
}
