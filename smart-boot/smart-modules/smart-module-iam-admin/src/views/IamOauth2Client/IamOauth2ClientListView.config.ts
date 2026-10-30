import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  VbenFormSchema,
} from '@vben/common-ui';

import {
  getTableBooleanColumnClass,
  getTableUseYnColumnClass,
  z,
} from '@vben/common-ui';
import { $t as t } from '@vben/locales';
import { isJsonString } from '@vben/utils';

export enum Permissions {
  delete = 'iam:oauth2:client:delete',
  save = 'iam:oauth2:client:save',
  setUseYn = 'iam:oauth2:client:setUseYn',
  update = 'iam:oauth2:client:update',
}

/**
 * 客户端认证方式
 */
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

/** 客户端表单固定保留的 OIDC 作用域，新增、编辑和复制时均不可移除。 */
export const DEFAULT_CLIENT_SCOPES = ['openid', 'profile'];

/**
 * 补齐固定作用域并去重，确保历史客户端和表单提交都保留必选值。
 * @param scopes 客户端已有或表单填写的作用域
 * @returns 包含固定默认值的作用域列表
 */
export function withDefaultClientScopes(scopes?: null | string[]): string[] {
  return [...new Set([...DEFAULT_CLIENT_SCOPES, ...(scopes ?? [])])];
}
/**
 * 表格列表
 */
export const getTableColumns = (): SmartTableColumn[] => {
  return [
    {
      type: 'checkbox',
      width: 60,
      align: 'center',
      fixed: 'left',
      field: 'checkbox',
    },
    {
      field: 'clientCode',
      align: 'left',
      title: '{sso.oauth2.client.title.clientId}',
      width: 120,
    },
    {
      field: 'clientName',
      align: 'left',
      title: '{sso.oauth2.client.title.clientName}',
      width: 120,
    },
    {
      field: 'seq',
      align: 'center',
      title: '{common.table.seq}',
      sortable: true,
      width: 100,
    },
    {
      field: 'clientType',
      align: 'center',
      title: '客户端类型',
      width: 100,
    },
    {
      field: 'clientSecret',
      align: 'left',
      title: '{sso.oauth2.client.title.clientSecret}',
      width: 120,
    },
    {
      field: 'clientSecretExpire',
      align: 'center',
      title: '{sso.oauth2.client.title.clientSecretExpire}',
      width: 165,
      formatter: 'datetime',
    },
    {
      field: 'clientAuthenticationMethods',
      align: 'left',
      title: '{sso.oauth2.client.title.clientAuthenticationMethods}',
      width: 120,
    },
    {
      field: 'authorizationGrantTypes',
      align: 'left',
      title: '{sso.oauth2.client.title.authorizationGrantTypes}',
      width: 120,
    },
    {
      field: 'redirectUri',
      align: 'left',
      title: '{sso.oauth2.client.title.redirectUri}',
      width: 120,
    },
    {
      field: 'initiateLoginUri',
      align: 'left',
      title: '登录发起地址',
      width: 180,
    },
    {
      field: 'postLogoutRedirectUri',
      align: 'left',
      title: '{sso.oauth2.client.title.postLogoutRedirectUri}',
      width: 120,
    },
    {
      field: 'serverLogoutAllowed',
      align: 'center',
      title: '允许登出认证服务端',
      ...getTableBooleanColumnClass('serverLogoutAllowed'),
      width: 160,
    },
    {
      field: 'scopes',
      align: 'left',
      title: '{sso.oauth2.client.title.scopes}',
      width: 120,
    },
    {
      field: 'clientSettings',
      align: 'left',
      title: '{sso.oauth2.client.title.clientSettings}',
      width: 120,
    },
    {
      field: 'tokenSettings',
      align: 'left',
      title: '{sso.oauth2.client.title.tokenSettings}',
      width: 120,
    },
    {
      field: 'remark',
      align: 'left',
      title: '{common.table.remark}',
      width: 120,
    },
    {
      field: 'useYn',
      align: 'left',
      ...getTableUseYnColumnClass(),
      width: 120,
    },
    {
      field: 'createBy',
      align: 'left',
      title: '{common.table.createUser}',
      width: 120,
    },
    {
      field: 'createTime',
      align: 'center',
      title: '{common.table.createTime}',
      width: 165,
      formatter: 'datetime',
    },
    {
      field: 'updateBy',
      align: 'left',
      title: '{common.table.updateUser}',
      width: 120,
    },
    {
      field: 'updateTime',
      align: 'center',
      title: '{common.table.updateTime}',
      width: 165,
      formatter: 'datetime',
    },
    {
      title: '{common.table.operation}',
      field: 'operation',
      width: 240,
      fixed: 'right',
      slots: {
        default: 'table-operation',
      },
    },
  ];
};

/**
 * 添加修改表单
 */
