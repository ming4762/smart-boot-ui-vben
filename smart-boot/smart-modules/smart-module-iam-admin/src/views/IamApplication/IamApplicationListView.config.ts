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

/** @returns 基础信息及按接入方式展开的 OAuth2 表单，不可变标识在编辑时锁定。 */
export const getFormSchemas = (): VbenFormSchema[] => [
  {
    fieldName: '_applicationSection',
    label: '',
    component: 'Input',
    hideLabel: true,
    slot: 'form-applicationSection',
    formItemClass: 'col-span-2',
  },
  {
    fieldName: 'id',
    label: '',
    component: 'Input',
    dependencies: { triggerFields: ['id'], resolve: () => ({ show: false }) },
  },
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
    formItemClass: 'col-span-2',
    help: 'OAuth2 填写客户端登录发起地址，不是回调地址；LINK 填写目标 HTTP(S) 链接。',
  },
  {
    fieldName: 'seq',
    label: '排序',
    component: 'InputNumber',
    defaultValue: 1,
    rules: 'required',
    controlClass: 'w-full',
  },
  {
    fieldName: 'logoBase64',
    label: '应用图标',
    component: 'Input',
    slot: 'form-logoBase64',
    defaultValue: null,
    formItemClass: 'col-span-2',
  },
  // 区块标题只负责布局，保存白名单不提交此字段；LINK 不渲染协议区块。
  {
    fieldName: '_oauth2Section',
    label: '',
    component: 'Input',
    hideLabel: true,
    slot: 'form-oauth2Section',
    formItemClass: 'col-span-2',
    dependencies: oauth2Dependencies(),
  },
  {
    fieldName: 'clientId',
    label: 'OAuth2 clientId',
    component: 'Input',
    dependencies: {
      triggerFields: ['applicationType', 'id'],
      resolve: ({ values }) => ({
        if: values.applicationType === 'OAUTH2',
        required: values.applicationType === 'OAUTH2',
        disabled: Boolean(values.id),
      }),
    },
    help: '协议标识独立于应用编码，创建后不可修改。',
  },
  {
    fieldName: 'clientSecret',
    label: 'OAuth2 密钥',
    component: 'Input',
    slot: 'form-clientSecret',
    componentProps: {
      readonly: true,
      placeholder: '编辑留空保留原密钥；需要变更时点击生成',
    },
    formItemClass: 'col-span-2',
    dependencies: {
      triggerFields: ['applicationType', 'id'],
      resolve: ({ values }) => ({
        if: values.applicationType === 'OAUTH2',
        required: values.applicationType === 'OAUTH2' && !values.id,
      }),
    },
    help: '详情不返回已保存密钥；生成后保存表单才生效，复制应用必须重新生成。',
  },
  {
    fieldName: 'clientSecretExpire',
    label: '密钥到期时间',
    component: 'DatePicker',
    componentProps: { showTime: true },
    controlClass: 'w-full',
    dependencies: oauth2Dependencies(),
  },
  {
    fieldName: 'clientAuthenticationMethods',
    label: '客户端认证方式',
    component: 'Input',
    slot: 'form-clientAuthenticationMethods',
    defaultValue: ['client_secret_basic', 'client_secret_jwt'],
    formItemClass: 'col-span-2',
    rules: protocolListRules.min(1),
    dependencies: oauth2Dependencies(true),
  },
  {
    fieldName: 'authorizationGrantTypes',
    label: '授权类型',
    component: 'Input',
    slot: 'form-authorizationGrantTypes',
    defaultValue: ['authorization_code', 'refresh_token'],
    formItemClass: 'col-span-2',
    rules: protocolListRules.min(1),
    dependencies: oauth2Dependencies(true),
  },
  {
    fieldName: 'redirectUri',
    label: '授权回调地址',
    component: 'SmartMultiInput',
    defaultValue: [],
    formItemClass: 'col-span-2',
    rules: protocolListRules,
    dependencies: {
      triggerFields: ['applicationType', 'authorizationGrantTypes'],
      resolve: ({ values }) => ({
        if: values.applicationType === 'OAUTH2',
        required:
          values.applicationType === 'OAUTH2' &&
          values.authorizationGrantTypes?.includes('authorization_code'),
        rules: values.authorizationGrantTypes?.includes('authorization_code')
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
    formItemClass: 'col-span-2',
    rules: protocolListRules,
    dependencies: oauth2Dependencies(),
  },
  {
    fieldName: 'serverLogoutAllowed',
    label: '允许登出认证服务端',
    component: 'Switch',
    defaultValue: false,
    dependencies: oauth2Dependencies(),
  },
  {
    fieldName: 'scopes',
    label: '作用域',
    component: 'SmartMultiInput',
    slot: 'form-scopes',
    defaultValue: [...DEFAULT_CLIENT_SCOPES],
    formItemClass: 'col-span-2',
    rules: protocolListRules,
    dependencies: oauth2Dependencies(),
  },
  {
    fieldName: 'clientSettings',
    label: '客户端设置',
    component: 'Textarea',
    formItemClass: 'col-span-2',
    rules: settingsRules,
    dependencies: oauth2Dependencies(),
  },
  {
    fieldName: 'tokenSettings',
    label: '令牌设置',
    component: 'Textarea',
    formItemClass: 'col-span-2',
    rules: settingsRules,
    dependencies: oauth2Dependencies(),
  },
  {
    fieldName: 'remark',
    label: '备注',
    component: 'Textarea',
    formItemClass: 'col-span-2',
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
