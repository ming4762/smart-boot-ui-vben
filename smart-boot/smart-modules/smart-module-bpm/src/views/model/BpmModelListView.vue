<script setup lang="ts">
/** 模型管理入口只协调分类树、列表筛选和可调整的左右布局。 */
import type { BpmCategory, BpmId } from '../../types/bpm';

import { onMounted, ref } from 'vue';

import { Loading, ResizableLayout } from '@vben/common-ui';
import { useAccessStore } from '@vben/stores';

import { BPM_PERMISSIONS } from '../../permissions';
import { listBpmCategoriesApi } from '../category/BpmCategoryListView.api';
import BpmModelList from './components/BpmModelList.vue';
import BpmModelTree from './components/BpmModelTree.vue';

const accessStore = useAccessStore();
const categories = ref<BpmCategory[]>([]);
const categoriesLoading = ref(true);
const categoryId = ref<BpmId>();

/** 分类查询结束后再展示完整树，避免先展示空根节点再刷新；模型列表独立加载。 */
async function loadCategories(): Promise<void> {
  try {
    if (accessStore.accessCodes.includes(BPM_PERMISSIONS.category.list)) {
      categories.value = await listBpmCategoriesApi();
    }
  } catch {
    // 查询错误由统一请求客户端提示，模型列表仍可独立查询。
  } finally {
    categoriesLoading.value = false;
  }
}
onMounted(loadCategories);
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
      <Loading
        class="h-full bg-background"
        :spinning="categoriesLoading"
        :aria-busy="categoriesLoading"
      >
        <BpmModelTree
          v-if="!categoriesLoading"
          v-model="categoryId"
          :categories="categories"
          class="h-full overflow-auto p-2"
        />
      </Loading>
    </template>
    <template #second>
      <BpmModelList :category-id="categoryId" :categories="categories" />
    </template>
  </ResizableLayout>
</template>
