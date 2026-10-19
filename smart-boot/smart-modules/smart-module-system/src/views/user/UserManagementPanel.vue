<script setup lang="ts">
import type { UserFields } from '../../api/UserApi';
import type { UserManagementAdapter } from './UserManagementPanel.types';

import { computed, ref } from 'vue';

import { useSmartTable } from '@vben/common-ui';
import { useTabLazy } from '@vben/hooks';
import { $t as t } from '@vben/locales';

import {
  createConfirm,
  successMessage,
  warnMessage,
} from '@smart/common/utils';
import { SmartAuthButton } from '@smart/components';
import { useClipboard } from '@vueuse/core';

import {
  createUserAccountApi,
  createUserApi,
  deleteUserByIdApi,
  updateUserApi,
} from '../../api/UserApi';
import { showInitialPasswords } from './showInitialPasswords';
import { Permission } from './UserListView.config';

/** 共用用户表格和写入流程；指定租户场景必须显式提供 tenantId。 */
interface Props {
  activated?: boolean;
  adapter: UserManagementAdapter;
  mode?: 'current' | 'tenant';
  tenantId?: number | string;
}

const props = withDefaults(defineProps<Props>(), {
  activated: true,
  mode: 'current',
  tenantId: undefined,
});
const { copy } = useClipboard({ legacy: true });
const saveAndCreateAccountLoadingRef = ref(false);

/** 指定租户缺失时拒绝写入，防止后端回退到当前登录租户。 */
const getTargetTenantId = () => {
  if (props.mode === 'tenant') {
    if (!props.tenantId) {
      throw new Error('租户ID不能为空');
    }
    return props.tenantId;
  }
  return undefined;
};

/** 批量创建账户共用提交及密码展示，选择校验保留在各自场景。 */
const handleCreateAccounts = () => {
  if (props.mode === 'tenant' && !props.tenantId) {
    warnMessage(t('system.views.tenant.manager.message.selectTenant'));
    return;
  }
  // 在打开确认框前固定租户和用户，避免确认时改用新的租户上下文。
  const tenantId = getTargetTenantId();
  const selection = props.adapter.prepareCreateAccounts(
    tableApi.getGrid().getCheckboxRecords(false),
  );
  if (!selection) {
    return;
  }
  createConfirm({
    iconType: 'warning',
    title: selection.confirmTitle,
    content: selection.confirmContent,
    async onOk() {
      const passwords = await createUserAccountApi({
        tenantId,
        userIdList: selection.userIdList,
      });
      successMessage(selection.successText);
      showInitialPasswords(passwords, copy);
      await query();
    },
  });
};

const options = props.adapter.createTableOptions({
  createAccounts: handleCreateAccounts,
  getTableApi: () => tableApi,
});
const [SmartTable, tableApi] = useSmartTable({
  border: true,
  height: 'auto',
  stripe: true,
  customConfig: { storage: true },
  showOverflow: 'tooltip',
  columnConfig: { resizable: true },
  checkboxConfig: true,
  pagerConfig: true,
  useSearchForm: true,
  ...options,
  addEditConfig: {
    ...options.addEditConfig,
    modalConfig: {
      class: 'w-[700px]',
      ...options.addEditConfig?.modalConfig,
      slots: { 'center-footer': 'save-and-create-account' },
    },
  },
  proxyConfig: {
    ...options.proxyConfig,
    // 未选择租户或页签未激活时不加载，激活后由 useTabLazy 查询。
    autoLoad:
      props.mode === 'tenant'
        ? Boolean(props.tenantId) && (props.activated ?? true)
        : (options.proxyConfig?.autoLoad ?? true),
    ajax: {
      ...options.proxyConfig?.ajax,
      delete({ body: { removeRecords } }) {
        return deleteUserByIdApi(
          getTargetTenantId(),
          removeRecords.map((item) => item.userId),
        );
      },
      async save({ body: { insertRecords, updateRecords } }) {
        const tenantId = getTargetTenantId();
        // 新增/编辑弹窗仅处理一条用户记录，拒绝静默忽略额外记录。
        if (insertRecords.length + updateRecords.length > 1) {
          throw new Error('不支持批量操作');
        }
        if (insertRecords.length > 0) {
          return createUserApi({
            ...insertRecords[0],
            tenantId,
            createAccount: false,
          });
        }
        if (updateRecords.length > 0) {
          return updateUserApi({ ...updateRecords[0], tenantId });
        }
        return false;
      },
    },
  },
});

if (props.mode === 'tenant') {
  useTabLazy(
    computed(() => props.tenantId),
    computed(() => props.activated ?? true),
    () => query(),
  );
}

/** 校验新增表单并同时创建账户，初始密码只在本次成功后展示。 */
const handleSaveAndCreateAccount = async () => {
  const tenantId = getTargetTenantId();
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
    const formData = (await addEditFormApi.getValues()) as UserFields;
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

/**
 * 刷新当前面板，供部门选择或绑定完成后调用。
 * @returns 查询完成的 Promise，面板已卸载时直接结束
 * @throws 查询请求失败时由表格请求层传播错误
 */
async function query() {
  // 租户切换会销毁旧面板，旧请求完成后不能再访问已卸载的表格。
  if (tableApi.isMounted) {
    await tableApi.query();
  }
}

defineExpose({ query });
</script>

<template>
  <SmartTable>
    <template #table-operation="slotProps">
      <slot
        name="table-operation"
        v-bind="slotProps"
        :table-api="tableApi"
      ></slot>
    </template>
    <template #table-accountStatus="slotProps">
      <slot name="table-accountStatus" v-bind="slotProps"></slot>
    </template>
    <template #save-and-create-account="{ isAdd }">
      <SmartAuthButton
        v-if="isAdd"
        :auth="Permission.createAccount"
        :loading="saveAndCreateAccountLoadingRef"
        type="primary"
        @click="handleSaveAndCreateAccount"
      >
        {{ t('system.views.user.button.saveAndCreateAccount') }}
      </SmartAuthButton>
    </template>
  </SmartTable>
</template>
