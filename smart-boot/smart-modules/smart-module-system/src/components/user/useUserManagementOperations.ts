import type {
  ExtendSmartTableApi,
  SmartTableActionItem,
  SmartTableButton,
} from '@vben/common-ui';

import type { UserId, UserManagementRow } from './UserManagementPanel.types';

import { useAccess } from '@vben/access';
import { useVbenModal } from '@vben/common-ui';
import { $t as t } from '@vben/locales';
import { useUserStore } from '@vben/stores';

import {
  createConfirm,
  successMessage,
  warnMessage,
} from '@smart/common/utils';

import { createUserAccountApi } from '../../api/UserApi';
import { showInitialPasswords } from './showInitialPasswords';
import UserAccountUpdateModal from './UserAccountUpdateModal.vue';
import UserBindModal from './UserBindModal.vue';
import UserDingtalkSyncModal from './UserDingtalkSyncModal.vue';
import {
  removeBindUserApi,
  resetPassword,
  setUseYnApi,
  unlockUserAccountApi,
} from './UserManagementPanel.api';
import { Permission } from './UserManagementPanel.config';
import UserSetRoleModal from './UserSetRoleModal.vue';

/** 同一面板实例的租户固定不变，异步确认始终使用打开时的用户集合。 */
interface OperationOptions {
  copy: (text: string) => void;
  /** 新增默认值由页面上下文提供，公共操作无需了解页面的筛选来源。 */
  initialValues: () => Partial<UserManagementRow>;
  getTableApi: () => ExtendSmartTableApi<UserManagementRow>;
  refresh: () => Promise<void>;
  tenantId: UserId;
}

/**
 * 统一用户、租户关系和共享账户的操作，不按页面来源分支。
 * @param options 固定的目标租户、表格入口及刷新方法
 * @returns 工具栏、行操作、启停请求适配及业务弹窗
 * @throws 请求失败由请求层传播；启停校验失败时拒绝 Promise，其他操作校验失败时提示后结束
 */
