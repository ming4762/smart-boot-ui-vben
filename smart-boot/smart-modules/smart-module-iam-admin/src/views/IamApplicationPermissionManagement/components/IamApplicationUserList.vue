<script setup lang="ts">
import type { IamApplicationBindUserData } from '../IamApplicationPermissionManagementView.config';

import { onBeforeUnmount, watch } from 'vue';

import { useSmartTable, useVbenModal } from '@vben/common-ui';
import { $ct as t } from '@vben/locales';

import {
  createConfirm,
  successMessage,
  warnMessage,
} from '@smart/common/utils';

import {
  listApplicationUserApi,
  setBindUserUseYnApi,
  unBindUserApi,
} from '../IamApplicationPermissionManagementView.api';
import {
  getApplicationUserSearchFormSchema,
  getUserTableColumns,
  IamApplicationAccessPolicy,
} from '../IamApplicationPermissionManagementView.config';
import SsoApplicationBindUserModal from './IamApplicationBindUserModal.vue';

/** 用户访问控制仅按应用生效，目标租户不参与此面板的请求范围。 */
interface Props {
  activated: boolean;
  applicationId: number | string;
  accessPolicy?: IamApplicationAccessPolicy | null;
  signal: AbortSignal;
}
const props = defineProps<Props>();
// 父级通过 key 重建应用范围；异步确认始终使用创建时的应用和信号。
const applicationId = props.applicationId;
const signal = props.signal;
/** 绑定、移除及启停沿用后端已有的用户授权修改权限。 */
const updatePermission = 'iam:applicationUser:update';
let removeConfirm: ReturnType<typeof createConfirm> | undefined;

const [RenderSsoApplicationBindUserModal, bindUserModalApi] =
  useVbenModal<IamApplicationBindUserData>({
    connectedComponent: SsoApplicationBindUserModal,
  });

const [SmartTable, tableApi] = useSmartTable({
  id: 'sso_application_user_access_user_list',
  columns: getUserTableColumns(),
  height: 'auto',
  stripe: true,
  showOverflow: 'tooltip',
  rowConfig: {
    isHover: true,
    isCurrent: true,
  },
  customConfig: { storage: true },
  pagerConfig: true,
  checkboxConfig: true,
  useSearchForm: true,
  border: true,
  sortConfig: {
    remote: true,
    defaultSort: {
      field: 'user.seq',
      order: 'asc',
    },
  },
  searchFormConfig: {
    layout: 'inline',
    actionWrapperClass: 'gap-1',
    compact: true,
    schema: getApplicationUserSearchFormSchema(),
    commonConfig: {
      componentProps: {
        style: {
          maxWidth: '150px',
        },
      },
      labelWidth: 70,
      formItemClass: 'pb-2',
    },
    searchWithSymbol: true,
  },
  proxyConfig: {
    ajax: {
      query: async ({ ajaxParameter }) => {
        if (signal.aborted) {
          return {
            rows: [],
          };
        }
        return listApplicationUserApi(
          { ...ajaxParameter, applicationId },
          signal,
        );
      },
      useYn(rows: any[], useYn: boolean): Promise<any> {
        const userIdList = rows.map((item) => item.user.userId);
        return setBindUserUseYnApi(
          { userIdList, useYn, applicationId },
          signal,
        );
      },
    },
  },
  columnConfig: {
    resizable: true,
  },
  toolbarConfig: {
    refresh: true,
    custom: true,
    zoom: true,
    sizeSetting: true,
    showSearch: true,
    buttons: [
      {
        name: '绑定',
        auth: updatePermission,
        customRender: 'ant',
        props: {
          type: 'primary',
          preIcon: 'ant-design:plus-outlined',
          onClick: () => handleBindUser(),
        },
      },
      {
        name: '移除',
        auth: updatePermission,
        customRender: 'ant',
        props: {
          type: 'primary',
          danger: true,
          preIcon: 'ant-design:delete-outlined',
          onClick: () => handleRemoveUser(),
        },
      },
      {
        code: 'useYnTrue',
        auth: updatePermission,
      },
      {
        code: 'useYnFalse',
        auth: updatePermission,
      },
    ],
  },
});

/** 打开当前应用的绑定弹窗；未知访问策略时不猜测允许或拒绝策略。 */
const handleBindUser = () => {
  if (signal.aborted) {
    return;
  }
  if (
    props.accessPolicy !== IamApplicationAccessPolicy.PRIVATE &&
    props.accessPolicy !== IamApplicationAccessPolicy.PUBLIC
  ) {
    warnMessage('默认访问策略未配置，请先完善应用配置');
    return;
  }
  bindUserModalApi.setData({
    applicationId,
    accessPolicy: props.accessPolicy,
    signal,
  });
  bindUserModalApi.open();
};

/** 固定确认时的用户和应用，离开当前范围后禁止继续执行移除。 */
const handleRemoveUser = () => {
  if (signal.aborted) {
    return;
  }
  const selectedRows = tableApi.getGrid().getCheckboxRecords();
  if (selectedRows.length === 0) {
    warnMessage('请先选择要移除的用户');
    return;
  }
  const userIdList = selectedRows.map((item) => item.user.userId);
  removeConfirm = createConfirm({
    title: '确认移除选中用户吗？',
    onOk: async () => {
      if (signal.aborted) {
        return;
      }
      await unBindUserApi({ userIdList, applicationId }, signal);
      if (signal.aborted) {
        return;
      }
      successMessage(t('common.message.operationSucceeded'));
      tableApi.query();
    },
  });
};
/** 隐藏页签或切换应用时关闭临时操作，避免在不可见范围内继续提交。 */
function closeDialogs() {
  bindUserModalApi.close();
  removeConfirm?.destroy();
  removeConfirm = undefined;
}

watch(
  () => props.activated,
  (activated) => {
    if (!activated) closeDialogs();
  },
);
onBeforeUnmount(closeDialogs);
</script>

<template>
  <div class="application-user-container h-full">
    <SmartTable />
    <RenderSsoApplicationBindUserModal @bind-success="() => tableApi.query()" />
  </div>
</template>

<style scoped lang="less">
.application-user-container {
  :deep(.vxe-grid--layout-body-wrapper) {
    margin: 0 5px;
  }
}
</style>
