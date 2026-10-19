<script setup lang="ts">
import type {
  ExtendSmartTableApi,
  SmartTableActionItem,
} from '@vben/common-ui';

import type { UserManagementAdapter } from './UserManagementPanel.types';

import { ref, unref, useTemplateRef } from 'vue';

import { useAccess } from '@vben/access';
import {
  ResizableLayout,
  SmartVxeTableAction,
  useVbenModal,
} from '@vben/common-ui';
import { $t as t } from '@vben/locales';
import { useUserStore } from '@vben/stores';

import {
  createConfirm,
  errorMessage,
  successMessage,
  warnMessage,
} from '@smart/common/utils';
import { SysDeptTree } from '@smart/components';
import { useClipboard } from '@vueuse/core';
import { Tooltip } from 'antdv-next';

import UserAccountUpdate from './components/UserAccountUpdateModal.vue';
import UserSetRole from './components/UserSetRoleModal.vue';
import UserUseYn from './components/UserUseYnModal.vue';
import {
  getUserByIdWithDeptApi,
  listApi,
  resetPassword,
  setUseYnApi,
  unlockUserAccountApi,
} from './UserListView.api';
import {
  getAddEditFormSchemas,
  getSearchSchemas,
  getTableColumns,
  Permission,
  SYS_USER_TYPE,
} from './UserListView.config';
import UserManagementPanel from './UserManagementPanel.vue';

const { hasAccessByAuth } = useAccess();
const { getIsPlatformTenant } = useUserStore();
const { copy } = useClipboard({ legacy: true });
const panelRef =
  useTemplateRef<InstanceType<typeof UserManagementPanel>>('panel');

const [UserSetRoleModal, useSetRoleModalApi] = useVbenModal({
  connectedComponent: UserSetRole,
});

const [UserUseYnModal, userUseYnModalApi] = useVbenModal({
  connectedComponent: UserUseYn,
});

const [UserAccountUpdateModal, userAccountModalApi] = useVbenModal({
  connectedComponent: UserAccountUpdate,
});

/** 部门树选中项，用于用户列表过滤及新增用户时的默认部门。 */
const currentDeptId = ref<null | number | undefined>(null);

const hasPermissionUpdateSystemUser = hasAccessByAuth('sys:systemUser:update');
/** 系统用户的编辑和账户查看必须额外具备系统用户修改权限。 */
const hasSystemUserUpdate = (type: string) => {
  return hasPermissionUpdateSystemUser || type !== SYS_USER_TYPE;
};

/** 校验当前租户创建账户的权限及启停状态，保留该场景的确认提示。 */
const prepareCreateAccounts: UserManagementAdapter['prepareCreateAccounts'] = (
  userList,
) => {
  if (!validateOperateUser(userList)) {
    return false;
  }
  // 停用状态由当前租户列表提供，不能对租户绑定列表套用此规则。
  if (userList.some((item) => item.useYn === false)) {
    warnMessage(t('system.views.user.message.noUseUserNotCreateAccount'));
    return false;
  }
  return {
    userIdList: userList.map((item) => item.userId),
    confirmTitle: t('system.views.user.validate.createAccountConfirm'),
    successText: t('common.message.operationSucceeded'),
  };
};

/**
 * 用户操作验证
 * @param userList
 */
const validateOperateUser = (userList: Array<any>) => {
  if (userList.length === 0) {
    warnMessage({
      message: t('system.views.user.validate.selectUser'),
    });
    return false;
  }
  if (!hasPermissionUpdateSystemUser) {
    // 如果没有修改系统用户的权限，判断用户中是否有系统用户
    const hasSysUser = userList.some(
      ({ userType }: any) => userType === SYS_USER_TYPE,
    );
    if (hasSysUser) {
      errorMessage(t('system.views.user.validate.noSysUserUpdatePermission'));
      return false;
    }
  }
  return true;
};

/** 批量启停前要求选中用户，平台租户随后选择操作范围。 */
const validateSelectRows = (tableApi: ExtendSmartTableApi) => {
  const rows = tableApi.getGrid().getCheckboxRecords();
  if (rows.length === 0) {
    warnMessage(t('common.notice.select'));
    return false;
  }
  return rows;
};

