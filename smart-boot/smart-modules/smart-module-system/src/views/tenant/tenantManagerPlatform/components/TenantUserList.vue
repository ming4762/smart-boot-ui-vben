<script setup lang="ts">
import type { SysTenantProps } from '../SysTenantManagerPlatformView.confg';

import type { UserFields } from '#/api/UserApi';

import { computed, ref, toRefs, unref } from 'vue';

import { useSmartTable, useVbenModal } from '@vben/common-ui';
import { useTabLazy } from '@vben/hooks';
import { $t as t } from '@vben/locales';
import { useUserStore } from '@vben/stores';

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
} from '#/api/UserApi';
import { showInitialPasswords } from '#/views/user/showInitialPasswords';

import {
  getUserByTenantIdWithDeptApi,
  listTenantUserApi,
  removeBindUserApi,
} from '../SysTenantManagerPlatformView.api';
import {
  getAddEditUserFormSchemas,
  getTabUserListColumns,
  getTabUserListSearchSchemas,
  Permission,
} from '../SysTenantManagerPlatformView.confg';
import TenantBindUserModal from './TenantBindUserModal.vue';

interface Props extends SysTenantProps {}

const props = defineProps<Props>();
const { tenantId: tenantIdRef, activated } = toRefs(props);

/**
 * 监控当前tab是否激活
 * 激活时，自动查询数据
 */
useTabLazy(tenantIdRef, activated, () => tableApi.query());

const { getIsPlatformTenant } = useUserStore();
const { copy } = useClipboard({ legacy: true });

const [RenderTenantBindUserModal, modalApi] = useVbenModal({
  connectedComponent: TenantBindUserModal,
});

const [SmartTable, tableApi] = useSmartTable({
  id: 'system-tenant-userList',
  border: true,
  height: 'auto',
  stripe: true,
  customConfig: { storage: true },
  columns: getTabUserListColumns(),
  showOverflow: 'tooltip',
  rowConfig: {
    isHover: true,
    isCurrent: true,
  },
  columnConfig: {
    resizable: true,
  },
  checkboxConfig: true,
  pagerConfig: true,
  useSearchForm: true,
  searchFormConfig: {
    layout: 'inline',
    schema: getTabUserListSearchSchemas(),
    actionWrapperClass: 'col-span-1 pb-2 ml-1.5 gap-1',
    commonConfig: {
      componentProps: {
        style: {
          maxWidth: '150px',
        },
      },
      labelWidth: 70,
      formItemClass: 'pb-2',
    },
  },
  addEditConfig: {
    modalConfig: {
      class: 'w-[700px]',
      slots: {
        'center-footer': 'save-and-create-account',
      },
    },
    formConfig: {
      schema: getAddEditUserFormSchemas(tenantIdRef),
    },
  },
  proxyConfig: {
    ajax: {
      async query({ ajaxParameter }) {
        const tenantId = props.tenantId;
        if (!tenantId) {
          return {
            rows: [],
            total: 0,
          };
        }
        return listTenantUserApi({
          ...ajaxParameter,
          tenantId,
        });
      },
      delete({ body: { removeRecords } }) {
        const userIdList = removeRecords.map((item) => item.userId);
        return deleteUserByIdApi(props.tenantId, userIdList);
      },
      save({ body: { insertRecords, updateRecords } }) {
        if (!props.tenantId) {
          throw new Error('租户ID不能为空');
        }
        const dataList = [...insertRecords, ...updateRecords];
        if (dataList.length > 1) {
          throw new Error('不支持批量操作');
        }
        if (insertRecords.length > 0) {
          return createUserApi({
            ...insertRecords[0],
            createAccount: false,
            tenantId: props.tenantId,
          });
        }
        if (updateRecords.length > 0) {
          return updateUserApi({
            ...updateRecords[0],
            tenantId: props.tenantId,
          });
        }
        return Promise.resolve(false);
      },
      getById(params: any): Promise<any> {
        if (!props.tenantId) {
          return Promise.resolve({});
        }
        return getUserByTenantIdWithDeptApi(props.tenantId, params.userId);
      },
    },
  },
  toolbarConfig: {
    zoom: true,
    refresh: true,
    custom: true,
    buttons: [
      {
        code: 'ModalAdd',
        props: computed(() => {
          return {
            onClick: () => {
              if (!props.tenantId) {
                warnMessage(
                  t('system.views.tenant.manager.message.selectTenant'),
                );
                return false;
              }
              tableApi.showAddModal();
            },
          };
        }),
      },
      {
        code: 'ModalEdit',
      },
      {
        name: t('system.views.tenant.manager.button.user.bind'),
        customRender: 'ant',
        auth: Permission.bindUser,
        props: {
          type: 'primary',
          preIcon: 'ant-design:plus-outlined',
          onClick: () => {
            if (!props.tenantId) {
              warnMessage(
                t('system.views.tenant.manager.message.selectTenant'),
              );
              return false;
            }
            modalApi.setData({
              tenantId: props.tenantId,
            });
            modalApi.open();
          },
        },
      },
      {
        name: t('system.views.tenant.manager.button.user.unBind'),
        customRender: 'ant',
        props: {
          type: 'primary',
          danger: true,
          preIcon: 'ant-design:close-outlined',
          onClick: () => handleRemoveBind(),
        },
      },
      {
        name: t('system.views.tenant.manager.button.user.createAccount'),
        customRender: 'ant',
        visible: unref(getIsPlatformTenant),
        props: {
          type: 'primary',
          preIcon: 'ant-design:user-add-outlined',
          onClick: () => handleCreateAccount(),
        },
      },
      {
        code: 'delete',
      },
    ],
  },
});

