<script setup lang="ts">
import type { SmartTableActionItem } from '@vben/common-ui';

import type { NotificationScene } from '../SmartNotificationSceneListView.types';

import { SmartVxeTableAction, useSmartTable } from '@vben/common-ui';
import { useSizeSetting } from '@vben/hooks';

import {
  getSceneApi,
  listScenesApi,
  saveSceneApi,
  setSceneUseYnApi,
} from '../SmartNotificationSceneListView.api';
import {
  getSceneColumns,
  getSceneFormSchemas,
  getSceneSearchSchemas,
  NotificationPermission,
} from '../SmartNotificationSceneListView.config';

/** 通知场景列表，通过 change 事件向父页面传递当前场景。 */
const emit = defineEmits<{ change: [scene: NotificationScene | undefined] }>();

const { getTableSize } = useSizeSetting();
const [SmartTable, tableApi] = useSmartTable({
  id: 'smart-notification-scene',
  customConfig: { storage: true },
  columns: getSceneColumns(),
  height: 'auto',
  border: true,
  stripe: true,
  showOverflow: 'tooltip',
  checkboxConfig: true,
  pagerConfig: true,
  rowConfig: { keyField: 'id', isHover: true, isCurrent: true },
  rowStyle: { cursor: 'pointer' },
  columnConfig: { resizable: true },
  sortConfig: { remote: true },
  useSearchForm: true,
  searchFormConfig: {
    layout: 'inline',
    compact: true,
    searchWithSymbol: true,
    schema: getSceneSearchSchemas(),
    commonConfig: {
      labelWidth: 80,
      formItemClass: 'pb-2',
      componentProps: { style: { maxWidth: '200px' } },
    },
  },
  addEditConfig: {
    modalConfig: { class: 'w-[700px]' },
    formConfig: { schema: getSceneFormSchemas() },
  },
  proxyConfig: {
    ajax: {
      query: ({ ajaxParameter, $grid }) => {
        // 查询或翻页后清空当前场景，避免下方继续显示上一批数据的配置。
        emit('change', undefined);
        $grid?.clearCurrentRow();
        return listScenesApi(ajaxParameter ?? {});
      },
      getById: ({ id }) => getSceneApi(id),
      save: ({ body: { insertRecords, updateRecords } }) =>
        saveSceneApi(insertRecords[0] ?? updateRecords[0]),
      useYn: setSceneUseYnApi,
    },
  },
  toolbarConfig: {
    refresh: true,
    zoom: true,
    sizeSetting: true,
    custom: true,
    buttons: [
      { code: 'ModalAdd', auth: NotificationPermission.sceneSave },
      { code: 'useYnTrue', auth: NotificationPermission.sceneSave },
      { code: 'useYnFalse', auth: NotificationPermission.sceneSave },
    ],
  },
});

/** 选择上方场景后展示其通道配置；清空选中时恢复提示。 */
function handleCurrentChange({ row }: { row?: NotificationScene | null }) {
  emit('change', row ?? undefined);
}

/** 为场景生成编辑入口，按钮权限与后端一致。 */
function getActions(row: NotificationScene): SmartTableActionItem[] {
  return [
    {
      code: 'edit',
      auth: NotificationPermission.sceneSave,
      onClick: () => tableApi.editByRowModal(row),
    },
  ];
}
</script>

<template>
  <SmartTable
    class="smart-table-padding"
    :size="getTableSize as never"
    @current-change="handleCurrentChange"
  >
    <template #table-operation="{ row }">
      <SmartVxeTableAction :actions="getActions(row)" />
    </template>
  </SmartTable>
</template>
