<script setup lang="ts">
/** 分类管理统一维护两种用途，复用同一分类树表和现有权限。 */
import type { BpmCategoryType } from '../../types/bpm';

import { computed, ref } from 'vue';

import { $t } from '@vben/locales';

import { Tabs } from 'antdv-next';

import BpmCategoryTable from './BpmCategoryTable.vue';

const categoryType = ref<BpmCategoryType>('TEMPLATE');
const tabItems = computed(() => [
  { key: 'TEMPLATE', label: $t('bpm.categoryPage.template') },
  {
    key: 'PROCESS_DEFINITION',
    label: $t('bpm.categoryPage.processDefinition'),
  },
]);
</script>

<template>
  <div class="page-container flex h-full min-h-0 flex-col">
    <Tabs
      :active-key="categoryType"
      :items="tabItems"
      class="min-h-0 flex-1 bg-background"
      :styles="{
        header: { paddingInline: '12px', marginBottom: 0 },
        body: { height: '100%', minHeight: 0 },
        content: { height: '100%' },
      }"
      :destroy-on-hidden="false"
      @update:active-key="categoryType = $event as BpmCategoryType"
    >
      <template #contentRender="{ item }">
        <!-- 页签首次打开时挂载，之后保留各自表格和数据，切换不重复查询。 -->
        <BpmCategoryTable
          :key="item.key"
          :category-type="item.key as BpmCategoryType"
        />
      </template>
    </Tabs>
  </div>
</template>