const handleCreateAccount = () => {
  const selectRows = tableApi.getGrid().getCheckboxRecords();
  if (selectRows.length === 0) {
    warnMessage(t('system.views.tenant.manager.message.selectUser'));
    return false;
  }
  // 验证是否已经存在创建账户的
  const createAccountList = selectRows.filter(
    (item) => item.accountId === null,
  );
  if (createAccountList.length === 0) {
    warnMessage(t('system.views.tenant.manager.message.noCreateAccountUser'));
    return false;
  }
  let i18nKey = 'system.views.tenant.manager.message.createAccountConfirm';
  if (createAccountList.length < selectRows.length) {
    i18nKey = 'system.views.tenant.manager.message.hasCreateAccount';
  }
  createConfirm({
    content: t(i18nKey),
    iconType: 'warning',
    async onOk() {
      const passwords = await createUserAccountApi({
        tenantId: props.tenantId,
        userIdList: createAccountList.map((item) => item.userId),
      });
      successMessage(
        t('system.views.tenant.manager.message.createAccountSuccess'),
      );
      showInitialPasswords(passwords, copy);
      tableApi.query();
    },
  });
};

/**
 * 解绑用户
 */
const handleRemoveBind = () => {
  const selectRows = tableApi.getGrid().getCheckboxRecords();
  if (selectRows.length === 0) {
    warnMessage(t('system.views.tenant.manager.message.selectUser'));
    return false;
  }
  createConfirm({
    content: t('system.views.tenant.manager.message.unbindConfirm'),
    iconType: 'warning',
    async onOk() {
      await removeBindUserApi({
        userIdList: selectRows.map((item) => item.userId),
        tenantId: props.tenantId,
      });
      tableApi.query();
    },
  });
};

/**
 * 保存用户并创建账户
 */
const userSaveLoadingRef = ref(false);
const handleSaveCreateAccount = async () => {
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
    userSaveLoadingRef.value = true;
    const formData = (await addEditFormApi.getValues()) as UserFields;
    if (!props.tenantId) {
      throw new Error('租户ID不能为空');
    }
    const result = await createUserApi({
      ...formData,
      createAccount: true,
      tenantId: props.tenantId,
    });
    successMessage(t('common.message.operationSucceeded'));
    tableApi.query();
    addEditModalApi.close();
    if (result.initialPassword) {
      showInitialPasswords({ [result.userId]: result.initialPassword }, copy);
    }
  } finally {
    addEditModalApi.setState({ confirmLoading: false });
    userSaveLoadingRef.value = false;
  }
};
</script>

<template>
  <div class="tenant-user-container h-full">
    <SmartTable>
      <template #save-and-create-account="{ isAdd }">
        <SmartAuthButton
          v-if="isAdd"
          :loading="userSaveLoadingRef"
          @click="handleSaveCreateAccount"
          type="primary"
        >
          {{ t('system.views.user.button.saveAndCreateAccount') }}
        </SmartAuthButton>
      </template>
    </SmartTable>
    <RenderTenantBindUserModal @after-bind="tableApi.query" />
  </div>
</template>

<style lang="less" scoped>
.tenant-user-container {
  background: hsl(var(--background-deep));
}
</style>
