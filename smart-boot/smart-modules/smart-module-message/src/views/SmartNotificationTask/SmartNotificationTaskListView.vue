<script setup lang="ts">
import type { SmartTableActionItem } from '@vben/common-ui';

import type { NotificationTask } from './SmartNotificationTaskListView.types';

import {
  SmartVxeTableAction,
  useSmartTable,
  useVbenDrawer,
} from '@vben/common-ui';
import { useSizeSetting } from '@vben/hooks';

import SmartNotificationTaskDetailDrawer from './components/SmartNotificationTaskDetailDrawer.vue';
import { listTasksApi } from './SmartNotificationTaskListView.api';
import {
  getTaskColumns,
  getTaskSearchSchemas,
  NotificationPermission,
} from './SmartNotificationTaskListView.config';

/** 查询已受理任务；状态筛选匹配任一投递明细，租户可见范围由服务端确定。 */
defineOptions({ name: 'SmartNotificationTaskList' });
const { getTableSize } = useSizeSetting();
const [DetailDrawer, detailDrawerApi] = useVbenDrawer({
  connectedComponent: SmartNotificationTaskDetailDrawer,
});
const [SmartTable] = useSmartTable({
  id: 'smart-notification-task',
  customConfig: { storage: true },
  columns: getTaskColumns(),
  height: 'auto',
  border: true,
  stripe: true,
  showOverflow: 'tooltip',
  pagerConfig: true,
  rowConfig: { keyField: 'id', isHover: true },
  columnConfig: { resizable: true },
  sortConfig: {
    remote: true,
    defaultSort: { field: 'createTime', order: 'desc' },
  },
  useSearchForm: true,
  searchFormConfig: {
    layout: 'inline',
    compact: true,
    searchWithSymbol: true,
    schema: getTaskSearchSchemas(),
    commonConfig: {
      labelWidth: 80,
      formItemClass: 'pb-2',
      componentProps: { style: { maxWidth: '220px' } },
    },
  },
  proxyConfig: {
    ajax: { query: ({ ajaxParameter }) => listTasksApi(ajaxParameter ?? {}) },
  },
  toolbarConfig: { refresh: true, zoom: true, sizeSetting: true, custom: true },
});

/** 打开按权限查询的详情，不将列表行当作完整任务快照。 */
function getActions(row: NotificationTask): SmartTableActionItem[] {
  return [
    {
      label: '详情',
      auth: NotificationPermission.taskQuery,
      onClick: () => {
        detailDrawerApi.setData({ id: row.id });
        detailDrawerApi.open();
      },
    },
  ];
}
</script>

<template>
  <div class="smart-table-padding page-container h-full">
    <SmartTable :size="getTableSize as never">
      <template #table-operation="{ row }">
        <SmartVxeTableAction :actions="getActions(row)" />
      </template>
    </SmartTable>
    <DetailDrawer />
  </div>
</template>
