import type { ComputedRef } from 'vue';

import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  VbenFormSchema,
} from '@vben/common-ui';

import type { UserId } from './UserManagementPanel.types';

import { unref } from 'vue';

import {
  getTableBooleanColumnClass,
  getTableUseYnColumnClass,
} from '@vben/common-ui';
import { $t as t } from '@vben/locales';

import { getDeptTreeListApi } from './UserManagementPanel.api';

/** 用户与账户操作权限；新增、修改兼容后端已有的租户管理权限。 */
export const Permission = {
  add: {
    permission: ['sys:user:save', 'sys:tenant:manager:save'],
    multipleMode: 'or' as const,
  },
  delete: 'sys:user:delete',
  update: {
    permission: ['sys:user:update', 'sys:tenant:manager:update'],
    multipleMode: 'or' as const,
  },
  bind: 'sys:tenant:manager:bindUser',
  setRole: 'sys:user:setRole',
  useYn: 'sys:user:setUseYn',
  createAccount: 'sys:account:add',
  unlockUserAccount: 'sys:user:unlockUserAccount',
  unlockPassword: 'sys:user:resetPassword',
};

/**
 * 两个入口使用同一套列，关系审计与全局用户审计分别展示。
 * @returns 用户管理表格列
 */
export const getTableColumns = (): SmartTableColumn[] => {
  return [
    {
      type: 'checkbox',
      width: 60,
      align: 'center',
      fixed: 'left',
    },
    {
      title: '{system.views.user.table.username}',
      field: 'username',
      width: 120,
      fixed: 'left',
    },
    {
      title: 'SN Code',
      field: 'snCode',
      width: 120,
    },
    {
      title: '{system.views.user.table.fullName}',
      field: 'fullName',
      width: 120,
      fixed: 'left',
    },
    {
      title: '{system.views.user.table.accountStatus}',
      field: 'account',
      width: 100,
      slots: {
        default: 'table-accountStatus',
      },
    },
    {
      title: '{system.views.user.table.buildIn}',
      width: 80,
      ...getTableBooleanColumnClass('buildIn'),
      sortable: true,
    },
    {
      title: '{system.views.user.table.email}',
      field: 'email',
      minWidth: 160,
    },
    {
      title: '{system.views.user.table.mobile}',
      field: 'mobile',
      minWidth: 140,
    },
    {
      title: '{system.views.user.table.timezone}',
      field: 'timezone',
      width: 120,
    },
    {
      ...getTableUseYnColumnClass('tenantUseYn'),
      title: '租户启停',
      field: 'tenantUseYn',
    },
    // {
    //   ...tableDeleteYn(t).createColumn(),
    //   sortable: true,
    // },
    {
      title: '{common.table.seq}',
      field: 'seq',
      width: 100,
      sortable: true,
    },
    { title: '绑定时间', field: 'bindTime', width: 165, formatter: 'datetime' },
    { title: '绑定人', field: 'bindBy', width: 120 },
    {
      title: '{common.table.createTime}',
      field: 'createTime',
      width: 165,
      sortable: true,
      formatter: 'datetime',
    },
    {
      title: '{common.table.createUser}',
      field: 'createBy',
      width: 120,
    },
    {
      title: '{common.table.updateTime}',
      field: 'updateTime',
      width: 165,
      sortable: true,
      formatter: 'datetime',
    },
    {
      title: '{common.table.updateUser}',
      field: 'updateBy',
      width: 120,
    },
    {
      title: '{common.table.operation}',
      field: 'operation',
      width: 180,
      fixed: 'right',
      slots: {
        default: 'table-operation',
      },
    },
  ];
};

/**
 * 完整用户表单；目标租户只决定部门来源，不再决定表单字段。
 * @param tenantId 目标租户ID
 * @returns 共用的新增、编辑字段
 */
export const getAddEditFormSchemas = (tenantId: UserId): VbenFormSchema[] => {
  return [
    {
      label: '',
      fieldName: 'userId',
      component: 'Input',
      dependencies: {
        triggerFields: ['id'],
        resolve() {
          return {
            show: false,
          };
        },
      },
    },
    {
      label: t('system.views.user.table.username'),
      fieldName: 'username',
      component: 'Input',
      rules: 'required',
    },
    {
      label: 'SN Code',
      fieldName: 'snCode',
      component: 'Input',
      componentProps: {
        maxlength: 50,
      },
    },
    {
      label: t('system.views.user.table.fullName'),
      fieldName: 'fullName',
      component: 'Input',
      rules: 'required',
    },
    {
      label: t('system.views.user.table.email'),
      fieldName: 'email',
      component: 'Input',
    },
    {
      label: t('system.views.user.table.mobile'),
      fieldName: 'mobile',
      component: 'Input',
    },
    {
      label: t('system.views.user.table.timezone'),
      fieldName: 'timezone',
      component: 'ApiDictSelect',
      componentProps: {
        dictCode: 'SYSTEM_TIMEZONE_OPTIONS',
        class: 'w-full',
      },
    },
    {
      label: t('common.table.seq'),
      fieldName: 'seq',
      component: 'Input',
      rules: 'required',
      defaultValue: 1,
      componentProps: {
        style: {
          width: '100%',
        },
      },
    },
    {
      label: t('system.views.user.form.dept'),
      fieldName: 'deptIdList',
      component: 'ApiTreeSelect',
      controlClass: 'w-full',
      componentProps: {
        showSearch: true,
        multiple: true,
        api: () => getDeptTreeListApi(tenantId),
        allowClear: true,
        childrenField: 'children',
        labelField: 'deptName',
        valueField: 'deptId',
        placeholder: t('system.views.user.validate.selectDept'),
      },
    },
  ];
};

