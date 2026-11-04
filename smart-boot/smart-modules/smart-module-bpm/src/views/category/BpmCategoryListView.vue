<script setup lang="ts">
/** 分类管理沿用项目 SmartTable 代理、标准工具栏及内置新增编辑弹窗。 */
import type {
  SmartTableActionItem,
  SmartTableAjaxQueryParams,
} from '@vben/common-ui';

import type { BpmCategory, BpmId } from '../../types/bpm';

import { ref } from 'vue';

import { SmartVxeTableAction, useSmartTable } from '@vben/common-ui';
import { $t } from '@vben/locales';

import {
  deleteBpmCategoryApi,
  listBpmCategoriesApi,
  saveBpmCategoryApi,
} from './BpmCategoryListView.api';
import {
  getFormSchemas,
  getSearchFormSchemas,
  getTableColumns,
  getToolbarConfig,
  Permission,
} from './BpmCategoryListView.config';

const rows = ref<BpmCategory[]>([]);

const [SmartTable, tableApi] = useSmartTable<BpmCategory>({
  id: 'bpm-category-list',
  columns: getTableColumns(),
  height: 'auto',
  border: true,
  stripe: true,
  showOverflow: 'tooltip',
  checkboxConfig: {
    rowTrigger: 'single',
    checkStrictly: true,
    showHeader: false,
  },
  rowConfig: { keyField: 'id', isHover: true, isCurrent: true },
  columnConfig: { resizable: true },
  pagerConfig: false,
  useSearchForm: true,
  searchFormConfig: {
    layout: 'inline',
    actionWrapperClass: 'gap-1',
    schema: getSearchFormSchemas(),
    searchWithSymbol: false,
    compact: true,
    commonConfig: {
      componentProps: { style: { maxWidth: '150px' } },
      labelWidth: 70,
    },
  },
  treeConfig: {
    transform: true,
    rowField: 'id',
    parentField: 'parentId',
    reserve: true,
    expandAll: true,
  },
  addEditConfig: {
    formConfig: {
      schema: getFormSchemas([]),
      wrapperClass: 'grid-cols-1 grid',
      commonConfig: { labelWidth: 90 },
    },
    saveUpdateValidate: (isAdd, row) => {
      tableApi.setState({
        addEditConfig: {
          formConfig: {
            schema: getFormSchemas(
              getParentOptions(isAdd ? undefined : row?.id),
            ),
          },
        },
      });
      return true;
    },
    // 编辑可能改变父级，保存后重新加载整棵树。
    afterSave: (): Promise<void> => tableApi.query(),
  },
  proxyConfig: {
    ajax: {
      query: load,
      save: ({ body: { insertRecords, updateRecords } }) => {
        const values = insertRecords[0] ?? updateRecords[0];
        if (!values) {
          return Promise.resolve();
        }
        return saveBpmCategoryApi({
          id: values.id,
          parentId: values.parentId,
          categoryCode: values.categoryCode,
          categoryName: values.categoryName,
          seq: values.seq,
          remark: values.remark ?? undefined,
        });
      },
      delete: ({ body: { removeRecords } }) => remove(removeRecords),
      // 列表含完整编辑字段；沿用内置编辑流程，但不额外要求 category:get 权限。
      getById: async (row) => ({ ...row, remark: row.remark ?? '' }),
    },
  },
  toolbarConfig: getToolbarConfig(),
});

/** 查询完整分类并按名称、编码模糊过滤；保留父级路径，编辑父级候选仍使用完整列表。 */
async function load({
  searchForm,
}: SmartTableAjaxQueryParams<BpmCategory>): Promise<BpmCategory[]> {
  const result = await listBpmCategoriesApi();
  rows.value = result;
  const code = (searchForm?.categoryCode ?? '').trim().toLowerCase();
  const name = (searchForm?.categoryName ?? '').trim().toLowerCase();
  if (!code && !name) {
    return result;
  }
  const byId = new Map(result.map((row) => [row.id, row]));
  const visible = new Set<BpmId>();
  for (const row of result) {
    if (
      row.categoryCode.toLowerCase().includes(code) &&
      row.categoryName.toLowerCase().includes(name)
    ) {
      // 过滤结果保留祖先，避免子分类脱离原有树路径。
      let category: BpmCategory | undefined = row;
      while (category && !visible.has(category.id)) {
        visible.add(category.id);
        category = byId.get(category.parentId);
      }
    }
  }
  return result.filter((row) => visible.has(row.id));
}

/** 编辑时排除自身及后代，新增时使用全部分类作为父级候选。 */
function getParentOptions(id?: BpmId): BpmCategory[] {
  const byId = new Map(rows.value.map((row) => [row.id, row]));
  return rows.value.filter((row) => {
    let category: BpmCategory | undefined = row;
    while (category) {
      if (category.id === id) {
        return false;
      }
      category = byId.get(category.parentId);
    }
    return true;
  });
}

/** 删除接口只接受一个分类 ID，禁止多选后仅删除第一条或部分删除。 */
function remove(records: BpmCategory[]): Promise<boolean> {
  const [row] = records;
  if (!row || records.length > 1) {
    throw new Error($t('smartTable.message.choseOne'));
  }
  return deleteBpmCategoryApi(row.id);
}

/** 行操作复用表格内置新增、编辑、删除能力，新增子分类只补充父级初始值。 */
function getTableActions(row: BpmCategory): SmartTableActionItem[] {
  return [
    {
      label: $t('bpm.categoryPage.createChild'),
      auth: Permission.save,
      onClick: () => tableApi.showAddModal(row, { parentId: row.id }),
    },
    {
      code: 'edit',
      auth: Permission.update,
      onClick: () => tableApi.editByRowModal(row),
    },
    {
      code: 'delete',
      auth: Permission.delete,
      onClick: () => tableApi.deleteByRow(row),
    },
  ];
}
</script>

<template>
  <div class="page-container smart-table-padding h-full">
    <SmartTable>
      <template #table-option="{ row }">
        <SmartVxeTableAction :actions="getTableActions(row)" />
      </template>
    </SmartTable>
  </div>
</template>
