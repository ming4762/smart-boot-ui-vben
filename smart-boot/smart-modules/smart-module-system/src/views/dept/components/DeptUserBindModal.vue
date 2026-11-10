<script setup lang="ts">
/** 为部门增量绑定当前租户用户，失败时保留弹窗供重试。 */
import { ref } from 'vue';

import { useSmartTable, useVbenModal } from '@vben/common-ui';

import { successMessage, warnMessage } from '@smart/common/utils';

import { bindUserApi, listUserApi } from '../SysDept.api';
import { getUserColumns, getUserSearchSchemas } from '../SysDept.conf';

/** 弹窗打开时固定的部门，提交时不跟随外部树选择变化。 */
interface ModalData {
  deptId: number;
}

const emit = defineEmits<{ operationSuccess: [] }>();
const deptId = ref<number>();

const [Modal, modalApi] = useVbenModal<ModalData>({
  title: '绑定用户',
  draggable: true,
  async onOpened() {
    deptId.value = modalApi.getData()?.deptId;
    tableApi.getGrid().clearCheckboxRow();
    await tableApi.query();
  },
  async onConfirm() {
    const targetDeptId = deptId.value;
    if (!targetDeptId) {
      warnMessage('请先选择部门');
      return;
    }
    const records = tableApi.getGrid().getCheckboxRecords();
    if (records.length === 0) {
      warnMessage('请选择要绑定的用户');
      return;
    }
    modalApi.lock();
    try {
      await bindUserApi(
        targetDeptId,
        records.map((item) => item.userId),
      );
      successMessage('绑定成功');
      modalApi.close();
      emit('operationSuccess');
    } finally {
      modalApi.unlock();
    }
  },
});

const [SmartTable, tableApi] = useSmartTable({
  id: 'smart-sys-dept-user-bind-list',
  customConfig: { storage: true },
  columns: getUserColumns(),
  height: 'auto',
  border: true,
  stripe: true,
  rowConfig: { isHover: true, keyField: 'userId' },
  checkboxConfig: { rowTrigger: 'multiple', highlight: true },
  pagerConfig: true,
  useSearchForm: true,
  searchFormConfig: {
    layout: 'inline',
    compact: true,
    actionWrapperClass: 'gap-1',
    commonConfig: { labelWidth: 60 },
    searchWithSymbol: true,
    schema: getUserSearchSchemas(),
    separator: false,
  },
  proxyConfig: {
    autoLoad: false,
    ajax: {
      query: ({ ajaxParameter }) =>
        listUserApi({
          ...ajaxParameter,
          useYn: true,
          // 平台租户默认可查询全局用户；部门只能绑定当前租户已关联的用户。
          parameter: { ...ajaxParameter?.parameter, LIST_FILTER_TENANT: true },
        }),
    },
  },
});
</script>

<template>
  <Modal class="h-[600px] w-[950px]">
    <SmartTable />
  </Modal>
</template>
