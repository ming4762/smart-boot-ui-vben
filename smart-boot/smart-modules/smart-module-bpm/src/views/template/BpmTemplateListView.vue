<script setup lang="ts">
/** 两类模板共用分类树、摘要列表及管理入口，设计器按需加载。 */
import type {
  SmartTableActionItem,
  SmartTableAjaxQueryParams,
} from '@vben/common-ui';

import type {
  BpmCategory,
  BpmId,
  BpmTemplateSummary,
  BpmTemplateType,
} from '../../types/bpm';

import { computed, onActivated, ref } from 'vue';
import { useRouter } from 'vue-router';

import {
  ResizableLayout,
  SmartVxeTableAction,
  useSmartTable,
} from '@vben/common-ui';
import { useSizeSetting } from '@vben/hooks';
import { $t } from '@vben/locales';
import { useAccessStore } from '@vben/stores';

import BpmCategoryTree from '../../components/BpmCategoryTree.vue';
import {
  deleteBpmTemplateApi,
  pageBpmTemplatesApi,
} from './BpmTemplateListView.api';
import {
  getSearchFormSchemas,
  getTableColumns,
  getToolbarConfig,
  Permission,
} from './BpmTemplateListView.config';

const router = useRouter();
const { getButtonSize } = useSizeSetting();
const access = useAccessStore();
const categories = ref<BpmCategory[]>([]);
const categoryId = ref<BpmId>();
const categoryNames = computed(
  () =>
    new Map(categories.value.map((row) => [String(row.id), row.categoryName])),
);
const [SmartTable, tableApi] = useSmartTable<BpmTemplateSummary>({
  id: 'bpm-template-list',
  customConfig: { storage: true },
  columns: getTableColumns(() => categoryNames.value),
  height: 'auto',
  border: true,
  stripe: true,
  showOverflow: 'tooltip',
  rowConfig: { keyField: 'id', isHover: true, isCurrent: true },
  columnConfig: { resizable: true },
  pagerConfig: {
    pageSize: 20,
    pageSizes: [20, 50, 100],
    layouts: ['Sizes', 'PrevPage', 'Number', 'NextPage', 'FullJump', 'Total'],
  },
  useSearchForm: true,
  searchFormConfig: {
    layout: 'inline',
    schema: getSearchFormSchemas(),
    searchWithSymbol: false,
    compact: true,
    handleSubmit: () => search(),
    handleReset: () => search(true),
    commonConfig: { labelWidth: 80 },
  },
  proxyConfig: {
    response: { result: 'records', total: 'total' },
    ajax: {
      query: load,
      delete: ({ body: { removeRecords } }) => remove(removeRecords),
    },
  },
  toolbarConfig: getToolbarConfig(
    (type) => openEditor(type),
    () => getButtonSize.value,
  ),
});

/** 新增、编辑和预览共用后台隐藏路由，分类仅作为新增时的默认值。 */
function openEditor(
  type: BpmTemplateType,
  row?: BpmTemplateSummary,
  preview = false,
): void {
  void router.push({
    name: 'BpmTemplateEditor',
    query: row
      ? { mode: preview ? 'preview' : 'edit', id: String(row.id) }
      : {
          mode: 'create',
          templateType: type,
          categoryId:
            categoryId.value === undefined
              ? undefined
              : String(categoryId.value),
        },
  });
}

// 列表页启用路由缓存后，返回时查询当前页，不清除分类、搜索条件和分页。
let activated = false;
onActivated(() => {
  if (activated) {
    void tableApi.query();
  }
  activated = true;
});

/**
 * 删除单个模板，沿用分类表的单选约束，避免空记录请求或多选时仅删除首项。
 * @param records 表格提交的待删除记录
 * @returns 后端返回的删除结果
 * @throws 未选中恰好一条记录时抛出提示；请求错误由统一客户端抛出
 */
function remove(records: BpmTemplateSummary[]): Promise<boolean> {
  const [row] = records;
  if (!row || records.length > 1) {
    throw new Error($t('smartTable.message.choseOne'));
  }
  return deleteBpmTemplateApi(row.id);
}

/** 将标准搜索、分页与树选择组合为后端模板查询。 */
function load({
  page,
  searchForm,
}: SmartTableAjaxQueryParams<BpmTemplateSummary>) {
  return pageBpmTemplatesApi({
    page: page.currentPage,
    size: page.pageSize,
    keyword: searchForm?.keyword?.trim() || undefined,
    templateType: searchForm?.templateType || undefined,
    categoryId: categoryId.value,
  });
}

/** 搜索和重置沿用原生 reload，避免保留旧页码。 */
async function search(reset = false): Promise<void> {
  if (reset) {
    await tableApi.getSearchForm().reset();
  }
  await tableApi.getGrid().commitProxy('reload');
}

/** 分类切换后回到第一页，保留已输入的名称和类型筛选。 */
function selectCategory(value?: BpmId): void {
  categoryId.value = value;
  void tableApi.getGrid().commitProxy('reload');
}

/** 预览只要求详情权限；编辑同时要求详情和更新权限。 */
function getActions(row: BpmTemplateSummary): SmartTableActionItem[] {
  const actions: SmartTableActionItem[] = [
    {
      label: $t('bpm.templatePage.preview'),
      auth: Permission.get,
      onClick: () => {
        openEditor(row.templateType, row, true);
      },
    },
    {
      code: 'edit',
      auth: {
        permission: [Permission.get, Permission.update],
        multipleMode: 'and',
      },
      onClick: () => {
        openEditor(row.templateType, row);
      },
    },
    {
      code: 'delete',
      auth: Permission.delete,
      onClick: () => tableApi.deleteByRow(row),
    },
  ];
  return actions.map((action) => ({
    ...action,
    // 行操作使用 VXE 按钮，将全局 Ant Design 尺寸映射为对应档位。
    size: { small: 'mini', middle: 'small', large: 'medium' }[
      getButtonSize.value ?? 'middle'
    ] as SmartTableActionItem['size'],
  }));
}
</script>

<template>
  <div class="h-full">
    <div
      v-if="!access.accessCodes.includes(Permission.list)"
      role="alert"
      class="p-6"
    >
      {{ $t('bpm.forbidden') }}
    </div>
    <ResizableLayout
      v-else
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
        <div class="bg-background flex h-full flex-col gap-3 p-2">
          <BpmCategoryTree
            :model-value="categoryId"
            category-type="TEMPLATE"
            :all-label="$t('bpm.templatePage.allTemplates')"
            class="min-h-0 flex-1"
            @loaded="categories = $event"
            @update:model-value="selectCategory"
          />
        </div>
      </template>
      <template #second>
        <div class="smart-table-padding h-full">
          <SmartTable>
            <template #table-option="{ row }">
              <SmartVxeTableAction :actions="getActions(row)" />
            </template>
          </SmartTable>
        </div>
      </template>
    </ResizableLayout>
  </div>
</template>
