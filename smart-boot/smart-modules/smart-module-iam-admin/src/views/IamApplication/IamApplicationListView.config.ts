import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  VbenFormSchema,
} from '@vben/common-ui';

import { getTableUseYnColumnClass, z } from '@vben/common-ui';

/** 与应用管理后端操作权限保持一致。 */
export enum Permissions {
  delete = 'iam:application:delete',
  save = 'iam:application:save',
  setUseYn = 'iam:application:setUseYn',
  update = 'iam:application:update',
}
/** 本轮后端支持的 OAuth2 认证方式与授权类型。 */
export const clientAuthenticationMethods = [
  'client_secret_basic',
  'client_secret_post',
  'client_secret_jwt',
];
export const authorizationGrantTypes = [
  'authorization_code',
  'client_credentials',
  'refresh_token',
];
/** 沿用现有表单的 OIDC 默认作用域。 */
export const DEFAULT_CLIENT_SCOPES = ['openid', 'profile'];
/**
 * @param scopes 已配置作用域
 * @returns 补齐默认作用域并去重后的列表。
 */
export function withDefaultClientScopes(scopes?: null | string[]): string[] {
  return [...new Set([...DEFAULT_CLIENT_SCOPES, ...(scopes ?? [])])];
}
/** @returns 安全基础信息列，列表不请求或展示协议配置和密钥。 */
export const getTableColumns = (): SmartTableColumn[] => [
  {
    type: 'checkbox',
    width: 60,
    align: 'center',
    fixed: 'left',
    field: 'checkbox',
  },
  { field: 'applicationCode', title: '应用编码', minWidth: 150 },
  { field: 'applicationName', title: '应用名称', minWidth: 150 },
  { field: 'applicationType', title: '接入方式', width: 110 },
  { field: 'accessPolicy', title: '默认访问策略', width: 130 },
  { field: 'entryUrl', title: '应用入口', minWidth: 240 },
  { field: 'seq', title: '{common.table.seq}', sortable: true, width: 90 },
  { field: 'remark', title: '{common.table.remark}', minWidth: 150 },
  { field: 'useYn', ...getTableUseYnColumnClass(), width: 100 },
  { field: 'createBy', title: '{common.table.createUser}', width: 120 },
  {
    field: 'createTime',
    title: '{common.table.createTime}',
    formatter: 'datetime',
    width: 165,
  },
  { field: 'updateBy', title: '{common.table.updateUser}', width: 120 },
  {
    field: 'updateTime',
    title: '{common.table.updateTime}',
    formatter: 'datetime',
    width: 165,
  },
  {
    title: '{common.table.operation}',
    field: 'operation',
    width: 250,
    fixed: 'right',
    slots: { default: 'table-operation' },
  },
];

/**
 * OAuth2 字段随类型显示并动态决定必填；LINK 隐藏后不参与校验。
 * @param required 是否为 OAuth2 必填字段
 * @returns 表单依赖规则
 */
function oauth2Dependencies(required = false) {
  return {
    triggerFields: ['applicationType'],
    resolve: ({ values }: { values: Record<string, any> }) => ({
      if: values.applicationType === 'OAUTH2',
      required: required && values.applicationType === 'OAUTH2',
    }),
  };
}
/** 协议列表采用逗号分隔存储，单项不能包含逗号、空值或首尾空白。 */
const protocolListRules = z.array(
  z
    .string()
    .min(1)
    .refine(
      (value) => value === value.trim() && !value.includes(','),
      '列表项不能包含逗号或首尾空格',
    ),
);
/** 只允许 JSON 对象；空值表示清除自定义设置，数组和标量不属于安全配置对象。 */
const settingsRules = z
  .string()
  .nullable()
  .optional()
  .refine((value) => {
    if (!value?.trim()) return true;
    try {
      const parsed = JSON.parse(value);
      return (
        parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      );
    } catch {
      return false;
    }
  }, '请输入 JSON 对象');

/**
 * 按单页分区组织客户端字段，沿用现有字段依赖及校验规则。
 * @param applicationType 当前接入方式，门户链接不渲染协议分组
 * @param configuredSettingsCount 已填写的高级设置项数，用于折叠时的摘要
 * @returns 基础信息、认证与授权、回调与作用域及默认折叠的高级设置
 */
