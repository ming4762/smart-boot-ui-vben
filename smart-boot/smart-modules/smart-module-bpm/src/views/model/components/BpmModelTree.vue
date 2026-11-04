<script setup lang="ts">
/** 分类树只负责展示和选择，不在模型页面增加分类维护操作。 */
import type { BpmCategory, BpmId } from '../../../types/bpm';

import { computed, ref } from 'vue';

import { Tree, VbenInput } from '@vben/common-ui';
import { $t } from '@vben/locales';

/** 分类树节点沿用字符串 ID，根节点 0 表示查询全部流程。 */
interface CategoryNode {
  value: BpmId;
  parentId: BpmId;
  label: string;
  code: string;
  children: CategoryNode[];
}

/** 分类由入口加载，同时供右侧列表显示名称。 */
interface Props {
  categories: BpmCategory[];
}

const props = defineProps<Props>();
const categoryId = defineModel<BpmId>();
const searchValue = ref('');
const keyword = computed(() => searchValue.value.trim().toLowerCase());

// 保留后端分类排序，不转换 ID，平铺数据只在此处组装为树。
const treeData = computed(() => {
  const nodes = new Map<BpmId, CategoryNode>(
    props.categories.map((row) => [
      row.id,
      {
        value: row.id,
        parentId: row.parentId,
        label: row.categoryName,
        code: row.categoryCode,
        children: [],
      },
    ]),
  );
  const root: CategoryNode = {
    value: '0',
    parentId: '0',
    label: $t('bpm.modelPage.allProcesses'),
    code: '',
    children: [],
  };
  for (const node of nodes.values()) {
    const parent = nodes.get(node.parentId) ?? root;
    parent.children.push(node);
  }
  return [root];
});

/** 搜索编码或名称，保留命中节点的祖先路径，不展示无关子分类。 */
function filterCategories(nodes: CategoryNode[]): CategoryNode[] {
  return nodes.flatMap((node) => {
    const children = filterCategories(node.children);
    const matched = `${node.code} ${node.label}`
      .toLowerCase()
      .includes(keyword.value);
    return matched || children.length > 0 ? [{ ...node, children }] : [];
  });
}

const visibleTree = computed(() => {
  const root = treeData.value[0];
  return root ? [{ ...root, children: filterCategories(root.children) }] : [];
});

/** 全部流程不传分类条件；其余节点仅筛选当前分类，不隐式包含子分类。 */
function selectCategory(item: { value: CategoryNode }): void {
  categoryId.value = item.value.value === '0' ? undefined : item.value.value;
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <VbenInput
      v-model="searchValue"
      type="search"
      class="h-9 shrink-0"
      :aria-label="$t('bpm.modelPage.searchCategory')"
      :placeholder="$t('bpm.modelPage.searchCategory')"
    />
    <div class="min-h-0 flex-1 overflow-auto">
      <!-- 搜索时重新展开命中路径；分类数量 + 根节点是树深度的上限。 -->
      <Tree
        :key="keyword"
        class="w-full max-w-none"
        :tree-data="visibleTree"
        :model-value="categoryId ?? '0'"
        :default-expanded-level="keyword ? categories.length + 1 : 2"
        :show-icon="false"
        :show-expand-all="false"
        :transition="false"
        :get-node-class="
          () =>
            'flex min-h-9 items-center transition-colors hover:bg-accent/60 data-[selected]:text-primary'
        "
        @select="selectCategory"
      >
        <template #node="{ value: node }">
          <span
            class="flex min-w-0 flex-1 items-center gap-2 py-1"
            :title="node.code ? `${node.code} ${node.label}` : node.label"
          >
            <span
              v-if="node.code"
              class="max-w-[45%] shrink-0 truncate rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-normal text-muted-foreground"
            >
              {{ node.code }}
            </span>
            <span
              class="truncate"
              :class="{ 'font-semibold': node.value === '0' }"
            >
              {{ node.label }}
            </span>
          </span>
        </template>
      </Tree>
      <p
        v-if="keyword && !visibleTree[0]?.children.length"
        class="px-2 py-6 text-center text-sm text-muted-foreground"
      >
        {{ $t('common.noData') }}
      </p>
    </div>
  </div>
</template>
