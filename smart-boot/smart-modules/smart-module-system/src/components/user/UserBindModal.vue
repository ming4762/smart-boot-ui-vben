<script setup lang="ts">
import type { UserId } from './UserManagementPanel.types';

import { nextTick, ref, unref } from 'vue';

import { useAccess } from '@vben/access';
import { useSmartTable, useVbenModal } from '@vben/common-ui';
import { $t as t } from '@vben/locales';
import { useUserStore } from '@vben/stores';
import { uniqueByField } from '@vben/utils';

import { successMessage, warnMessage } from '@smart/common/utils';
import { SmartAuthButton } from '@smart/components';
import { useClipboard } from '@vueuse/core';

import { showInitialPasswords } from './showInitialPasswords';
import {
  bindTenantUserApi,
  listNoBindUserApi,
} from './UserManagementPanel.api';
import {
  getBindUserColumns,
  getSearchSchemas,
  Permission,
} from './UserManagementPanel.config';

const emit = defineEmits(['afterBind']);

const tenantIdRef = ref<null | UserId>(null);
let openVersion = 0;
const { hasAccessByAuth } = useAccess();
const userStore = useUserStore();
const canUpdateSystemUser =
  userStore.getIsSuperAdmin || hasAccessByAuth('sys:systemUser:update');
const { copy } = useClipboard({ legacy: true });

const [SmartTable, tableApi] = useSmartTable({
  id: 'system-tenant-manager-add-user',
  columns: getBindUserColumns(),
  height: 'auto',
  border: true,
  sortConfig: {
    remote: true,
  },
  stripe: true,
  customConfig: { storage: true },
  showOverflow: 'tooltip',
  rowConfig: {
    isHover: true,
    keyField: 'userId',
  },
  checkboxConfig: {
    rowTrigger: 'multiple',
    highlight: true,
    reserve: true,
    // 候选用户也遵循与列表操作一致的内置用户修改约束。
    checkMethod: ({ row }) => !row.buildIn || canUpdateSystemUser,
  },
  columnConfig: {
    resizable: true,
  },
  pagerConfig: true,
  useSearchForm: true,
  searchFormConfig: {
    schema: getSearchSchemas().filter((schema) => schema.fieldName !== 'useYn'),
    layout: 'inline',
    actionWrapperClass: 'gap-1',
    commonConfig: {
      componentProps: {
        style: {
          maxWidth: '150px',
        },
      },
      labelWidth: 70,
    },
    searchWithSymbol: true,
  },
  proxyConfig: {
    autoLoad: false,
    ajax: {
      query({ ajaxParameter }) {
        return listNoBindUserApi({
          ...ajaxParameter,
          tenantId: unref(tenantIdRef),
        });
      },
    },
  },
});

const [Modal, modalAPi] = useVbenModal<{ tenantId: UserId }>({
  title: t('system.views.tenant.manager.title.tabUser'),
  destroyOnClose: false,
  confirmText: t('system.views.tenant.manager.button.user.bind'),
  onOpened: async () => {
    const selection = modalAPi.getData();
    if (!selection) {
      return;
    }
    ++openVersion;
    bindLoadingRef.value = false;
    modalAPi.setState({ confirmLoading: false });
    tenantIdRef.value = selection.tenantId;
    await nextTick();
    tableApi.getGrid().clearCheckboxReserve();
    tableApi.getGrid().clearCheckboxRow();
    tableApi.getGrid().clearData();
    await tableApi.query();
  },
  onClosed: () => {
    ++openVersion;
    tenantIdRef.value = null;
  },
  onConfirm: (): Promise<false | undefined> => handleBindUser(false),
});

const bindLoadingRef = ref(false);
/**
 * 绑定用户
 * @param createAccount 是否创建账户
 */
const handleBindUser = async (createAccount: boolean) => {
  const version = openVersion;
  const tenantId = unref(tenantIdRef);
  if (!tenantId) {
    return false;
  }
  const tableInstance = tableApi.getGrid();
  const selectRows = [
    ...(tableInstance.getCheckboxRecords() || []),
    ...(tableInstance.getCheckboxReserveRecords() || []),
  ];
  const userIdList = uniqueByField(selectRows, 'userId').map(
    (row) => row.userId,
  );
  if (userIdList.length === 0) {
    warnMessage(t('system.views.tenant.manager.message.selectUser'));
    return false;
  }
  try {
    bindLoadingRef.value = true;
    modalAPi.setState({ confirmLoading: true });
    const passwords = await bindTenantUserApi({
      userIdList,
      createAccount,
      tenantId,
    });
    successMessage(t('system.views.tenant.manager.message.bindUserSuccess'));
    if (version === openVersion) {
      modalAPi.close();
    }
    if (createAccount) {
      showInitialPasswords(passwords, copy);
    }
    emit('afterBind');
  } finally {
    if (version === openVersion) {
      modalAPi.setState({ confirmLoading: false });
      bindLoadingRef.value = false;
    }
  }
};
</script>

<template>
  <Modal class="system-tenant-manager-addUserModal">
    <SmartTable />
    <template #center-footer>
      <SmartAuthButton
        v-if="hasAccessByAuth(Permission.createAccount)"
        type="primary"
        :loading="bindLoadingRef"
        @click="() => handleBindUser(true)"
        :auth="Permission.bind"
      >
        {{ t('system.views.tenant.manager.button.user.bindAndCreateAccount') }}
      </SmartAuthButton>
    </template>
  </Modal>
</template>

<style lang="less">
.system-tenant-manager-addUserModal {
  width: 1000px;
  height: 700px;
  .scrollbar__view {
    display: flex;

    & > div:first-child {
      width: 100%;
    }
  }
}
</style>
