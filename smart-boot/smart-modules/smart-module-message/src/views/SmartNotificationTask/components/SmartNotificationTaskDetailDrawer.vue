<script setup lang="ts">
import type { DescriptionsItemType } from 'antdv-next';

import type { SmartTableActionItem } from '@vben/common-ui';

import type {
  NotificationDelivery,
  NotificationId,
  NotificationTaskDetail,
} from '../SmartNotificationTaskListView.types';

import { computed, ref } from 'vue';

import {
  SmartVxeTableAction,
  useSmartTable,
  useVbenDrawer,
} from '@vben/common-ui';
import { useSizeSetting } from '@vben/hooks';
import { formatDateTime } from '@vben/utils';

import { Button, Descriptions, Tag } from 'antdv-next';

import {
  getTaskDetailApi,
  retryDeliveryApi,
} from '../SmartNotificationTaskListView.api';
import {
  deliveryStatusOptions,
  getDeliveryColumns,
  NotificationPermission,
} from '../SmartNotificationTaskListView.config';

/** 只展示任务元数据与最近投递结果，不读取或显示包含新密码的模板参数。 */
const detail = ref<NotificationTaskDetail>();
const retrying = ref<NotificationId>();
const { getTableSize } = useSizeSetting();

/** 刷新本次打开的任务，切换或关闭抽屉后丢弃旧请求结果。 */
async function refreshDetail() {
  const id = drawerApi.getData()?.id;
  if (!id) {
    return;
  }
  const result = await getTaskDetailApi(id);
  if (drawerApi.getData()?.id === id && drawerApi.store.state.isOpen) {
    detail.value = result;
  }
}

const [Drawer, drawerApi] = useVbenDrawer<{ id: NotificationId }>({
  class: 'w-[1300px]',
  footer: false,
  onOpenChange: async (open) => {
    detail.value = undefined;
    if (!open) {
      return;
    }
    try {
      drawerApi.setState({ loading: true });
      await refreshDetail();
    } finally {
      drawerApi.setState({ loading: false });
    }
  },
});

const [SmartTable] = useSmartTable({
  id: 'smart-notification-delivery',
  customConfig: { storage: true },
  columns: getDeliveryColumns(),
  height: 440,
  border: true,
  stripe: true,
  showOverflow: 'tooltip',
  rowConfig: { keyField: 'id', isHover: true },
  columnConfig: { resizable: true },
});

const descriptionItems = computed<DescriptionsItemType[]>(() => [
  { label: '任务 ID', content: detail.value?.id ?? '-' },
  { label: '事件 ID', content: detail.value?.eventId ?? '-' },
  { label: '来源应用', content: detail.value?.sourceSystem ?? '-' },
  { label: '场景编码', content: detail.value?.sceneCode ?? '-' },
  {
    label: '作用域',
    content: detail.value?.scope === 'PLATFORM' ? '平台' : '租户',
  },
  { label: '归属 ID', content: detail.value?.tenantId ?? '-' },
  { label: '业务类型', content: detail.value?.businessType ?? '-' },
  { label: '业务 ID', content: detail.value?.businessId ?? '-' },
  {
    label: '事件时间',
    content: formatDateTime(detail.value?.occurredAt) || '-',
  },
  {
    label: '受理时间',
    content: formatDateTime(detail.value?.createTime) || '-',
  },
]);

/** 仅明确失败记录显示重试，提交期间禁止重复操作；服务端再次校验权限和最新状态。 */
function getActions(row: NotificationDelivery): SmartTableActionItem[] {
  return [
    {
      label: '重试',
      auth: NotificationPermission.taskRetry,
      ifShow: row.status === 'FAILED',
      disabled: retrying.value !== undefined,
      popConfirm: {
        title: '沿用原模板和参数快照重新开始一轮投递？',
        confirm: async () => {
          retrying.value = row.id;
          try {
            await retryDeliveryApi(row.id);
            await refreshDetail();
          } finally {
            retrying.value = undefined;
          }
        },
      },
    },
  ];
}
</script>

<template>
  <Drawer title="通知任务详情">
    <div class="space-y-4">
      <Descriptions
        :items="descriptionItems"
        :column="2"
        bordered
        size="small"
      />
      <div class="flex items-center justify-between gap-3">
        <p class="text-muted-foreground text-sm">
          渠道已受理不代表送达。执行中和待核验记录需人工核验；重试使用原模板及参数，尝试次数重新计数。
        </p>
        <Button @click="refreshDetail">刷新结果</Button>
      </div>
      <SmartTable
        :size="getTableSize as never"
        :data="detail?.deliveries ?? []"
      >
        <template #table-status="{ row }">
          <Tag
            :color="
              row.status === 'FAILED'
                ? 'error'
                : row.status === 'ACCEPTED'
                  ? 'success'
                  : 'default'
            "
          >
            {{
              deliveryStatusOptions.find(
                (option) => option.value === row.status,
              )?.label ?? row.status
            }}
          </Tag>
        </template>
        <template #table-operation="{ row }">
          <SmartVxeTableAction :actions="getActions(row)" />
        </template>
      </SmartTable>
    </div>
  </Drawer>
</template>