/** 当前租户提供部门筛选、账户状态及角色操作；用户写入由公共面板负责。 */
const adapter: UserManagementAdapter = {
  prepareCreateAccounts,
  createTableOptions({ getTableApi, createAccounts }) {
    return {
      id: 'smart-sys-user-list-view',
      columns: getTableColumns(),
      align: 'left',
      rowConfig: {
        isHover: true,
      },
      sortConfig: {
        remote: true,
        defaultSort: {
          field: 'seq',
          order: 'asc',
        },
      },
      searchFormConfig: {
        compact: true,
        layout: 'inline',
        actionWrapperClass: 'gap-1',
        schema: getSearchSchemas(),
        commonConfig: {
          labelWidth: 70,
          formItemClass: 'pb-2',
        },
        searchWithSymbol: true,
      },
      addEditConfig: {
        formConfig: {
          schema: getAddEditFormSchemas(),
        },
      },
      proxyConfig: {
        ajax: {
          query: ({ ajaxParameter }) => {
            const parameter = {
              ...ajaxParameter,
            };
            const deptId = unref(currentDeptId);
            if (deptId) {
              parameter.deptIdList = [deptId];
            }
            return listApi(parameter);
          },
          getById: getUserByIdWithDeptApi,
          useYn: setUseYnApi,
        },
      },
      toolbarConfig: {
        refresh: true,
        resizable: true,
        custom: true,
        sizeSetting: true,
        zoom: true,
        buttons: [
          {
            code: 'ModalAdd',
            auth: Permission.add,
            props: {
              onClick: () => {
                getTableApi().showAddModal(
                  {},
                  { deptId: unref(currentDeptId) },
                );
              },
            },
          },
          {
            name: t('system.views.user.button.createAccount'),
            customRender: 'ant',
            auth: Permission.createAccount,
            props: {
              onClick: () => createAccounts(),
              type: 'primary',
            },
          },
          {
            code: 'delete',
            auth: Permission.delete,
            props: {
              onClick: () => {
                const userList = getTableApi()
                  .getGrid()
                  .getCheckboxRecords(false);
                // 验证用户
                const result = validateOperateUser(userList);
                if (!result) {
                  return false;
                }
                // 验证是否包含系统用户
                const sysUserValidate = userList.some(
                  (item: any) => item.userType === SYS_USER_TYPE,
                );
                if (sysUserValidate) {
                  errorMessage(t('system.views.user.validate.sysUserNoDelete'));
                  return false;
                }
                // 执行删除操作
                getTableApi().deleteByCheckbox();
              },
            },
          },
          {
            code: 'useYnTrue',
            auth: Permission.useYn,
            props: {
              onClick() {
                if (unref(getIsPlatformTenant)) {
                  const rows = validateSelectRows(getTableApi());
                  if (!rows) {
                    return false;
                  }
                  userUseYnModalApi.setData({ rows, useYn: true });
                  userUseYnModalApi.open();
                } else {
                  getTableApi().setUseYnByCheckbox(true);
                }
              },
            },
          },
          {
            code: 'useYnFalse',
            auth: Permission.useYn,
            props: {
              onClick() {
                if (unref(getIsPlatformTenant)) {
                  const rows = validateSelectRows(getTableApi());
                  if (!rows) {
                    return false;
                  }
                  userUseYnModalApi.setData({ rows, useYn: false });
                  userUseYnModalApi.open();
                } else {
                  getTableApi().setUseYnByCheckbox(true);
                }
              },
            },
          },
          {
            name: t('system.views.user.button.resetPassword'),
            auth: Permission.unlockPassword,
            customRender: 'ant',
            props: {
              type: 'primary',
              preIcon: 'ant-design:unlock-outlined',
              onClick: () => {
                const selectRows = getTableApi()
                  .getGrid()
                  .getCheckboxRecords(false);
                if (selectRows.length !== 1) {
                  warnMessage('请选择一条数据');
                  return;
                }
                createConfirm({
                  iconType: 'warning',
                  title: t('system.views.user.button.resetPassword'),
                  content: t('system.views.user.validate.resetPassword'),
                  onOk: async () => {
                    const newPassword = await resetPassword(
                      selectRows[0].userId,
                    );
                    createConfirm({
                      iconType: 'warning',
                      okText: t('system.views.user.button.copyPassword'),
                      onOk: () => {
                        copy(newPassword);
                        successMessage(t('common.message.copySuccess'));
                      },
                      title: t('system.views.user.message.resetSavePassword'),
                      content: newPassword,
                    });
                  },
                });
              },
            },
          },
          {
            name: t('system.views.user.button.setRole'),
            auth: Permission.setRole,
            customRender: 'ant',
            props: {
              type: 'primary',
              preIcon: 'ant-design:team-outlined',
              onClick: () => {
                const selectRows = getTableApi()
                  .getGrid()
                  .getCheckboxRecords(false);
                if (selectRows.length !== 1) {
                  warnMessage('请选择一条数据');
                  return;
                }
                useSetRoleModalApi.setData({
                  userId: selectRows[0].userId,
                });
                useSetRoleModalApi.open();
              },
            },
          },
        ],
      },
    };
  },
};