/**
 * 用户搜索默认包含启用和停用的租户用户。
 * @returns 共用搜索表单字段
 */
export const getSearchSchemas = (): SmartSearchFormSchema[] => {
  return [
    {
      label: t('system.views.user.table.username'),
      fieldName: 'username',
      component: 'Input',
      searchSymbol: 'like',
      componentProps: {
        placeholder: t('system.views.user.table.username'),
      },
    },
    {
      label: 'SN Code',
      fieldName: 'snCode',
      component: 'Input',
      searchSymbol: 'like',
      componentProps: {
        maxlength: 50,
        placeholder: 'SN Code',
      },
    },
    {
      label: t('system.views.user.table.fullName'),
      fieldName: 'fullName',
      component: 'Input',
      searchSymbol: 'like',
      componentProps: {
        placeholder: t('system.views.user.table.fullName'),
      },
    },
    {
      label: t('system.views.user.table.email'),
      fieldName: 'email',
      component: 'Input',
      searchSymbol: 'like',
      componentProps: {
        placeholder: t('system.views.user.table.email'),
      },
    },
    {
      label: t('common.title.useYn'),
      fieldName: 'useYn',
      component: 'Select',
      componentProps: {
        allowClear: true,
        style: {
          width: '100px',
        },
        options: [
          {
            label: 'Y',
            value: true,
          },
          {
            label: 'N',
            value: false,
          },
        ],
      },
    },
  ];
};

/**
 * 获取账户表单项
 * @param computedHasEditPermission 当前操作者是否可以修改账户设置
 * @returns 账户设置字段
 */
export const getAccountFormSchemas = (
  computedHasEditPermission: ComputedRef<boolean>,
): VbenFormSchema[] => {
  return [
    {
      label: '',
      fieldName: 'id',
      component: 'Input',
      dependencies: {
        triggerFields: ['id'],
        resolve() {
          return {
            show: false,
          };
        },
      },
    },
    {
      label: t('system.views.user.account.maxConnections'),
      fieldName: 'maxConnections',
      component: 'InputNumber',
      labelWidth: 204,
      formItemClass: 'mr-[10px]',
      componentProps: {
        disabled: !unref(computedHasEditPermission),
        style: {
          width: '100%',
        },
      },
    },
    {
      label: t('system.views.user.account.maxDaysSinceLogin'),
      fieldName: 'maxDaysSinceLogin',
      component: 'InputNumber',
      labelWidth: 246,
      componentProps: {
        disabled: !unref(computedHasEditPermission),
        style: {
          width: '100%',
        },
      },
    },
    {
      label: t('system.views.user.account.passwordLifeDays'),
      fieldName: 'passwordLifeDays',
      component: 'InputNumber',
      formItemClass: 'mr-[10px]',
      labelWidth: 204,
      componentProps: {
        disabled: !unref(computedHasEditPermission),
        style: {
          width: '100%',
        },
      },
    },
    {
      label: t('system.views.user.account.maxConnectionsPolicy'),
      fieldName: 'maxConnectionsPolicy',
      component: 'Select',
      labelWidth: 246,
      componentProps: {
        disabled: !unref(computedHasEditPermission),
        options: [
          {
            label: t('system.views.user.account.loginNotAllow'),
            value: 'LOGIN_NOT_ALLOW',
          },
          {
            label: t('system.views.user.account.firstUserLogout'),
            value: 'FIRST_USER_LOGOUT',
          },
        ],
        style: {
          width: '100%',
        },
      },
    },
    {
      label: t('system.views.user.account.loginFailTimeLimit'),
      fieldName: 'loginFailTimeLimit',
      component: 'InputNumber',
      formItemClass: 'mr-[10px]',
      labelWidth: 204,
      componentProps: {
        disabled: !unref(computedHasEditPermission),
        style: {
          width: '100%',
        },
      },
    },
    {
      label: t('system.views.user.account.passwordErrorUnlockSecond'),
      fieldName: 'passwordErrorUnlockSecond',
      component: 'InputNumber',
      labelWidth: 400,
      componentProps: {
        disabled: !unref(computedHasEditPermission),
        style: {
          width: '100%',
        },
      },
    },
    {
      label: t('system.views.user.account.ipWhiteList'),
      fieldName: 'ipWhiteList',
      component: 'Textarea',
      formItemClass: 'mr-[10px]',
      labelWidth: 204,
      componentProps: {
        disabled: !unref(computedHasEditPermission),
        rows: 4,
      },
    },
  ];
};

/**
 * 绑定候选复用用户字段定义，账户及租户关系字段不适用于未绑定用户。
 * @returns 绑定候选表格列
 */
export const getBindUserColumns = (): SmartTableColumn[] =>
  getTableColumns().filter(
    (column) =>
      column.type === 'checkbox' ||
      ['email', 'fullName', 'mobile', 'snCode', 'username'].includes(
        String(column.field),
      ),
  );
