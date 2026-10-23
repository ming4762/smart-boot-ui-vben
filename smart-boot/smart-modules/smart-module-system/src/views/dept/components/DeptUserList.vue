<script setup lang="ts">
import { computed, watch } from 'vue';

import { useAccess } from '@vben/access';
import { useSmartTable, useVbenModal } from '@vben/common-ui';

import {
  createConfirm,
  successMessage,
  warnMessage,
} from '@smart/common/utils';

import { listUserApi, unbindUserApi } from '../SysDept.api';
import { getUserColumns, getUserSearchSchemas } from '../SysDept.conf';
import DeptUserBindModal from './DeptUserBindModal.vue';

/** 部门直属用户列表的查询范围。 */
interface Props {
  deptId?: number;
}

const props = defineProps<Props>();
const { hasAccessByAuth } = useAccess();
const [BindUserModal, bindUserModalApi] = useVbenModal({
  connectedComponent: DeptUserBindModal,
});

watch(
  () => props.deptId,
  () => {
    // 切换部门后清除旧选择，避免对新部门提交旧列表的用户。
    tableApi.getGrid().clearCheckboxRow();
    tableApi.query();
  },
);

const [SmartTable, tableApi] = useSmartTable({
  id: 'smart-sys-dept-user-list',
  customConfig: { storage: true },
  columns: getUserColumns(),
  stripe: true,
  height: 'auto',
  border: true,
  rowConfig: {
    isHover: true,
    keyField: 'userId',
  },
  columnConfig: {
    resizable: true,
  },
  pagerConfig: true,
  useSearchForm: true,
  checkboxConfig: true,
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
    schema: getUserSearchSchemas(),
    commonConfig: {
      componentProps: {
        // style: {
        //   maxWidth: '150px',
        // },
      },
      labelWidth: 60,
      formItemClass: 'pb-2',
    },
    searchWithSymbol: true,
  },
  showOverflow: 'tooltip',
  proxyConfig: {
    ajax: {
      query: async ({ ajaxParameter }) => {
        if (!props.deptId) {
          return {
            total: 0,
            records: [],
          };
        }
        const parameter = {
          ...ajaxParameter,
          deptIdList: [props.deptId],
          includeChildDept: false,
        };
        return listUserApi(parameter);
      },
    },
  },
  toolbarConfig: {
    refresh: true,
    resizable: true,
    custom: true,
    sizeSetting: true,
    zoom: true,
    buttons: [
      {
        name: '绑定用户',
        props: computed(() => ({
          type: 'primary',
          preIcon: 'ant-design:plus-outlined',
          disabled: !props.deptId || !hasAccessByAuth('sys:dept:update'),
          onClick: handleBindUser,
        })),
        customRender: 'ant',
      },
      {
        name: '取消绑定',
        props: computed(() => ({
          type: 'primary',
          danger: true,
          preIcon: 'ant-design:delete-outlined',
          disabled: !props.deptId || !hasAccessByAuth('sys:dept:update'),
          onClick: handleUnbindUser,
        })),
        customRender: 'ant',
      },
    ],
  },
});

/** 打开绑定弹窗，并固定此次操作的部门。 */
function handleBindUser() {
  if (!props.deptId) {
    warnMessage('请先选择部门');
    return;
  }
  bindUserModalApi.setData({ deptId: props.deptId });
  bindUserModalApi.open();
}

/** 确认后解除选中用户与当前部门的关系，保留用户及其他部门关系。 */
function handleUnbindUser() {
  const deptId = props.deptId;
  if (!deptId) {
    warnMessage('请先选择部门');
    return;
  }
  const records = tableApi.getGrid().getCheckboxRecords();
  if (records.length === 0) {
    warnMessage('请选择要取消绑定的用户');
    return;
  }
  const userIdList = records.map((item) => item.userId);
  createConfirm({
    title: '确认取消绑定选中用户吗？',
    onOk: async () => {
      // 使用打开确认框时的部门，避免切换部门导致解绑目标变化。
      await unbindUserApi(deptId, userIdList);
      successMessage('取消绑定成功');
      tableApi.getGrid().clearCheckboxRow();
      await tableApi.query();
    },
  });
}
</script>

<template>
  <div class="smart-table-padding user-table-container h-full">
    <SmartTable />
    <BindUserModal @operation-success="tableApi.query()" />
  </div>
</template>

<style scoped>
.user-table-container {
  background: hsl(var(--background-deep));

  :deep(.smart-table) {
    padding-top: 0 !important;
  }
}
</style>
