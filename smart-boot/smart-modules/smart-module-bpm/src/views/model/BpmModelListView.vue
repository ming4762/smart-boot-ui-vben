<script setup lang="ts">
/** 模型管理入口只协调分类树、列表筛选和可调整的左右布局。 */
import type { BpmCategory, BpmId } from '../../types/bpm';

import { ref } from 'vue';

import { ResizableLayout } from '@vben/common-ui';

import BpmCategoryTree from '../../components/BpmCategoryTree.vue';
import BpmModelList from './components/BpmModelList.vue';

const categories = ref<BpmCategory[]>([]);
const categoryId = ref<BpmId>();
</script>

<template>
  <ResizableLayout
    class="page-container h-full"
    direction="horizontal"
    divider-size="5px"
    :first-size="240"
    :first-min-size="180"
    size-unit="px"
    resize-mode="preview"
    resizable
    show-divider
  >
    <template #first>
      <BpmCategoryTree
        v-model="categoryId"
        category-type="PROCESS_DEFINITION"
        class="h-full overflow-auto bg-background p-2"
        @loaded="categories = $event"
      />
    </template>
    <template #second>
      <BpmModelList :category-id="categoryId" :categories="categories" />
    </template>
  </ResizableLayout>
</template>
