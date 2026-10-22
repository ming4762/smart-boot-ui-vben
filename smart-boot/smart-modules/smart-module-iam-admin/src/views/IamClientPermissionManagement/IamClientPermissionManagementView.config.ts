import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  VbenFormSchema,
} from '@vben/common-ui';

import { getTableUseYnColumnClass } from '@vben/common-ui';
import { $ct as t } from '@vben/locales';

import { getUseYnSelectOptions } from '@smart/common/utils';

/** 客户端访问开放类型，与后端 IamOauth2ClientTypeEnum 一致，统一类型及常量定义。 */
export enum IamClientType {
  PUBLIC = 'PUBLIC',
  PRIVATE = 'PRIVATE',
}

/** 页面标签页及其访问权限配置。 */
export const clientPermissionTabs = [
  {
    key: 'user-access',
    label: '用户访问控制',
    // 沿用既有用户授权权限，兼容只有修改权限的管理员。
    permission: {
      multipleMode: 'or' as const,
      permission: ['iam:clientUser:query', 'iam:clientUser:update'],
    },
  },
  {
    key: 'function',
    label: '功能菜单',
    permission: 'iam:client:function:query',
  },
  { key: 'role', label: '角色', permission: 'iam:client:role:query' },
  {
    key: 'package',
    label: '租户套餐',
    permission: 'iam:client:tenant-package:query',
  },
  {
    key: 'subscription',
    label: '租户订阅',
    permission: 'iam:client:tenant-subscription:query',
  },
];

export type ClientPermissionTab = (typeof clientPermissionTabs)[number];

/** 请求白名单避免向管理端提交表格内部字段、审计字段或客户端归属字段。 */
export const resourceFields: Record<string, string[]> = {
  function: [
    'functionId',
    'parentId',
    'functionName',
    'functionType',
    'i18nCode',
    'icon',
    'seq',
    'url',
    'permission',
    'isMenu',
    'isMicroFrontend',
    'internalOrExternal',
    'dataRule',
    'httpMethod',
    'component',
    'componentName',
    'redirect',
    'cached',
    'meta',
    'useYn',
    'microFrontend',
  ],
  role: [
    'roleId',
    'tenantId',
    'roleName',
    'roleCode',
    'superAdminYn',
    'remark',
    'useYn',
    'roleType',
    'seq',
  ],
  'tenant-package': [
    'id',
    'packageCode',
    'packageName',
    'effectTime',
    'expireTime',
    'remark',
    'seq',
    'useYn',
  ],
  'tenant-subscription': [
    'id',
    'tenantId',
    'packageId',
    'effectTime',
    'expireTime',
    'remark',
    'userNumber',
    'useYn',
  ],
};

/** 功能类型名称与后端枚举值的映射，用于兼容表格筛选条件。 */
export const functionTypeValues: Record<string, string> = {
  CATALOG: '10',
  FUNCTION: '30',
  MENU: '20',
};

/**
 * 生成指定资源的表格操作权限。
 * @param domain IAM Admin 接口中的资源域
 */
export const getResourcePermissions = (domain: string) => ({
  add: `iam:client:${domain}:save`,
  delete: `iam:client:${domain}:delete`,
  save: `iam:client:${domain}:save`,
  setRoleUser: 'iam:client:role:grant-user',
  setUseYn: `iam:client:${domain}:save`,
  update: `iam:client:${domain}:save`,
});

/** 租户订阅面板使用的操作权限配置。 */
export const subscriptionPermissions = {
  subscribeAddUpdate: 'iam:client:tenant-subscription:save',
  subscribeDelete: 'iam:client:tenant-subscription:delete',
  subscribeSetUseYn: 'iam:client:tenant-subscription:save',
};

/** 绑定弹窗固定保存打开时的客户端和面板生命周期，禁止提交到切换后的范围。 */
export interface IamClientBindUserData {
  clientId: number | string;
  clientType?: IamClientType | null;
  signal: AbortSignal;
}

