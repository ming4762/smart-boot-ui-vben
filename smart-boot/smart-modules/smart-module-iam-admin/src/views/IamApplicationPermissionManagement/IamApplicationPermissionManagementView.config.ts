import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  VbenFormSchema,
} from '@vben/common-ui';

import { getTableUseYnColumnClass } from '@vben/common-ui';
import { $ct as t } from '@vben/locales';

import { getUseYnSelectOptions } from '@smart/common/utils';

/** 应用访问开放类型，与后端 IamApplicationAccessPolicyEnum 一致，统一类型及常量定义。 */
export enum IamApplicationAccessPolicy {
  PUBLIC = 'PUBLIC',
  PRIVATE = 'PRIVATE',
}

/** 页面标签页及其访问权限配置。 */
export const applicationPermissionTabs = [
  {
    key: 'user-access',
    label: '用户访问控制',
    // 沿用既有用户授权权限，兼容只有修改权限的管理员。
    permission: {
      multipleMode: 'or' as const,
      permission: ['iam:applicationUser:query', 'iam:applicationUser:update'],
    },
  },
  {
    key: 'function',
    label: '功能菜单',
    permission: 'iam:application:function:query',
  },
  { key: 'role', label: '角色', permission: 'iam:application:role:query' },
  {
    key: 'package',
    label: '租户套餐',
    permission: 'iam:application:tenant-package:query',
  },
  {
    key: 'subscription',
    label: '租户订阅',
    permission: 'iam:application:tenant-subscription:query',
  },
];

/** 可见页签定义，是否可进入仍需独立检查操作权限。 */
export type ApplicationPermissionTab =
  (typeof applicationPermissionTabs)[number];

/** 请求白名单避免向管理端提交表格内部字段、审计字段或应用归属字段。 */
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
  add: `iam:application:${domain}:save`,
  delete: `iam:application:${domain}:delete`,
  save: `iam:application:${domain}:save`,
  setRoleUser: 'iam:application:role:grant-user',
  setUseYn: `iam:application:${domain}:save`,
  update: `iam:application:${domain}:save`,
});

/** 租户订阅面板使用的操作权限配置。 */
export const subscriptionPermissions = {
  subscribeAddUpdate: 'iam:application:tenant-subscription:save',
  subscribeDelete: 'iam:application:tenant-subscription:delete',
  subscribeSetUseYn: 'iam:application:tenant-subscription:save',
};

/** 绑定弹窗固定保存打开时的应用和面板生命周期，禁止提交到切换后的范围。 */
export interface IamApplicationBindUserData {
  applicationId: number | string;
  accessPolicy?: IamApplicationAccessPolicy | null;
  signal: AbortSignal;
}

/** @returns 用户信息和应用访问记录列，关系审计字段不作为系统用户 SQL 排序字段。 */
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
      field: 'applicationUser.accessStrategy',
      title: '访问策略',
      width: 120,
      fixed: 'left',
      dynamicClass: ({ row }) => {
        const accessStrategy = row.applicationUser?.accessStrategy;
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
      ...getTableUseYnColumnClass('applicationUser.useYn'),
    },
    {
      title: '{common.table.seq}',
      field: 'user.seq',
      width: 100,
      sortable: true,
    },
    {
      title: '绑定时间',
      field: 'applicationUser.createTime',
      width: 165,
      formatter: 'datetime',
    },
    {
      title: '绑定人',
      field: 'applicationUser.createBy',
      width: 120,
    },
    {
      title: '{common.table.updateTime}',
      field: 'applicationUser.updateTime',
      width: 165,
      formatter: 'datetime',
    },
    {
      title: '{common.table.updateUser}',
      field: 'applicationUser.updateBy',
      width: 120,
    },
  ];
};

/**
 * 应用用户查询表单
 */
export const getApplicationUserSearchFormSchema =
  (): SmartSearchFormSchema[] => {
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
        fieldName: 'applicationUserUseYn',
        label: t('common.table.useYn'),
        component: 'Select',
        componentProps: {
          options: getUseYnSelectOptions(),
          class: 'w-[100px]',
        },
        defaultValue: true,
      },
    ];
  };

/** @returns 允许/拒绝和记录启停表单，默认策略由打开弹窗时的应用访问策略决定。 */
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

/** @returns 未绑定系统用户的选择列，不暴露应用协议配置。 */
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
