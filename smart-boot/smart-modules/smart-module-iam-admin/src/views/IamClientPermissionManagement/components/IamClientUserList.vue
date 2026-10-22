<script setup lang="ts">
import type { IamClientBindUserData } from '../IamClientPermissionManagementView.config';

import { onBeforeUnmount, watch } from 'vue';

import { useSmartTable, useVbenModal } from '@vben/common-ui';
import { $ct as t } from '@vben/locales';

import {
  createConfirm,
  successMessage,
  warnMessage,
} from '@smart/common/utils';

import {
  listClientUserApi,
  setBindUserUseYnApi,
  unBindUserApi,
} from '../IamClientPermissionManagementView.api';
import {
  getClientUserSearchFormSchema,
  getUserTableColumns,
  IamClientType,
} from '../IamClientPermissionManagementView.config';
import SsoClientBindUserModal from './IamClientBindUserModal.vue';

/** 用户访问控制仅按客户端生效，目标租户不参与此面板的请求范围。 */
interface Props {
  activated: boolean;
  clientId: number | string;
  clientType?: IamClientType | null;
  signal: AbortSignal;
}
const props = defineProps<Props>();
// 父级通过 key 重建客户端范围；异步确认始终使用创建时的客户端和信号。
const clientId = props.clientId;
const signal = props.signal;
/** 绑定、移除及启停沿用后端已有的用户授权修改权限。 */
const updatePermission = 'iam:clientUser:update';
let removeConfirm: ReturnType<typeof createConfirm> | undefined;

const [RenderSsoClientBindUserModal, bindUserModalApi] =
  useVbenModal<IamClientBindUserData>({
    connectedComponent: SsoClientBindUserModal,
  });

const [SmartTable, tableApi] = useSmartTable({
  id: 'sso_client_user_access_user_list',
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
      field: 'seq',
      order: 'asc',
    },
  },
  searchFormConfig: {
    layout: 'inline',
    actionWrapperClass: 'gap-1',
    compact: true,
    schema: getClientUserSearchFormSchema(),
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
        return listClientUserApi({ ...ajaxParameter, clientId }, signal);
      },
      useYn(rows: any[], useYn: boolean): Promise<any> {
        const userIdList = rows.map((item) => item.user.userId);
        return setBindUserUseYnApi({ userIdList, useYn, clientId }, signal);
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

/** 打开当前客户端的绑定弹窗；未知客户端类型时不猜测允许或拒绝策略。 */
const handleBindUser = () => {
  if (signal.aborted) {
    return;
  }
  if (
    props.clientType !== IamClientType.PRIVATE &&
    props.clientType !== IamClientType.PUBLIC
  ) {
    warnMessage('客户端类型未配置，请先完善客户端配置');
    return;
  }
  bindUserModalApi.setData({
    clientId,
    clientType: props.clientType,
    signal,
  });
  bindUserModalApi.open();
};

/** 固定确认时的用户和客户端，离开当前范围后禁止继续执行移除。 */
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
      await unBindUserApi({ userIdList, clientId }, signal);
      if (signal.aborted) {
        return;
      }
      successMessage(t('common.message.operationSucceeded'));
      tableApi.query();
    },
  });
};
/** 隐藏页签或切换客户端时关闭临时操作，避免在不可见范围内继续提交。 */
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
  <div class="client-user-container h-full">
    <SmartTable />
    <RenderSsoClientBindUserModal @bind-success="() => tableApi.query()" />
  </div>
</template>

<style scoped lang="less">
.client-user-container {
  :deep(.vxe-grid--layout-body-wrapper) {
    margin: 0 5px;
  }
}
</style>