export const getFormSchemas = (
  applicationType = 'OAUTH2',
  configuredSettingsCount = 0,
): VbenFormSchema[] => [
  {
    fieldName: 'id',
    label: '',
    component: 'Input',
    dependencies: { triggerFields: ['id'], resolve: () => ({ show: false }) },
  },
  {
    // 同步模式由表单持有，随新增/编辑重置；保存请求通过白名单排除此辅助字段。
    fieldName: '_clientIdCustomized',
    component: 'Input',
    defaultValue: false,
    hide: true,
  },
  {
    type: 'group',
    name: 'application',
    wrapperClass: 'iam-application-fields grid-cols-1 gap-x-7 sm:grid-cols-2',
    title: '基础信息',
    extra: '应用标识、访问策略和门户展示信息',
    collapsible: true,
    defaultCollapsed: false,
    children: [
      {
        fieldName: 'applicationCode',
        label: '应用编码',
        component: 'Input',
        rules: 'required',
        dependencies: {
          triggerFields: ['id'],
          resolve: ({ values }) => ({ disabled: Boolean(values.id) }),
        },
      },
      {
        fieldName: 'applicationName',
        label: '应用名称',
        component: 'Input',
        rules: 'required',
      },
      {
        fieldName: 'applicationType',
        label: '接入方式',
        component: 'RadioGroup',
        defaultValue: 'OAUTH2',
        rules: 'required',
        componentProps: {
          options: [
            { label: 'OAuth2 认证', value: 'OAUTH2' },
            { label: '门户链接', value: 'LINK' },
          ],
        },
        dependencies: {
          triggerFields: ['id'],
          resolve: ({ values }) => ({ disabled: Boolean(values.id) }),
        },
      },
      {
        fieldName: 'accessPolicy',
        label: '默认访问策略',
        component: 'RadioGroup',
        defaultValue: 'PRIVATE',
        rules: 'required',
        help: 'PUBLIC 默认允许访问，PRIVATE 默认拒绝访问；有效用户 ALLOW/DENY 记录覆盖默认策略。',
        componentProps: {
          options: [
            { label: '默认允许', value: 'PUBLIC' },
            { label: '默认拒绝', value: 'PRIVATE' },
          ],
        },
      },
      {
        fieldName: 'entryUrl',
        label: '应用入口',
        component: 'Input',
        rules: 'required',
        formItemClass: 'col-span-full',
        description:
          'OAuth2 填写客户端登录发起地址，与授权回调地址不同；门户链接填写目标 HTTP(S) 地址。',
      },
      {
        fieldName: 'logoBase64',
        label: '应用图标',
        component: 'Input',
        slot: 'logoBase64',
        defaultValue: null,
      },
      {
        fieldName: 'seq',
        label: '排序',
        component: 'InputNumber',
        defaultValue: 1,
        rules: 'required',
        controlClass: 'w-32',
      },
      {
        fieldName: 'remark',
        label: '备注',
        component: 'Textarea',
        formItemClass: 'col-span-full',
        componentProps: { autoSize: { minRows: 2, maxRows: 4 } },
      },
    ],
  },
  {
    type: 'group',
    name: 'oauth2',
    wrapperClass: 'iam-application-fields grid-cols-1 gap-x-7 sm:grid-cols-2',
    title: '认证与授权',
    extra: '配置客户端凭据，以及允许使用的认证方式与授权类型',
    collapsible: true,
    defaultCollapsed: false,
    hide: applicationType !== 'OAUTH2',
    children: [
      {
        fieldName: 'clientId',
        label: '客户端 ID（clientId）',
        component: 'Input',
        slot: 'clientId',
        dependencies: {
          triggerFields: [
            'applicationCode',
            'applicationType',
            'id',
            '_clientIdCustomized',
          ],
          resolve: async ({ values, actions }) => {
            const isOauth2 = values.applicationType === 'OAUTH2';
            const isEdit = Boolean(values.id);
            const applicationCode = values.applicationCode ?? '';
            // 仅新增且未手动改写时跟随编码，详情回填不得覆盖已注册的协议标识。
            if (
              isOauth2 &&
              !isEdit &&
              !values._clientIdCustomized &&
              values.clientId !== applicationCode
            ) {
              await actions.setFieldValue('clientId', applicationCode);
            }
            return {
              if: isOauth2,
              required: isOauth2,
              disabled: isEdit,
              componentProps: {
                // Input 的 change 仅由用户操作触发，自动回填不会被误判为自定义。
                onChange: async () => {
                  if (!isEdit) {
                    await actions.setFieldValue('_clientIdCustomized', true);
                  }
                },
              },
            };
          },
        },
        description: '默认使用应用编码，可自定义；创建后不可修改。',
      },
      {
        fieldName: 'clientSecretExpire',
        label: '密钥到期时间',
        component: 'DatePicker',
        componentProps: { showTime: true, placeholder: '请选择日期和时间' },
        controlClass: 'w-full',
        dependencies: oauth2Dependencies(),
      },
      {
        fieldName: 'clientSecret',
        label: 'OAuth2 密钥',
        component: 'Input',
        slot: 'clientSecret',
        componentProps: {
          readonly: true,
          placeholder: '已保存的密钥不回显',
        },
        formItemClass: 'col-span-full',
        dependencies: {
          triggerFields: ['applicationType', 'id'],
          resolve: ({ values }) => ({
            if: values.applicationType === 'OAUTH2',
            required: values.applicationType === 'OAUTH2' && !values.id,
          }),
        },
        description:
          '编辑留空保留原密钥；生成新密钥后，保存表单才会生效。复制应用需要重新生成。',
      },
      {
        fieldName: 'clientAuthenticationMethods',
        label: '客户端认证方式',
        component: 'Input',
        slot: 'clientAuthenticationMethods',
        defaultValue: ['client_secret_basic', 'client_secret_jwt'],
        formItemClass: 'col-span-full',
        rules: protocolListRules.min(1),
        dependencies: oauth2Dependencies(true),
      },
      {
        fieldName: 'authorizationGrantTypes',
        label: '授权类型',
        component: 'Input',
        slot: 'authorizationGrantTypes',
        defaultValue: ['authorization_code', 'refresh_token'],
        formItemClass: 'col-span-full',
        rules: protocolListRules.min(1),
        description: '启用 authorization_code 时，需填写下方的授权回调地址。',
        dependencies: oauth2Dependencies(true),
      },
    ],
  },
  {
    type: 'group',
    name: 'callbacks',
    wrapperClass: 'iam-application-fields grid-cols-1 gap-x-7 sm:grid-cols-2',
    title: '回调与作用域',
    extra: '设置授权与注销后的跳转地址，以及客户端可申请的权限范围',
    collapsible: true,
    defaultCollapsed: false,
    hide: applicationType !== 'OAUTH2',
    children: [
      {
        fieldName: 'redirectUri',
        label: '授权回调地址',
        component: 'SmartMultiInput',
        defaultValue: [],
        formItemClass: 'col-span-full',
        rules: protocolListRules,
        description: '客户端完成授权后接收授权码的地址。',
        dependencies: {
          triggerFields: ['applicationType', 'authorizationGrantTypes'],
          resolve: ({ values }) => ({
            if: values.applicationType === 'OAUTH2',
            required:
              values.applicationType === 'OAUTH2' &&
              values.authorizationGrantTypes?.includes('authorization_code'),
            rules: values.authorizationGrantTypes?.includes(
              'authorization_code',
            )
              ? protocolListRules.min(1, '授权码模式至少需要一个回调地址')
              : protocolListRules,
          }),
        },
      },
      {
        fieldName: 'postLogoutRedirectUri',
        label: '注销回调地址',
        component: 'SmartMultiInput',
        defaultValue: [],
        formItemClass: 'col-span-full',
        rules: protocolListRules,
        dependencies: oauth2Dependencies(),
      },
      {
        fieldName: 'serverLogoutAllowed',
        label: '允许登出认证服务端',
        component: 'Switch',
        defaultValue: false,
        formItemClass: 'col-span-full',
        description: '客户端注销时，允许同时结束认证服务端会话。',
        dependencies: oauth2Dependencies(),
      },
      {
        fieldName: 'scopes',
        label: '作用域',
        component: 'SmartMultiInput',
        slot: 'scopes',
        defaultValue: [...DEFAULT_CLIENT_SCOPES],
        formItemClass: 'col-span-full',
        rules: protocolListRules,
        dependencies: oauth2Dependencies(),
      },
    ],
  },
  {
    type: 'group',
    name: 'advanced',
    wrapperClass: 'iam-application-fields grid-cols-1 gap-x-7 sm:grid-cols-2',
    title: '高级设置',
    extra:
      configuredSettingsCount > 0
        ? `已配置 ${configuredSettingsCount} 项`
        : '未配置',
    collapsible: true,
    defaultCollapsed: true,
    hide: applicationType !== 'OAUTH2',
    formItemClass: 'iam-application-advanced',
    children: [
      {
        fieldName: 'clientSettings',
        label: '客户端设置',
        component: 'Textarea',
        componentProps: {
          autoSize: { minRows: 5, maxRows: 10 },
          placeholder: '请输入 JSON 对象（选填）',
          class: 'font-mono',
        },
        description: '仅支持 JSON 对象；留空会清除自定义设置。',
        formItemClass: 'col-span-full',
        rules: settingsRules,
        dependencies: oauth2Dependencies(),
      },
      {
        fieldName: 'tokenSettings',
        label: '令牌设置',
        component: 'Textarea',
        componentProps: {
          autoSize: { minRows: 5, maxRows: 10 },
          placeholder: '请输入 JSON 对象（选填）',
          class: 'font-mono',
        },
        description: '仅支持 JSON 对象；留空会清除自定义设置。',
        formItemClass: 'col-span-full',
        rules: settingsRules,
        dependencies: oauth2Dependencies(),
      },
    ],
  },
];
/** @returns 仅使用基础表字段的搜索条件。 */
export const getSearchFormSchemas = (): SmartSearchFormSchema[] => [
  {
    fieldName: 'applicationCode',
    label: '应用编码',
    component: 'Input',
    searchSymbol: 'like',
  },
  {
    fieldName: 'applicationName',
    label: '应用名称',
    component: 'Input',
    searchSymbol: 'like',
  },
  {
    fieldName: 'applicationType',
    label: '接入方式',
    component: 'Select',
    searchSymbol: '=',
    componentProps: {
      options: ['OAUTH2', 'LINK'].map((value) => ({ label: value, value })),
    },
  },
];
