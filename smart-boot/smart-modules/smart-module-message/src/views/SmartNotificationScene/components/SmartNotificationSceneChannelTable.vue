<script setup lang="ts">
import type { SmartTableActionItem } from '@vben/common-ui';

import type {
  NotificationChannelOption,
  NotificationScene,
  NotificationSceneChannel,
  NotificationTemplateOption,
} from '../SmartNotificationSceneListView.types';

import { ref } from 'vue';

import { SmartVxeTableAction, useSmartTable } from '@vben/common-ui';
import { useSizeSetting } from '@vben/hooks';

import { listApi as listMessageTemplatesApi } from '../../MessageTemplate/SmartMessageTemplateListView.api';
import {
  deleteSceneChannelApi,
  getSceneChannelApi,
  listChannelOptionsApi,
  listSceneChannelsApi,
  saveSceneChannelApi,
  setChannelUseYnApi,
} from '../SmartNotificationSceneListView.api';
import {
  getChannelColumns,
  getChannelFormSchemas,
  NotificationPermission,
} from '../SmartNotificationSceneListView.config';

/** 维护指定平台场景的通道绑定；修改配置只影响后续受理的通知。 */
const props = defineProps<{ scene: NotificationScene }>();
const channelOptions = ref<NotificationChannelOption[]>([]);
const templateOptions = ref<NotificationTemplateOption[]>([]);
const { getTableSize } = useSizeSetting();

const [SmartTable, tableApi] = useSmartTable({
  id: 'smart-notification-scene-channel',
  customConfig: { storage: true },
  columns: getChannelColumns(),
  height: 'auto',
  border: true,
  stripe: true,
  showOverflow: 'tooltip',
  checkboxConfig: true,
  useSearchForm: false,
  pagerConfig: true,
  rowConfig: { keyField: 'id', isHover: true },
  columnConfig: { resizable: true },
  addEditConfig: {
    modalConfig: { class: 'w-[850px]' },
    formConfig: {
      schema: getChannelFormSchemas(channelOptions, templateOptions),
      commonConfig: {
        labelWidth: 120,
      },
    },
  },
  proxyConfig: {
    ajax: {
      query: async ({ ajaxParameter }) => {
        const [channels, templates] = await Promise.all([
          listChannelOptionsApi(),
          listMessageTemplatesApi({ parameter: { 'useYn@=': true } }),
        ]);
        channelOptions.value = channels;
        templateOptions.value = templates.map(
          (template: {
            id: NotificationTemplateOption['value'];
            templateName: string;
            templateCode: string;
          }) => ({
            value: template.id,
            label: `${template.templateName} (${template.templateCode})`,
          }),
        );
        return listSceneChannelsApi({
          ...ajaxParameter,
          parameter: {
            ...ajaxParameter?.parameter,
            'sceneId@=': props.scene.id,
          },
        });
      },
      getById: ({ id }) => getSceneChannelApi(id),
      save: ({ body: { insertRecords, updateRecords } }) =>
        saveSceneChannelApi({
          ...(insertRecords[0] ?? updateRecords[0]),
          sceneId: props.scene.id,
        }),
      delete: ({ body: { removeRecords } }) =>
        Promise.all(removeRecords.map((row) => deleteSceneChannelApi(row.id))),
      useYn: setChannelUseYnApi,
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

/** 绑定操作只修改配置，不删除历史通知；删除按钮沿用表格的确认流程。 */
function getActions(row: NotificationSceneChannel): SmartTableActionItem[] {
  return [
    {
      code: 'edit',
      auth: NotificationPermission.sceneSave,
      onClick: () => tableApi.editByRowModal(row),
    },
    {
      code: 'delete',
      auth: NotificationPermission.sceneDelete,
      onClick: () => tableApi.deleteByRow(row),
    },
  ];
}
</script>

<template>
  <SmartTable class="smart-table-padding" :size="getTableSize as never">
    <template #table-channel="{ row }">
      {{
        channelOptions.find(
          (option) => String(option.value) === String(row.channelId),
        )?.label ?? row.channelId
      }}
    </template>
    <template #table-template="{ row }">
      {{
        templateOptions.find(
          (option) => String(option.value) === String(row.templateId),
        )?.label ?? row.templateId
      }}
    </template>
    <template #table-operation="{ row }">
      <SmartVxeTableAction :actions="getActions(row)" />
    </template>
  </SmartTable>
</template>
