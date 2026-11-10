<script setup lang="ts">
/** 当前工作台入口的摘要列表，搜索、分页及加载交给 SmartTable。 */
import type {
  SmartTableActionItem,
  SmartTableAjaxQueryParams,
} from '@vben/common-ui';

import type { BpmId, BpmPage } from '../../../types/bpm';
import type {
  BpmWorkbenchRow,
  BpmWorkbenchTab,
} from '../BpmWorkbenchView.config';

import { SmartVxeTableAction, useSmartTable } from '@vben/common-ui';
import { $t } from '@vben/locales';

import {
  pageBpmDoneApi,
  pageBpmInitiatedApi,
  pageBpmTodoApi,
} from '../BpmWorkbenchView.api';
import {
  DetailPermissions,
  getSearchFormSchemas,
  getTableColumns,
  getToolbarConfig,
} from '../BpmWorkbenchView.config';

/** 入口通过 key 重建列表，组件存活期间 tab 保持不变。 */
interface Props {
  tab: BpmWorkbenchTab;
}

const props = defineProps<Props>();
const emit = defineEmits<{ detail: [id: BpmId] }>();
// 三个入口沿用现有后端接口，不读取模型或分类数据。
const queryApis = {
  todo: pageBpmTodoApi,
  done: pageBpmDoneApi,
  initiated: pageBpmInitiatedApi,
};

const [SmartTable, tableApi] = useSmartTable<BpmWorkbenchRow>({
  id: `bpm-workbench-${props.tab}`,
  customConfig: { storage: true },
  columns: getTableColumns(props.tab),
  height: 'auto',
  border: true,
  stripe: true,
  showOverflow: 'tooltip',
  rowConfig: {
    keyField: props.tab === 'initiated' ? 'processInstanceId' : 'taskId',
    isHover: true,
    isCurrent: true,
  },
  columnConfig: { resizable: true },
  pagerConfig: {
    pageSize: 20,
    pageSizes: [20, 50, 100],
    layouts: ['Sizes', 'PrevPage', 'Number', 'NextPage', 'FullJump', 'Total'],
  },
  useSearchForm: true,
  searchFormConfig: {
    layout: 'inline',
    actionWrapperClass: 'gap-1',
    schema: getSearchFormSchemas(props.tab),
    handleSubmit: () => search(),
    handleReset: () => search(true),
    searchWithSymbol: false,
    compact: true,
    commonConfig: {
      componentProps: { style: { maxWidth: '180px' } },
      labelWidth: 110,
    },
  },
  proxyConfig: {
    response: { result: 'records', total: 'total' },
    ajax: { query: load },
  },
  toolbarConfig: getToolbarConfig(),
});

/** 搜索和重置使用表格原生 reload 回到第一页。 */
async function search(reset = false): Promise<void> {
  if (reset) {
    await tableApi.getSearchForm().reset();
  }
  await tableApi.getGrid().commitProxy('reload');
}

/** 查询当前入口摘要；待办和已办的任务状态固定，由后端接口决定。 */
function load({
  page,
  searchForm,
}: SmartTableAjaxQueryParams<BpmWorkbenchRow>): Promise<
  BpmPage<BpmWorkbenchRow>
> {
  return queryApis[props.tab]({
    page: page.currentPage,
    size: page.pageSize,
    keyword: searchForm?.keyword?.trim() || undefined,
    status:
      props.tab === 'initiated' ? searchForm?.status || undefined : undefined,
  });
}

/**
 * 办理或撤回后刷新当前列表，保留当前搜索条件和页码。
 * @returns 当前页刷新完成，请求错误沿用统一客户端处理
 */
async function reload(): Promise<void> {
  await tableApi.query();
}
defineExpose({ reload });

/** 标准行操作组件检查读取权限，实例关系和任务资格由后端校验。 */
function getTableActions(row: BpmWorkbenchRow): SmartTableActionItem[] {
  return [
    {
      label: $t('bpm.instancePage.detail'),
      auth: { permission: DetailPermissions, multipleMode: 'or' },
      onClick: () => emit('detail', row.processInstanceId),
    },
  ];
}
</script>

<template>
  <div class="smart-table-padding h-full">
    <SmartTable>
      <template #status="{ row }">
        {{
          $t(
            (tab === 'initiated'
              ? 'bpm.instancePage.statuses.'
              : 'bpm.instancePage.taskStates.') + row.status,
          )
        }}
      </template>
      <template #task="{ row }">
        {{ row.taskName || row.taskDefinitionKey }} · {{ row.taskId }}
      </template>
      <template #outcome="{ row }">
        {{ row.outcome || $t('bpm.instancePage.noConclusion') }}
      </template>
      <template #table-option="{ row }">
        <SmartVxeTableAction :actions="getTableActions(row)" />
      </template>
    </SmartTable>
  </div>
</template>
