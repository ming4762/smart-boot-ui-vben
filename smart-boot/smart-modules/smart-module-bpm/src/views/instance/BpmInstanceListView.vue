<script setup lang="ts">
/** 实例管理复用标准表格搜索、分页和详情弹窗，列表只查询摘要。 */
import type {
  SmartTableActionItem,
  SmartTableAjaxQueryParams,
} from '@vben/common-ui';

import type { BpmId, BpmInstance, BpmPage } from '../../types/bpm';

import { ref } from 'vue';

import {
  SmartVxeTableAction,
  useSmartTable,
  useVbenModal,
} from '@vben/common-ui';
import { $t } from '@vben/locales';

import BpmInstanceDetail from './BpmInstanceDetail.vue';
import { pageBpmInstancesApi } from './BpmInstanceListView.api';
import {
  DetailPermissions,
  getSearchFormSchemas,
  getTableColumns,
  getToolbarConfig,
} from './BpmInstanceListView.config';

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

const [SmartTable, tableApi] = useSmartTable<BpmInstance>({
  id: 'bpm-instance-list',
  customConfig: { storage: true },
  columns: getTableColumns(),
  height: 'auto',
  border: true,
  stripe: true,
  showOverflow: 'tooltip',
  rowConfig: { keyField: 'processInstanceId', isHover: true, isCurrent: true },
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
    schema: getSearchFormSchemas(),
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

/** 查询与重置使用表格原生 reload 回到第一页，不另行维护筛选和分页状态。 */
async function search(reset = false): Promise<void> {
  if (reset) {
    await tableApi.getSearchForm().reset();
  }
  await tableApi.getGrid().commitProxy('reload');
}

/** 只读取当前页实例摘要；加载、分页及请求失败展示沿用项目组件和统一客户端。 */
function load({
  page,
  searchForm,
}: SmartTableAjaxQueryParams<BpmInstance>): Promise<BpmPage<BpmInstance>> {
  return pageBpmInstancesApi({
    page: page.currentPage,
    size: page.pageSize,
    keyword: searchForm?.keyword?.trim() || undefined,
    status: searchForm?.status || undefined,
  });
}

/** 详情按需挂载，关闭时清除选择，重新打开同一实例也会读取最新详情。 */
function openDetail(id: BpmId): void {
  selected.value = id;
  detailModal.open();
}

/** 详情读取权限交给标准行操作组件，实例关系和管理权限由后端最终校验。 */
function getTableActions(row: BpmInstance): SmartTableActionItem[] {
  return [
    {
      label: $t('bpm.instancePage.detail'),
      auth: { permission: DetailPermissions, multipleMode: 'or' },
      onClick: () => openDetail(row.processInstanceId),
    },
  ];
}
</script>

<template>
  <div class="page-container smart-table-padding h-full">
    <SmartTable>
      <template #status="{ row }">
        {{ $t(`bpm.instancePage.statuses.${row.status}`) }}
      </template>
      <template #table-option="{ row }">
        <SmartVxeTableAction :actions="getTableActions(row)" />
      </template>
    </SmartTable>
    <DetailModal :title="$t('bpm.instancePage.detail')">
      <BpmInstanceDetail
        v-if="selected"
        :key="selected"
        :process-instance-id="selected"
        @changed="tableApi.query()"
      />
    </DetailModal>
  </div>
</template>