export function useUserManagementOperations(options: OperationOptions) {
  const { hasAccessByAuth } = useAccess();
  const userStore = useUserStore();
  const canUpdateSystemUser =
    userStore.getIsSuperAdmin || hasAccessByAuth('sys:systemUser:update');
  const [AccountModal, accountApi] = useVbenModal({
    connectedComponent: UserAccountUpdateModal,
  });
  const [RoleModal, roleApi] = useVbenModal({
    connectedComponent: UserSetRoleModal,
  });
  const [BindModal, bindApi] = useVbenModal({
    connectedComponent: UserBindModal,
  });
  const [DingtalkSyncModal, dingtalkSyncApi] = useVbenModal({
    connectedComponent: UserDingtalkSyncModal,
  });

  /** 统一检查用户选择及内置用户修改约束，后端仍会重复验证。 */
  function validateRows(rows: UserManagementRow[]) {
    if (rows.length === 0) {
      warnMessage(t('system.views.user.validate.selectUser'));
      return false;
    }
    if (!canUpdateSystemUser && rows.some((row) => row.buildIn)) {
      warnMessage(t('system.views.user.validate.noSysUserUpdatePermission'));
      return false;
    }
    return true;
  }

  /** 获取当前实例的勾选记录，不包含其他面板或历史租户的选择。 */
  function selectedRows() {
    return options.getTableApi().getGrid().getCheckboxRecords(false);
  }

  /** 角色和密码操作仅支持一个用户，避免静默忽略其他选择。 */
  function selectedUser() {
    const rows = selectedRows();
    if (rows.length !== 1) {
      warnMessage('请选择一条数据');
      return undefined;
    }
    return validateRows(rows) ? rows[0] : undefined;
  }

  /** 为缺失账户的启用用户创建账户，混合选择时明确提示只处理部分用户。 */
  function createAccounts() {
    const rows = selectedRows();
    if (!validateRows(rows)) {
      return;
    }
    const pending = rows.filter((row) => !row.userAccount);
    if (pending.length === 0) {
      warnMessage(t('system.views.tenant.manager.message.noCreateAccountUser'));
      return;
    }
    if (
      pending.some((row) => row.tenantUseYn === false || row.useYn === false)
    ) {
      warnMessage(t('system.views.user.message.noUseUserNotCreateAccount'));
      return;
    }
    const userIdList = pending.map((row) => row.userId);
    createConfirm({
      iconType: 'warning',
      title: t('system.views.user.button.createAccount'),
      content:
        pending.length < rows.length
          ? t('system.views.tenant.manager.message.hasCreateAccount')
          : t('system.views.user.validate.createAccountConfirm'),
      async onOk() {
        const passwords = await createUserAccountApi({
          tenantId: options.tenantId,
          userIdList,
        });
        successMessage(t('common.message.operationSucceeded'));
        showInitialPasswords(passwords, options.copy);
        await options.refresh();
      },
    });
  }

  /** 删除用户与解绑不同：内置用户始终不能删除，其他租户绑定由后端校验。 */
  function deleteUsers() {
    const rows = selectedRows();
    if (!validateRows(rows)) {
      return undefined;
    }
    if (rows.some((row) => row.buildIn)) {
      warnMessage(t('system.views.user.validate.sysUserNoDelete'));
      return undefined;
    }
    return options.getTableApi().deleteByCheckbox();
  }

  /**
   * 适配表格内置启停请求；确认、成功提示和刷新由表格统一处理。
   * @param rows 表格在发起操作时固定的用户记录
   * @param useYn 是否启用
   * @returns 目标租户的用户状态更新结果
   * @throws 用户选择、修改权限校验或请求失败时拒绝 Promise
   */
  async function setUseYn(rows: UserManagementRow[], useYn: boolean) {
    if (!validateRows(rows)) {
      // 表格将已完成的 Promise 视为成功，校验失败必须拒绝以阻止成功提示和刷新。
      throw new Error('用户选择或修改权限校验失败');
    }
    // 平台需显式传入当前目标租户；普通租户由后端使用登录租户。
    return setUseYnApi(
      rows,
      useYn,
      userStore.getIsPlatformTenant
        ? { tenantIdList: [options.tenantId] }
        : undefined,
    );
  }

  /** 解绑清除该租户授权，保留共享用户、账户及其他租户关系。 */
  function unbindUsers() {
    const rows = selectedRows();
    if (!validateRows(rows)) {
      return;
    }
    const userIdList = rows.map((row) => row.userId);
    createConfirm({
      iconType: 'warning',
      content:
        '确认解绑所选用户？该租户下的部门和角色关系也会被清除，共享用户和账户将保留。',
      async onOk() {
        await removeBindUserApi({ tenantId: options.tenantId, userIdList });
        successMessage(t('common.message.operationSucceeded'));
        await options.refresh();
      },
    });
  }

  /** 密码属于共享用户，执行前明确提示会影响其他租户登录。 */
  function resetUserPassword() {
    const row = selectedUser();
    if (!row) {
      return;
    }
    if (!row.userAccount) {
      warnMessage(t('system.views.user.message.noAccount'));
      return;
    }
    const selection = { tenantId: options.tenantId, userId: row.userId };
    createConfirm({
      iconType: 'warning',
      title: t('system.views.user.button.resetPassword'),
      content:
        '确认重置该用户密码？密码由各租户共享，此操作会影响该用户在所有租户的登录。',
      async onOk() {
        const password = await resetPassword(selection);
        showInitialPasswords({ [selection.userId]: password }, options.copy);
        await options.refresh();
      },
    });
  }

  /** 解锁共享账户，后端再次校验绑定关系和账户操作权限。 */
  function unlock(row: UserManagementRow) {
    createConfirm({
      iconType: 'warning',
      content: '确认解锁该共享账户？账户状态由该用户在所有租户共享。',
      async onOk() {
        await unlockUserAccountApi({
          tenantId: options.tenantId,
          userId: row.userId,
        });
        successMessage(t('common.message.operationSucceeded'));
        await options.refresh();
      },
    });
  }

  /** 所有入口使用相同的行操作和权限判断。 */
  function getTableActions(row: UserManagementRow): SmartTableActionItem[] {
    const protectedUser = Boolean(row.buildIn) && !canUpdateSystemUser;
    return [
      {
        code: 'edit',
        auth: Permission.update,
        disabled: protectedUser,
        onClick: () => options.getTableApi().editByRowModal(row),
      },
      {
        label: t('system.views.user.button.showAccount'),
        auth: 'sys:account:query',
        disabled: protectedUser || !row.userAccount,
        onClick: () => {
          accountApi.setData({
            tenantId: options.tenantId,
            userId: row.userId,
          });
          accountApi.open();
        },
      },
      {
        label: t('system.views.user.button.unlockUserAccount'),
        auth: Permission.unlockUserAccount,
        disabled:
          protectedUser ||
          !row.userAccount ||
          row.userAccount.accountStatus === 'NORMAL',
        onClick: () => unlock(row),
      },
    ];
  }

  const toolbarButtons: SmartTableButton[] = [
    {
      code: 'ModalAdd',
      auth: Permission.add,
      props: {
        onClick: () =>
          options
            .getTableApi()
            .showAddModal(undefined, options.initialValues()),
      },
    },
    {
      code: 'ModalEdit',
      auth: Permission.update,
      props: {
        onClick: () => {
          const row = selectedUser();
          if (row) {
            void options.getTableApi().editByRowModal(row);
          }
        },
      },
    },
    {
      name: t('system.views.user.button.createAccount'),
      customRender: 'ant',
      auth: Permission.createAccount,
      props: { type: 'primary', onClick: createAccounts },
    },
    {
      code: 'delete',
      auth: Permission.delete,
      props: { onClick: deleteUsers },
    },
    {
      code: 'useYnTrue',
      auth: Permission.useYn,
    },
    {
      code: 'useYnFalse',
      auth: Permission.useYn,
    },
    {
      name: t('system.views.tenant.manager.button.user.bind'),
      customRender: 'ant',
      auth: Permission.bind,
      visible: userStore.getIsPlatformTenant,
      props: {
        type: 'primary',
        preIcon: 'ant-design:link-outlined',
        onClick: () => {
          bindApi.setData({ tenantId: options.tenantId });
          bindApi.open();
        },
      },
    },
    {
      name: t('system.views.tenant.manager.button.user.unBind'),
      customRender: 'ant',
      auth: Permission.bind,
      visible: userStore.getIsPlatformTenant,
      props: {
        type: 'primary',
        danger: true,
        preIcon: 'ant-design:disconnect-outlined',
        onClick: unbindUsers,
      },
    },
    {
      name: t('system.views.user.button.resetPassword'),
      customRender: 'ant',
      auth: Permission.unlockPassword,
      props: {
        type: 'primary',
        danger: true,
        preIcon: 'ant-design:key-outlined',
        onClick: resetUserPassword,
      },
    },
    {
      name: t('system.views.user.button.setRole'),
      customRender: 'ant',
      auth: Permission.setRole,
      props: {
        type: 'primary',
        preIcon: 'ant-design:safety-certificate-outlined',
        onClick: () => {
          const row = selectedUser();
          if (row) {
            roleApi.setData({ tenantId: options.tenantId, userId: row.userId });
            roleApi.open();
          }
        },
      },
    },
    {
      name: '同步钉钉',
      customRender: 'ant',
      auth: () =>
        hasAccessByAuth(Permission.add) && hasAccessByAuth(Permission.update),
      props: {
        type: 'primary',
        preIcon: 'ant-design:sync-outlined',
        onClick: () => {
          dingtalkSyncApi.setData({
            tenantId: options.tenantId,
            deptId: options.initialValues().deptIdList?.[0],
          });
          dingtalkSyncApi.open();
        },
      },
    },
  ];
  return {
    AccountModal,
    BindModal,
    DingtalkSyncModal,
    getTableActions,
    RoleModal,
    setUseYn,
    toolbarButtons,
  };
}