export const getFormSchemas = (): VbenFormSchema[] => {
  return [
    {
      fieldName: 'id',
      dependencies: {
        triggerFields: ['id'],
        resolve() {
          return {
            show: false,
          };
        },
      },
      label: '',
      component: 'Input',
      componentProps: {},
    },
    {
      fieldName: 'clientCode',
      label: t('sso.oauth2.client.title.clientId'),
      component: 'Input',
      componentProps: {},
      rules: 'required',
    },
    {
      fieldName: 'clientName',
      label: t('sso.oauth2.client.title.clientName'),
      component: 'Input',
      componentProps: {},
      rules: 'required',
    },
    {
      fieldName: 'seq',
      label: t('common.table.seq'),
      component: 'InputNumber',
      controlClass: 'w-full',
      defaultValue: 1,
      rules: 'required',
    },
    {
      fieldName: 'logoBase64',
      label: '应用图标',
      component: 'Input',
      slot: 'form-logoBase64',
      defaultValue: null,
      formItemClass: 'col-span-2',
    },
    {
      fieldName: 'clientType',
      label: '客户端类型',
      component: 'RadioGroup',
      componentProps: {
        block: true,
        optionType: 'button',
        buttonStyle: 'solid',
        options: [
          {
            label: '公开',
            value: 'PUBLIC',
          },
          {
            label: '私有',
            value: 'PRIVATE',
          },
        ],
      },
      rules: 'required',
    },
    {
      fieldName: 'clientSecret',
      label: t('sso.oauth2.client.title.clientSecret'),
      component: 'Input',
      slot: 'form-clientSecret',
      componentProps: {
        placeholder: '请输入服务端密钥或点击生成密钥',
      },
      formItemClass: 'col-span-2',
      rules: 'required',
    },
    {
      fieldName: 'clientSecretExpire',
      label: t('sso.oauth2.client.title.clientSecretExpire'),
      component: 'DatePicker',
      controlClass: 'w-full',
      componentProps: {
        showTime: true,
      },
    },
    {
      fieldName: 'clientAuthenticationMethods',
      label: t('sso.oauth2.client.title.clientAuthenticationMethods'),
      slot: 'form-clientAuthenticationMethods',
      component: 'Input',
      rules: 'required',
      formItemClass: 'col-span-2',
      defaultValue: ['client_secret_basic', 'client_secret_jwt'],
    },
    {
      fieldName: 'authorizationGrantTypes',
      label: t('sso.oauth2.client.title.authorizationGrantTypes'),
      component: 'Input',
      slot: 'form-authorizationGrantTypes',
      rules: 'required',
      formItemClass: 'col-span-2',
      defaultValue: ['authorization_code', 'refresh_token'],
    },
    {
      fieldName: 'redirectUri',
      label: t('sso.oauth2.client.title.redirectUri'),
      component: 'SmartMultiInput',
      componentProps: {
        placeholder: '支持多个，每个一行',
      },
      rules: 'required',
      formItemClass: 'col-span-2',
    },
    {
      fieldName: 'initiateLoginUri',
      label: '登录发起地址',
      component: 'Input',
      componentProps: {
        placeholder:
          '例如：http://127.0.0.1:7075/api/oauth2/authorization/smart-boot-iam-admin',
      },
      rules: 'required',
      formItemClass: 'col-span-2',
    },
    {
      fieldName: 'postLogoutRedirectUri',
      label: t('sso.oauth2.client.title.postLogoutRedirectUri'),
      component: 'SmartMultiInput',
      componentProps: {
        placeholder: '支持多个，每个一行',
      },
      formItemClass: 'col-span-2',
    },
    {
      fieldName: 'serverLogoutAllowed',
      label: '允许登出认证服务端',
      component: 'Switch',
      defaultValue: false,
    },
    {
      fieldName: 'scopes',
      label: t('sso.oauth2.client.title.scopes'),
      component: 'SmartMultiInput',
      slot: 'form-scopes',
      defaultValue: [...DEFAULT_CLIENT_SCOPES],
      rules: 'required',
      formItemClass: 'col-span-2',
    },
    {
      fieldName: 'clientSettings',
      label: t('sso.oauth2.client.title.clientSettings'),
      component: 'Textarea',
      componentProps: {},
      formItemClass: 'col-span-2',
      rules: z
        .string()
        .nullable()
        .optional()
        .refine(
          (value) => {
            if (!value) {
              return true;
            }
            return isJsonString(value);
          },
          {
            message: 'meta必须为json字符串',
          },
        ),
    },
    {
      fieldName: 'tokenSettings',
      label: t('sso.oauth2.client.title.tokenSettings'),
      component: 'Textarea',
      componentProps: {},
      formItemClass: 'col-span-2',
      rules: z
        .string()
        .nullable()
        .optional()
        .refine(
          (value) => {
            if (!value) {
              return true;
            }
            return isJsonString(value);
          },
          {
            message: 'meta必须为json字符串',
          },
        ),
    },
    {
      fieldName: 'remark',
      label: t('common.table.remark'),
      component: 'Textarea',
      componentProps: {},
      formItemClass: 'col-span-2',
    },
  ];
};

export const getSearchFormSchemas = (): SmartSearchFormSchema[] => {
  return [
    {
      fieldName: 'clientId',
      label: t('sso.oauth2.client.title.clientId'),
      component: 'Input',
      searchSymbol: 'like',
    },
    {
      fieldName: 'clientName',
      label: t('sso.oauth2.client.title.clientName'),
      component: 'Input',
      searchSymbol: 'like',
    },
  ];
};
