<script setup lang="ts">
/** 按用途加载分类，统一提供树选择、搜索及节点快捷维护。 */
import type { ButtonProps, DropdownProps, InputProps } from 'antdv-next';

import type { BpmCategory, BpmCategoryType, BpmId } from '../types/bpm';

import { computed, h, ref, watch } from 'vue';

import {
  globalShareState,
  Loading,
  Tree,
  useVbenForm,
  useVbenModal,
} from '@vben/common-ui';
import { useSizeSetting } from '@vben/hooks';
import { $t } from '@vben/locales';
import { useAccessStore } from '@vben/stores';

import { createConfirm } from '@smart/common/utils';
import { Button, Dropdown, Input } from 'antdv-next';

import { BPM_PERMISSIONS } from '../permissions';
import {
  deleteBpmCategoryApi,
  listBpmCategoriesApi,
  saveBpmCategoryApi,
} from '../views/category/BpmCategoryListView.api';
import {
  getFormSchemas,
  getParentOptions,
} from '../views/category/BpmCategoryListView.config';

/** 分类树节点沿用字符串 ID，根节点 0 表示查询全部流程。 */
interface CategoryNode {
  value: BpmId;
  parentId: BpmId;
  label: string;
  code: string;
  children: CategoryNode[];
}

/** 必须指定分类用途，数据由本组件加载后共享给右侧列表或编辑器。 */
interface Props {
  categoryType: BpmCategoryType;
  allLabel?: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{ loaded: [categories: BpmCategory[]] }>();
const access = useAccessStore();
const { getFormSize, getButtonSize } = useSizeSetting();
const InputSearch = Input.Search;
const categories = ref<BpmCategory[]>([]);
const loading = ref(false);
const editing = ref<BpmCategory>();
const addingParentId = ref<BpmId>(0);
const [Form, formApi] = useVbenForm({
  showDefaultActions: false,
  wrapperClass: 'grid-cols-1 grid',
  commonConfig: { labelWidth: 90 },
  schema: getFormSchemas([]),
});
const [EditModal, editModal] = useVbenModal({
  fullscreenButton: false,
  onOpenChange: async (open) => {
    if (!open) {
      return;
    }
    await formApi.reset();
    await formApi.setValues(
      editing.value
        ? { ...editing.value, remark: editing.value.remark ?? '' }
        : { parentId: addingParentId.value, seq: 0 },
    );
  },
  onConfirm: saveCategory,
});
const categoryId = defineModel<BpmId>();
const searchValue = ref('');
const keyword = ref('');

/** 点击搜索按钮或回车后才应用筛选，输入期间保留当前树。 */
function searchCategories(value: string): void {
  keyword.value = value.trim().toLowerCase();
}

/** 分类维护复用已有权限；无查询权限时不读取分类或展示快捷操作。 */
function can(permission: string): boolean {
  return (
    access.accessCodes.includes(BPM_PERMISSIONS.category.list) &&
    access.accessCodes.includes(permission)
  );
}

/**
 * 重新读取当前用途分类并通知使用方，删除选中分类后恢复全部分类。
 * @returns 加载完成；请求错误由统一客户端提示，本组件保留现有数据
 */
async function reload(): Promise<void> {
  if (!can(BPM_PERMISSIONS.category.list)) {
    categories.value = [];
    emit('loaded', []);
    return;
  }
  loading.value = true;
  try {
    categories.value = await listBpmCategoriesApi(props.categoryType);
    if (
      categoryId.value !== null &&
      categoryId.value !== undefined &&
      !categories.value.some(
        (row) => String(row.id) === String(categoryId.value),
      )
    ) {
      categoryId.value = undefined;
    }
    emit('loaded', categories.value);
  } catch {
    // 请求错误由统一客户端提示，不增加独立重试流程。
  } finally {
    loading.value = false;
  }
}

// 用途改变才重新加载，父组件收到 loaded 后更新名称映射，不再重复查询。
watch(
  () => props.categoryType,
  (_type, previous) => {
    if (previous) {
      categoryId.value = undefined;
      categories.value = [];
      emit('loaded', []);
      searchValue.value = '';
      keyword.value = '';
      editModal.close();
    }
    void reload();
  },
  { immediate: true },
);

/** 为根节点提供新增分类，为普通节点提供新增子分类、编辑和删除。 */
function getNodeMenu(node: CategoryNode): NonNullable<DropdownProps['menu']> {
  const isRoot = node.value === '0';
  const items = [];
  if (can(BPM_PERMISSIONS.category.save)) {
    items.push({
      key: 'create',
      label: $t(
        isRoot ? 'bpm.categoryPage.create' : 'bpm.categoryPage.createChild',
      ),
    });
  }
  if (!isRoot && can(BPM_PERMISSIONS.category.update)) {
    items.push({ key: 'edit', label: $t('bpm.categoryPage.edit') });
  }
  if (!isRoot && can(BPM_PERMISSIONS.category.delete)) {
    items.push({
      key: 'delete',
      label: $t('bpm.categoryPage.delete'),
      danger: true,
    });
  }
  return {
    items,
    onClick: ({ key, domEvent }) => {
      domEvent.stopPropagation();
      const row = categories.value.find(
        (item) => String(item.id) === String(node.value),
      );
      if (key === 'delete' && row) {
        deleteCategory(row);
      } else if (key === 'create' || (key === 'edit' && row)) {
        editing.value = key === 'edit' ? row : undefined;
        addingParentId.value = isRoot ? 0 : node.value;
        formApi.setState({
          schema: getFormSchemas(
            getParentOptions(categories.value, editing.value?.id),
          ),
        });
        editModal.open();
      }
    },
  };
}

/** 校验并保存当前用途分类，复用分类管理的字段和父级排除规则。 */
async function saveCategory(): Promise<void> {
  if (
    !can(
      editing.value
        ? BPM_PERMISSIONS.category.update
        : BPM_PERMISSIONS.category.save,
    )
  ) {
    return;
  }
  const { valid } = await formApi.validate();
  if (!valid) {
    return;
  }
  editModal.lock();
  try {
    const values = await formApi.getValues();
    await saveBpmCategoryApi({
      id: editing.value?.id,
      categoryType: props.categoryType,
      parentId: values.parentId,
      categoryCode: values.categoryCode,
      categoryName: values.categoryName,
      seq: values.seq,
      remark: values.remark ?? undefined,
    });
    globalShareState.getMessage().success?.($t('bpm.categoryPage.saved'));
    editModal.close();
    await reload();
  } catch {
    // 保存失败保留弹窗输入，统一客户端提示错误。
  } finally {
    editModal.unlock();
  }
}

/**
 * 使用公共确认框删除分类，引用关系由后端判断。
 * @param row 待删除的分类
 * @returns 无；确认后异步删除并刷新，错误由统一客户端提示并保留确认框
 */
function deleteCategory(row: BpmCategory): void {
  if (!can(BPM_PERMISSIONS.category.delete)) {
    return;
  }
  createConfirm({
    title: $t('bpm.categoryPage.confirm'),
    content: h(
      'span',
      $t('bpm.categoryPage.confirmDelete', { name: row.categoryName }),
    ),
    onOk: async () => {
      if (!(await deleteBpmCategoryApi(row.id))) {
        return;
      }
      globalShareState.getMessage().success?.($t('bpm.categoryPage.deleted'));
      await reload();
    },
  });
}

// 只公开刷新能力，调用方无需再维护分类请求与加载状态。
defineExpose({ reload });

// 保留后端分类排序，不转换 ID，平铺数据只在此处组装为树。
const treeData = computed(() => {
  const nodes = new Map<string, CategoryNode>(
    categories.value.map((row) => [
      String(row.id),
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
    label: props.allLabel ?? $t('bpm.modelPage.allProcesses'),
    code: '',
    children: [],
  };
  for (const node of nodes.values()) {
    const parent = nodes.get(String(node.parentId)) ?? root;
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
    <InputSearch
      v-model:value="searchValue"
      class="shrink-0"
      :size="getFormSize as InputProps['size']"
      enter-button
      :aria-label="$t('bpm.modelPage.searchCategory')"
      :placeholder="$t('bpm.modelPage.searchCategory')"
      @search="searchCategories"
    />
    <Loading class="min-h-0 flex-1" :spinning="loading">
      <div class="h-full overflow-auto">
        <!-- 搜索时重新展开命中路径；分类数量 + 根节点是树深度的上限。 -->
        <Tree
          :key="`${categoryType}:${keyword}`"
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
            <Dropdown
              v-if="getNodeMenu(node).items?.length"
              :trigger="['click']"
              :menu="getNodeMenu(node)"
            >
              <Button
                type="text"
                :size="getButtonSize as ButtonProps['size']"
                class="shrink-0"
                :aria-label="
                  $t('bpm.categoryPage.nodeActions', { name: node.label })
                "
                @pointerdown.stop
                @click.stop
                @keydown.stop
              >
                <span class="text-lg leading-none" aria-hidden="true">⋯</span>
              </Button>
            </Dropdown>
          </template>
        </Tree>
        <p
          v-if="keyword && !visibleTree[0]?.children.length"
          class="px-2 py-6 text-center text-sm text-muted-foreground"
        >
          {{ $t('common.noData') }}
        </p>
      </div>
    </Loading>
    <EditModal
      :title="$t(editing ? 'bpm.categoryPage.edit' : 'bpm.categoryPage.create')"
    >
      <Form />
    </EditModal>
  </div>
</template>
