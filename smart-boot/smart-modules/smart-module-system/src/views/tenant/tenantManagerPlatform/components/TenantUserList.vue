<script setup lang="ts">
import type { ExtendSmartTableApi } from '@vben/common-ui';

import type { UserManagementAdapter } from '../../../user/UserManagementPanel.types';
import type { SysTenantProps } from '../SysTenantManagerPlatformView.confg';

import { toRefs, unref, useTemplateRef } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { $t as t } from '@vben/locales';
import { useUserStore } from '@vben/stores';

import { createConfirm, warnMessage } from '@smart/common/utils';

import { Permission as UserPermission } from '../../../user/UserListView.config';
import UserManagementPanel from '../../../user/UserManagementPanel.vue';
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

/** 平台租户用户页签，保留指定租户及激活状态。 */
interface Props extends SysTenantProps {}

const props = defineProps<Props>();
const { tenantId: tenantIdRef } = toRefs(props);

const panelRef =
  useTemplateRef<InstanceType<typeof UserManagementPanel>>('panel');

const { getIsPlatformTenant } = useUserStore();

const [RenderTenantBindUserModal, modalApi] = useVbenModal({
  connectedComponent: TenantBindUserModal,
});

/** 租户绑定列表保留绑定审计字段及独立查询，用户写入由公共面板负责。 */
const adapter: UserManagementAdapter = {
  prepareCreateAccounts,
  createTableOptions({ getTableApi, createAccounts }) {
    return {
      id: 'system-tenant-userList',
      columns: getTabUserListColumns(),
      rowConfig: {
        isHover: true,
        isCurrent: true,
      },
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
            auth: UserPermission.add,
            props: {
              onClick: () => {
                if (!props.tenantId) {
                  warnMessage(
                    t('system.views.tenant.manager.message.selectTenant'),
                  );
                  return false;
                }
                getTableApi().showAddModal();
              },
            },
          },
          {
            code: 'ModalEdit',
            auth: UserPermission.update,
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
            auth: Permission.bindUser,
            customRender: 'ant',
            props: {
              type: 'primary',
              danger: true,
              preIcon: 'ant-design:close-outlined',
              onClick: () => handleRemoveBind(getTableApi()),
            },
          },
          {
            name: t('system.views.tenant.manager.button.user.createAccount'),
            auth: UserPermission.createAccount,
            customRender: 'ant',
            visible: unref(getIsPlatformTenant),
            props: {
              type: 'primary',
              preIcon: 'ant-design:user-add-outlined',
              onClick: () => createAccounts(),
            },
          },
          {
            code: 'delete',
            auth: UserPermission.delete,
          },
        ],
      },
    };
  },
};

/** 绑定列表仅为尚未创建账户的用户创建账户，保留部分选择时的确认提示。 */
function prepareCreateAccounts(selectRows: any[]) {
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
  return {
    userIdList: createAccountList.map((item) => item.userId),
    confirmContent: t(i18nKey),
    successText: t('system.views.tenant.manager.message.createAccountSuccess'),
  };
}

/**
 * 解绑用户
 */
const handleRemoveBind = (tableApi: ExtendSmartTableApi) => {
  // 确认框期间可能切换租户，固定用户选择对应的租户。
  const tenantId = props.tenantId;
  if (!tenantId) {
    warnMessage(t('system.views.tenant.manager.message.selectTenant'));
    return false;
  }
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
        tenantId,
      });
      // 切换租户会销毁原表格，旧确认操作完成后无需刷新已卸载的实例。
      if (tableApi.isMounted) {
        await tableApi.query();
      }
    },
  });
};

/** 绑定完成后刷新当前租户的用户列表。 */
const handleAfterBind = () => panelRef.value?.query();
</script>

<template>
  <div class="tenant-user-container h-full">
    <UserManagementPanel
      :key="props.tenantId"
      ref="panel"
      :adapter="adapter"
      mode="tenant"
      :tenant-id="props.tenantId"
      :activated="props.activated"
    />
    <RenderTenantBindUserModal @after-bind="handleAfterBind" />
  </div>
</template>

<style lang="less" scoped>
.tenant-user-container {
  background: hsl(var(--background-deep));
}
</style>