export const getUserTableColumns = (): SmartTableColumn[] => {
  return [
    {
      type: 'checkbox',
      width: 60,
      align: 'center',
      fixed: 'left',
    },
    {
      field: 'user.username',
      title: '用户名',
      width: 120,
      fixed: 'left',
    },
    {
      field: 'user.fullName',
      title: '姓名',
      width: 120,
      fixed: 'left',
    },
    {
      field: 'clientUser.accessStrategy',
      title: '访问策略',
      width: 120,
      fixed: 'left',
      dynamicClass: ({ row }) => {
        const accessStrategy = row.clientUser?.accessStrategy;
        if (!accessStrategy) {
          return '';
        }
        return accessStrategy === 'ALLOW'
          ? 'text-color--success-bold'
          : 'text-color--danger-bold';
      },
    },
    {
      title: '邮箱',
      field: 'user.email',
      minWidth: 160,
    },
    {
      title: '手机号',
      field: 'user.mobile',
      minWidth: 140,
    },
    {
      ...getTableUseYnColumnClass('clientUser.useYn'),
      sortable: true,
    },
    {
      title: '{common.table.seq}',
      field: 'user.seq',
      width: 100,
      sortable: true,
    },
    {
      title: '绑定时间',
      field: 'clientUser.createTime',
      width: 165,
      sortable: true,
      formatter: 'datetime',
    },
    {
      title: '绑定人',
      field: 'clientUser.createBy',
      width: 120,
    },
    {
      title: '{common.table.updateTime}',
      field: 'clientUser.updateTime',
      width: 165,
      sortable: true,
      formatter: 'datetime',
    },
    {
      title: '{common.table.updateUser}',
      field: 'clientUser.updateBy',
      width: 120,
    },
  ];
};

/**
 * 客户端用户查询表单
 */
export const getClientUserSearchFormSchema = (): SmartSearchFormSchema[] => {
  return [
    {
      fieldName: 'username',
      label: '用户名',
      component: 'Input',
      searchSymbol: 'like',
    },
    {
      fieldName: 'fullName',
      label: '姓名',
      component: 'Input',
      searchSymbol: 'like',
    },
    {
      fieldName: 'accessStrategy',
      label: '访问策略',
      component: 'Select',
      componentProps: {
        options: [
          {
            label: 'ALLOW',
            value: 'ALLOW',
          },
          {
            label: 'DENY',
            value: 'DENY',
          },
        ],
        class: 'w-[100px]',
      },
    },
    {
      fieldName: 'clientUserUseYn',
      label: t('common.table.useYn'),
      component: 'Select',
      componentProps: {
        options: getUseYnSelectOptions(),
        class: 'w-[100px]',
      },
      defaultValue: 1,
    },
  ];
};

export const getBindModelFormSchema = (): VbenFormSchema[] => {
  return [
    {
      label: '访问策略',
      fieldName: 'accessStrategy',
      component: 'RadioGroup',
      componentProps: {
        options: ['ALLOW', 'DENY'],
        optionType: 'button',
        buttonStyle: 'solid',
      },
      rules: 'required',
    },
    {
      label: '是否启用',
      fieldName: 'useYn',
      component: 'Switch',
      defaultValue: true,
    },
  ];
};

export const getBindModelUserTableColumns = (): SmartTableColumn[] => {
  return [
    {
      type: 'checkbox',
      width: 60,
      align: 'center',
      fixed: 'left',
    },
    {
      field: 'username',
      title: '用户名',
      width: 120,
      fixed: 'left',
    },
    {
      field: 'fullName',
      title: '姓名',
      width: 120,
      fixed: 'left',
    },
    {
      title: '邮箱',
      field: 'email',
      minWidth: 160,
    },
    {
      title: '手机号',
      field: 'mobile',
      minWidth: 140,
    },
    {
      ...getTableUseYnColumnClass(),
      title: '用户启用状态',
      width: 110,
      sortable: true,
    },
  ];
};
