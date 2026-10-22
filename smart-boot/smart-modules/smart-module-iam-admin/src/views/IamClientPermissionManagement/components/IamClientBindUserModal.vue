<script setup lang="ts">
import type { IamClientBindUserData } from '../IamClientPermissionManagementView.config';

import { onBeforeUnmount, ref, unref } from 'vue';

import { useSmartTable, useVbenForm, useVbenModal } from '@vben/common-ui';
import { $ct as t } from '@vben/locales';

import { successMessage, warnMessage } from '@smart/common/utils';

import {
  bindUserApi,
  listUnBindUserApi,
} from '../IamClientPermissionManagementView.api';
import {
  getBindModelFormSchema,
  getBindModelUserTableColumns,
  IamClientType,
} from '../IamClientPermissionManagementView.config';

const emit = defineEmits(['bindSuccess']);

const clientIdRef = ref<number | string | undefined>();

/** 每次打开创建独立请求范围，关闭弹窗或切换客户端后使旧提交失效。 */
let controller: AbortController | undefined;
let scopeSignal: AbortSignal | undefined;
onBeforeUnmount(() => controller?.abort());

/** 公开客户端默认维护拒绝名单，私有客户端默认维护允许名单。 */
const clientTypeAccessStrategyMap: Record<IamClientType, 'ALLOW' | 'DENY'> = {
  [IamClientType.PUBLIC]: 'DENY',
  [IamClientType.PRIVATE]: 'ALLOW',
};

const [Modal, modalApi] = useVbenModal<IamClientBindUserData>({
  title: '绑定用户',
  draggable: true,
  onOpenChange(isOpen) {
    if (!isOpen) controller?.abort();
  },
  onOpened() {
    const data = modalApi.getData();
    controller?.abort();
    if (!data || data.signal.aborted) return;
    controller = new AbortController();
    scopeSignal = AbortSignal.any([controller.signal, data.signal]);
    modalApi.setState({ confirmLoading: false });
    clientIdRef.value = data.clientId;
    tableApi.getGrid().clearCheckboxRow();
    formApi.setValues({
      accessStrategy: data.clientType
        ? clientTypeAccessStrategyMap[data.clientType]
        : undefined,
      useYn: true,
    });
    tableApi.query();
  },
  async onConfirm() {
    // 校验和请求之间可能发生客户端切换，必须使用打开弹窗时的快照。
    const data = modalApi.getData();
    const signal = scopeSignal;
    if (!data || !signal || signal.aborted) return;
    const selectedRows = tableApi.getGrid().getCheckboxRecords();
    if (selectedRows.length === 0) {
      warnMessage('请选择要绑定的用户');
      return;
    }
    const userIds = selectedRows.map((item) => item.userId);
    modalApi.setState({ confirmLoading: true });
    try {
      const { valid } = await formApi.validate();
      if (!valid || signal.aborted) return;
      const values = await formApi.getValues();
      if (signal.aborted) return;
      await bindUserApi(
        { ...values, clientId: data.clientId, userIdList: userIds },
        signal,
      );
      if (signal.aborted) return;
      successMessage(t('common.message.operationSucceeded'));
      modalApi.close();
      emit('bindSuccess');
    } finally {
      // 已重新打开的弹窗拥有新的提交状态，旧请求不能覆盖它。
      if (scopeSignal === signal) {
        modalApi.setState({ confirmLoading: false });
      }
    }
  },
});

const [Form, formApi] = useVbenForm({
  schema: getBindModelFormSchema(),
  // layout: 'inline',
  wrapperClass: 'grid-cols-2',
  commonConfig: {
    colon: true,
    componentProps: {
      size: 'small',
    },
  },
  showDefaultActions: false,
  compact: true,
});

const [Table, tableApi] = useSmartTable({
  columns: getBindModelUserTableColumns(),
  height: 'auto',
  stripe: true,
  border: true,
  rowConfig: {
    isHover: true,
    isCurrent: true,
    keyField: 'userId',
  },
  showOverflow: 'tooltip',
  customConfig: { storage: true },
  pagerConfig: true,
  checkboxConfig: {
    rowTrigger: 'multiple',
    highlight: true,
  },
  useSearchForm: true,
  searchFormConfig: {
    layout: 'inline',
    compact: true,
    separator: false,
    searchWithSymbol: true,
    actionWrapperClass: 'gap-1',
    commonConfig: {
      labelWidth: 70,
    },
    schema: [
      {
        fieldName: 'username',
        label: '用户名',
        searchSymbol: 'like',
        component: 'Input',
      },
      {
        fieldName: 'fullName',
        label: '姓名',
        searchSymbol: 'like',
        component: 'Input',
      },
    ],
  },
  proxyConfig: {
    autoLoad: false,
    ajax: {
      async query({ ajaxParameter }) {
        const clientId = unref(clientIdRef);
        const signal = scopeSignal;
        if (!clientId || !signal || signal.aborted) {
          return { rows: [] };
        }
        return await listUnBindUserApi(
          { ...ajaxParameter, id: clientId },
          signal,
        );
      },
    },
  },
});
</script>

<template>
  <Modal class="h-[600px] w-[950px]">
    <Form />
    <div class="split"></div>
    <div class="table-container">
      <Table />
    </div>
  </Modal>
</template>

<style scoped>
.split {
  height: 3px;
  background: hsl(var(--background-deep));
}

.table-container {
  height: calc(100% - 38px);
}
</style>
