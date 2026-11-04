<script setup lang="ts">
/** 工作台入口协调待办、已办、我的发起与共享详情，不自行维护列表状态。 */
import type { BpmId } from '../../types/bpm';
import type { BpmWorkbenchTab } from './BpmWorkbenchView.config';

import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { globalShareState, useVbenModal } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { Tabs } from 'antdv-next';

import BpmInstanceDetail from '../instance/BpmInstanceDetail.vue';
import { tabs } from './BpmWorkbenchView.config';
import BpmWorkbenchList from './components/BpmWorkbenchList.vue';

const route = useRoute();
const tab = ref<BpmWorkbenchTab>('todo');
const tabItems = computed(() =>
  tabs.map((key) => ({ key, label: $t(`bpm.workbenchPage.tabs.${key}`) })),
);
const list = ref<InstanceType<typeof BpmWorkbenchList>>();
const selected = ref<BpmId>();
const [DetailModal, detailModal] = useVbenModal({
  class: 'w-[1200px] max-w-[95vw]',
  footer: false,
  destroyOnClose: true,
  onOpenChange: (open) => {
    if (!open) {
      selected.value = undefined;
    }
  },
});

/** 按需挂载共享详情，关闭后再打开同一实例时读取最新状态和办理能力。 */
function openDetail(id: BpmId): void {
  selected.value = id;
  detailModal.open();
}

// 通知入口只接收单值字符串；ID 合法性及读取权限由共享详情和现有 API 校验。
watch(
  () => route.query.processInstanceId,
  (id) => {
    if (id === undefined) {
      detailModal.close();
      return;
    }
    if (typeof id !== 'string' || !id) {
      detailModal.close();
      globalShareState
        .getMessage()
        .error?.($t('bpm.workbenchPage.invalidLocation'));
      return;
    }
    openDetail(id);
  },
  { immediate: true },
);
</script>

<template>
  <div class="page-container flex h-full min-h-0 flex-col">
    <Tabs
      :active-key="tab"
      :items="tabItems"
      class="min-h-0 flex-1 bg-background"
      :styles="{
        header: { paddingInline: '12px', marginBottom: 0 },
        body: { height: '100%', minHeight: 0 },
        content: { height: '100%' },
      }"
      destroy-on-hidden
      @update:active-key="tab = $event as BpmWorkbenchTab"
    >
      <template #contentRender="{ item }">
        <!-- 仅挂载当前页签，切换时重置筛选和页码，不请求未打开的列表。 -->
        <BpmWorkbenchList
          v-if="item.key === tab"
          :key="tab"
          ref="list"
          :tab="tab"
          class="h-full min-h-0"
          @detail="openDetail"
        />
      </template>
    </Tabs>
    <DetailModal :title="$t('bpm.instancePage.detail')">
      <BpmInstanceDetail
        v-if="selected"
        :key="selected"
        workbench
        :process-instance-id="selected"
        @changed="list?.reload()"
      />
    </DetailModal>
  </div>
</template>
