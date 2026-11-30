/**
 * @zh_CN 登录页面 url 地址
 */
export const LOGIN_PATH = '/auth/login';

export enum ApiServiceEnum {
  NONE = '',
  SMART_AUTH = 'smart-auth',
  /** BPM 用户管理接口，独立网关服务标识。 */
  SMART_BPM = 'smart-bpm',
  // 代码生成器
  SMART_CODE = 'smart-code',
  SMART_FILE = 'smart-file',
  // 消息服务，包括短信等
  SMART_MESSAGE = 'smart-message',
  // Webhook 服务
  SMART_WEBHOOK = 'smart-webhook',
  // 认证服务，包括 OAuth2 等
  SMART_SSO_SERVER = 'smart-sso-server',
  SMART_SYSTEM = 'smart-system',
}
