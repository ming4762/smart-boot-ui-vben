<script setup lang="ts">
import type { NotificationScene } from './SmartNotificationSceneListView.types';

import { ref } from 'vue';

import { ResizableLayout } from '@vben/common-ui';

import SmartNotificationSceneChannelTable from './components/SmartNotificationSceneChannelTable.vue';
import SmartNotificationSceneTable from './components/SmartNotificationSceneTable.vue';

/** 复用参数管理页的上下分区，主页面只维护当前场景和表格联动。 */
defineOptions({ name: 'SmartNotificationSceneList' });

const selectedScene = ref<NotificationScene>();

/** 接收场景列表的当前行，查询或翻页清空后恢复下方提示。 */
function handleChange(scene: NotificationScene | undefined) {
  selectedScene.value = scene;
}
</script>

<template>
  <div class="page-container h-full">
    <ResizableLayout
      class="h-full"
      direction="vertical"
      divider-size="5px"
      :first-size="70"
      resize-mode="preview"
      resizable
      show-divider
    >
      <template #first>
        <SmartNotificationSceneTable class="h-full" @change="handleChange" />
      </template>
      <template #second>
        <section class="bg-background flex h-full min-h-0 flex-col">
          <SmartNotificationSceneChannelTable
            v-if="selectedScene"
            :key="selectedScene.id"
            :scene="selectedScene"
            class="min-h-0 flex-1"
          />
          <div
            v-else
            class="text-muted-foreground flex flex-1 items-center justify-center"
          >
            请选择通知场景
          </div>
        </section>
      </template>
    </ResizableLayout>
  </div>
</template>
