<script setup lang="ts">
import type { UserFields } from '../../api/UserApi';
import type {
  UserId,
  UserManagementPanelProps,
  UserManagementRow,
} from './UserManagementPanel.types';

import { nextTick, ref, watch } from 'vue';

import { useAccess } from '@vben/access';
import { SmartVxeTableAction, useSmartTable } from '@vben/common-ui';
import { $t as t } from '@vben/locales';

import { successMessage } from '@smart/common/utils';
import { SmartAuthButton } from '@smart/components';
import { useClipboard } from '@vueuse/core';
import { Tooltip } from 'antdv-next';

import {
  createUserApi,
  deleteUserByIdApi,
  updateUserApi,
} from '../../api/UserApi';
import { showInitialPasswords } from './showInitialPasswords';
import { getUserByIdWithDeptApi, listApi } from './UserManagementPanel.api';
import {
  getAddEditFormSchemas,
  getSearchSchemas,
  getTableColumns,
  Permission,
} from './UserManagementPanel.config';
import { useUserManagementOperations } from './useUserManagementOperations';

/** 一个实例只管理一个租户，外层公共入口在目标租户改变时重建该实例。 */
const props = defineProps<
  Required<Omit<UserManagementPanelProps, 'tenantId'>> & { tenantId: UserId }
>();
const { copy } = useClipboard({ legacy: true });
const { hasAccessByAuth } = useAccess();
const saveAndCreateAccountLoadingRef = ref(false);
const loaded = ref(props.activated);
const {
  AccountModal,
  BindModal,
  DingtalkSyncModal,
  getTableActions,
  RoleModal,
  setUseYn,
  toolbarButtons,
} = useUserManagementOperations({
  copy,
  initialValues: () => props.initialValues,
  getTableApi: () => tableApi,
  refresh: query,
  tenantId: props.tenantId,
});

const [SmartTable, tableApi] = useSmartTable<UserManagementRow>({
  id: props.tableId,
  border: true,
  height: 'auto',
  stripe: true,
  customConfig: { storage: true },
  columns: getTableColumns(),
  rowConfig: { isHover: true, keyField: 'userId' },
  columnConfig: { resizable: true },
  showOverflow: 'tooltip',
  checkboxConfig: true,
  pagerConfig: true,
  useSearchForm: true,
  sortConfig: { remote: true, defaultSort: { field: 'seq', order: 'asc' } },
  searchFormConfig: {
    compact: true,
    layout: 'inline',
    schema: getSearchSchemas(),
    searchWithSymbol: true,
    actionWrapperClass: 'gap-1',
    commonConfig: { labelWidth: 70, formItemClass: 'pb-2' },
  },
  addEditConfig: {
    modalConfig: {
      class: 'w-[700px]',
      slots: { 'center-footer': 'save-and-create-account' },
    },
    formConfig: { schema: getAddEditFormSchemas(props.tenantId) },
  },
  proxyConfig: {
    autoLoad: props.activated,
    ajax: {
      useYn: setUseYn,
      query: ({ ajaxParameter }) =>
        listApi({
          ...ajaxParameter,
          ...props.queryParameters,
          tenantId: props.tenantId,
        }),
      getById: (row) =>
        getUserByIdWithDeptApi({
          userId: row.userId,
          tenantId: props.tenantId,
        }),
      delete: ({ body: { removeRecords } }) =>
        deleteUserByIdApi(
          props.tenantId,
          removeRecords.map((row) => row.userId),
        ),
      async save({ body: { insertRecords, updateRecords } }) {
        if (insertRecords.length + updateRecords.length > 1) {
          throw new Error('不支持批量操作');
        }
        const inserted = insertRecords[0];
        const updated = updateRecords[0];
        if (inserted) {
          return createUserApi({
            ...getFormFields(inserted),
            tenantId: props.tenantId,
            createAccount: false,
          });
        }
        if (updated && updated.userId === null) {
          throw new Error('修改用户必须提供用户ID');
        }
        if (updated && updated.userId !== null) {
          return updateUserApi({
            ...getFormFields(updated),
            userId: updated.userId,
            tenantId: props.tenantId,
          });
        }
        return false;
      },
    },
  },
  toolbarConfig: {
    refresh: true,
    custom: true,
    zoom: true,
    sizeSetting: true,
    buttons: toolbarButtons,
  },
});