/** 切换部门后刷新公共面板，查询参数由当前页面的部门状态提供。 */
const handleDeptSelected = (selectedKeys: Array<number>) => {
  currentDeptId.value = selectedKeys.length > 0 ? selectedKeys[0] : null;
  // 重新加载数据
  panelRef.value?.query();
};

/** 解锁当前租户用户的账户，并刷新调用方表格。 */
const handleUnlockUserAccount = (id: number, tableApi: ExtendSmartTableApi) => {
  createConfirm({
    iconType: 'warning',
    content: t('system.views.user.message.confirmUnlockUserAccount'),
    onOk: async () => {
      await unlockUserAccountApi(id);
      successMessage(t('system.views.user.message.unlockUserAccountSuccess'));
      await tableApi.query();
    },
  });
};

/**
 * table行按钮
 */
const getTableActions = (
  row: any,
  tableApi: ExtendSmartTableApi,
): SmartTableActionItem[] => {
  return [
    {
      code: 'edit',
      onClick: () => tableApi.editByRowModal(row),
      disabled:
        !hasAccessByAuth(Permission.update) ||
        !hasSystemUserUpdate(row.userType),
    },
    {
      label: t('system.views.user.button.showAccount'),
      disabled:
        !hasAccessByAuth('sys:account:query') ||
        !hasSystemUserUpdate(row.userType),
      onClick: () => {
        userAccountModalApi.setData(row);
        userAccountModalApi.open();
      },
    },
    {
      label: t('system.views.user.button.unlockUserAccount'),
      auth: Permission.unlockUserAccount,
      disabled:
        !hasAccessByAuth(Permission.unlockUserAccount) ||
        !row.userAccount ||
        (row.userAccount && row.userAccount.accountStatus === 'NORMAL'),
      onClick: () => handleUnlockUserAccount(row.userId, tableApi),
    },
  ];
};

/** 后端账户锁定状态与提示文案的对应关系。 */
const accountLockedMessage: { [index: string]: string } = {
  LOGIN_FAIL_LOCKED: '多次登录失败锁定',
  LONG_TIME_LOCKED: '超出指定时间未登录锁定',
  LONG_TIME_PASSWORD_MODIFY_LOCKED: '超出指定时间未修改密码锁定',
};
/** 将账户锁定原因转换为悬浮提示。 */
const getLockedMessage = (status: null | string | undefined) => {
  if (!status || status === 'NORMAL') {
    return '正常';
  }
  return accountLockedMessage[status];
};

/**
 * 账户状态
 */
const accountStatusMap = {
  empty: {
    label: '未创建',
    color: '#A9A9A9',
  },
  NORMAL: {
    label: '正常',
    color: '#228B22',
  },
  LOCKED: {
    label: '锁定',
    color: 'red',
  },
};
/** 将账户是否存在及锁定状态转换为列表展示样式。 */
const getAccountData = (status: null | string | undefined) => {
  if (status === undefined || status === null) {
    return accountStatusMap.empty;
  }
  if (status === 'NORMAL') {
    return accountStatusMap.NORMAL;
  }
  return accountStatusMap.LOCKED;
};
</script>

<template>
  <div class="page-container h-full">
    <ResizableLayout
      class="h-full"
      divider-size="5px"
      resize-mode="preview"
      resizable
      :first-size="280"
      size-unit="px"
    >
      <template #first>
        <div class="dept-container h-full bg-background">
          <SysDeptTree async show-search @select="handleDeptSelected" />
        </div>
      </template>
      <template #second>
        <UserManagementPanel
          ref="panel"
          :adapter="adapter"
          class="smart-table-padding"
        >
          <template #table-operation="{ row, tableApi }">
            <SmartVxeTableAction :actions="getTableActions(row, tableApi)" />
          </template>
          <template #table-accountStatus="{ row }">
            <Tooltip :title="getLockedMessage(row.userAccount?.accountStatus)">
              <span
                :style="{
                  color: getAccountData(row.userAccount?.accountStatus).color,
                  fontWeight: 'bold',
                }"
              >
                {{ getAccountData(row.userAccount?.accountStatus).label }}
              </span>
            </Tooltip>
          </template>
        </UserManagementPanel>
      </template>
    </ResizableLayout>
    <UserSetRoleModal />
    <UserUseYnModal />
    <UserAccountUpdateModal />
  </div>
</template>

<style scoped>
.dept-container {
  padding: 10px;
}
</style>