/** 页签首次激活时才加载表格，已经激活过的实例保留查询状态。 */
watch(
  () => props.activated,
  async (activated) => {
    if (activated && !loaded.value) {
      loaded.value = true;
      await nextTick();
      await query();
    }
  },
);

/** 页面筛选上下文变化时刷新列表，未激活页签仍沿用首次激活加载机制。 */
watch(
  () => props.queryParameters,
  () => {
    if (loaded.value) {
      query();
    }
  },
  { deep: true },
);

/**
 * 刷新仍然挂载的实例，旧租户请求完成后不操作新面板。
 * @returns 查询完成的 Promise
 * @throws 查询失败时由请求层传播
 */
async function query() {
  if (tableApi.isMounted) {
    await tableApi.query();
  }
}

/** 只提交可编辑字段；清空部门时显式传空数组，避免保留旧部门授权。 */
function getFormFields(record: Partial<UserManagementRow>): UserFields {
  if (!record.username || !record.fullName) {
    throw new Error('用户名和姓名不能为空');
  }
  return {
    username: record.username,
    fullName: record.fullName,
    snCode: record.snCode,
    email: record.email,
    mobile: record.mobile,
    seq: record.seq,
    timezone: record.timezone ?? '',
    deptIdList: record.deptIdList ?? [],
  };
}

/** 校验新增表单并同时创建账户，初始密码只在本次成功后展示。 */
const handleSaveAndCreateAccount = async () => {
  const tenantId = props.tenantId;
  const addEditModalApi = tableApi.getAddEditModal();
  const addEditFormApi = tableApi.getAddEditForm();
  if (!addEditFormApi || !addEditModalApi) {
    return false;
  }
  const { valid } = await addEditFormApi.validate();
  if (!valid) {
    return false;
  }
  try {
    addEditModalApi.setState({ confirmLoading: true });
    saveAndCreateAccountLoadingRef.value = true;
    const formData = getFormFields(await addEditFormApi.getValues());
    const result = await createUserApi({
      ...formData,
      tenantId,
      createAccount: true,
    });
    successMessage(t('common.message.operationSucceeded'));
    query();
    addEditModalApi.close();
    if (result.initialPassword) {
      showInitialPasswords({ [result.userId]: result.initialPassword }, copy);
    }
  } finally {
    addEditModalApi.setState({ confirmLoading: false });
    saveAndCreateAccountLoadingRef.value = false;
  }
};

/** 账户状态来自共享账户，空值表示尚未创建账户。 */
function accountStatus(row: UserManagementRow) {
  if (!row.userAccount) {
    return { label: '未创建', color: '#A9A9A9' };
  }
  return row.userAccount.accountStatus === 'NORMAL'
    ? { label: '正常', color: '#228B22' }
    : { label: '锁定', color: 'red' };
}

/** 后端锁定状态对应的原因提示。 */
const lockedMessages: Record<string, string> = {
  LOGIN_FAIL_LOCKED: '多次登录失败锁定',
  LONG_TIME_LOCKED: '超出指定时间未登录锁定',
  LONG_TIME_PASSWORD_MODIFY_LOCKED: '超出指定时间未修改密码锁定',
};

/** 账户提示优先展示锁定原因，其余状态沿用列表文案。 */
function accountStatusTooltip(row: UserManagementRow) {
  return (
    lockedMessages[row.userAccount?.accountStatus ?? ''] ??
    accountStatus(row).label
  );
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <SmartTable class="smart-table-padding min-h-0 flex-1">
      <template #table-operation="{ row }">
        <SmartVxeTableAction :actions="getTableActions(row)" />
      </template>
      <template #table-accountStatus="{ row }">
        <Tooltip :title="accountStatusTooltip(row)">
          <span
            :style="{ color: accountStatus(row).color, fontWeight: 'bold' }"
            v-text="accountStatus(row).label"
          ></span>
        </Tooltip>
      </template>
      <template #save-and-create-account="{ isAdd }">
        <SmartAuthButton
          v-if="isAdd && hasAccessByAuth(Permission.add)"
          type="primary"
          :auth="Permission.createAccount"
          :loading="saveAndCreateAccountLoadingRef"
          @click="handleSaveAndCreateAccount"
        >
          {{ t('system.views.user.button.saveAndCreateAccount') }}
        </SmartAuthButton>
      </template>
    </SmartTable>
    <AccountModal @changed="query" />
    <RoleModal @changed="query" />
    <BindModal @after-bind="query" />
    <DingtalkSyncModal @operation-success="query" />
  </div>
</template>
