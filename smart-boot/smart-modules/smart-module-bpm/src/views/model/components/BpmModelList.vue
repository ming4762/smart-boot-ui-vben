<script setup lang="ts">
/** 模型列表承载搜索、分页和模型操作，分类条件由入口页面传入。 */
import type {
  SmartTableActionItem,
  SmartTableAjaxQueryParams,
} from '@vben/common-ui';

import type {
  BpmCategory,
  BpmId,
  BpmModelSummary,
  BpmPage,
} from '../../../types/bpm';
import type { BpmDesignerContext } from '../model-route';

import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import {
  globalShareState,
  SmartVxeTableAction,
  useSmartTable,
  useVbenModal,
} from '@vben/common-ui';
import { $t } from '@vben/locales';

import {
  activateBpmDefinitionApi,
  pageBpmModelsApi,
  publishBpmModelApi,
  suspendBpmDefinitionApi,
} from '../BpmModelListView.api';
import {
  DefinitionPermission,
  getSearchFormSchemas,
  getTableColumns,
  getToolbarConfig,
  Permission,
} from '../BpmModelListView.config';
import { BPM_DESIGNER_ROUTE_NAME } from '../model-route';

/** 入口页面共享分类数据，避免树与列表重复请求。 */
interface Props {
  categoryId?: BpmId;
  categories: BpmCategory[];
}

const props = defineProps<Props>();
const router = useRouter();
const categoryNames = computed(
  () => new Map(props.categories.map((row) => [row.id, row.categoryName])),
);
// 三种操作只提交模型 ID，不读取、保存或校验本地 XML。
const operation = ref<'activate' | 'publish' | 'suspend'>('publish');
const target = ref<BpmModelSummary>();
const [OperationModal, operationModal] = useVbenModal({
  fullscreenButton: false,
  onConfirm: operate,
  onOpenChange: (open) => {
    if (!open) {
      target.value = undefined;
    }
  },
});

const [SmartTable, tableApi] = useSmartTable<BpmModelSummary>({
  id: 'bpm-model-list',
  columns: getTableColumns(),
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
    actionWrapperClass: 'gap-1',
    schema: getSearchFormSchemas(),
    handleSubmit: () => search(),
    handleReset: () => search(true),
    searchWithSymbol: false,
    compact: true,
    commonConfig: {
      componentProps: { style: { maxWidth: '180px' } },
      labelWidth: 80,
    },
  },
  proxyConfig: {
    response: { result: 'records', total: 'total' },
    ajax: { query: load },
  },
  toolbarConfig: getToolbarConfig(createModel),
});

/** 搜索或重置时使用表格原生 reload 回到第一页，避免保留旧页码后出现空页。 */
async function search(reset = false): Promise<void> {
  if (reset) {
    await tableApi.getSearchForm().reset();
  }
  await tableApi.getGrid().commitProxy('reload');
}

/** 将标准表格分页与筛选映射为后端摘要查询，不另行维护分页和已应用筛选。 */
function load({
  page,
  searchForm,
}: SmartTableAjaxQueryParams<BpmModelSummary>): Promise<
  BpmPage<BpmModelSummary>
> {
  return pageBpmModelsApi({
    page: page.currentPage,
    size: page.pageSize,
    keyword: searchForm?.keyword?.trim() || undefined,
    categoryId: props.categoryId,
    status: searchForm?.status || undefined,
  });
}

// 分类切换沿用现有搜索条件，并通过表格原生 reload 回到第一页。
watch(
  () => props.categoryId,
  () => search(),
);

/** 新建模型沿用左侧选中的分类，其他字段由设计器填写。 */
async function createModel(): Promise<void> {
  await open({
    mode: 'create',
    ...(props.categoryId ? { categoryId: String(props.categoryId) } : {}),
  });
}

/** 导航到后台已下发的设计器路由，仅携带入口模式和定位 ID。 */
async function open(context: BpmDesignerContext): Promise<void> {
  await router.push({ name: BPM_DESIGNER_ROUTE_NAME, query: { ...context } });
}

/** 使用一个确认弹窗处理发布、挂起和激活。 */
function confirmOperation(
  row: BpmModelSummary,
  action: 'activate' | 'publish' | 'suspend',
): void {
  target.value = row;
  operation.value = action;
  operationModal.open();
}

/** 确认后提交一次操作，成功后刷新列表；提交状态由项目弹窗管理。 */
async function operate(): Promise<void> {
  const row = target.value;
  if (!row) {
    return;
  }
  operationModal.lock();
  try {
    if (operation.value === 'publish') {
      const result = await publishBpmModelApi(row.id);
      globalShareState
        .getMessage()
        .success?.($t('bpm.release.published', { version: result.version }));
    } else {
      await (
        operation.value === 'suspend'
          ? suspendBpmDefinitionApi
          : activateBpmDefinitionApi
      )(row.id);
      globalShareState
        .getMessage()
        .success?.($t('bpm.release.operationSucceeded'));
    }
    operationModal.close();
    await tableApi.query();
  } catch {
    // 后台错误由统一请求客户端提示，不维护额外页面错误状态或自动重试。
  } finally {
    operationModal.unlock();
  }
}

/** 权限交给标准行操作组件，模型状态只控制当前可用的业务操作。 */
function getTableActions(row: BpmModelSummary): SmartTableActionItem[] {
  return [
    {
      label: $t('bpm.modelPage.edit'),
      auth: {
        permission: [Permission.get, Permission.update],
        multipleMode: 'and',
      },
      disabled: row.status === 'SUSPENDED',
      onClick: () => open({ mode: 'edit', id: String(row.id) }),
    },
    {
      label: $t('bpm.modelPage.versions'),
      auth: Permission.listVersions,
      onClick: () => open({ mode: 'versions', id: String(row.id) }),
    },
    {
      label: $t('bpm.release.publish'),
      auth: Permission.publish,
      ifShow: ['DRAFT', 'PUBLISHED'].includes(row.status),
      onClick: () => confirmOperation(row, 'publish'),
    },
    {
      label: $t('bpm.release.suspend'),
      auth: DefinitionPermission.suspend,
      ifShow: row.status === 'PUBLISHED',
      onClick: () => confirmOperation(row, 'suspend'),
    },
    {
      label: $t('bpm.release.activate'),
      auth: DefinitionPermission.activate,
      ifShow: row.status === 'SUSPENDED',
      onClick: () => confirmOperation(row, 'activate'),
    },
  ];
}
</script>

<template>
  <div class="smart-table-padding h-full">
    <OperationModal :title="$t(`bpm.release.${operation}`)">
      <p>
        {{
          $t(
            operation === 'publish'
              ? 'bpm.release.confirmPublish'
              : 'bpm.release.confirmDefinition',
          )
        }}
      </p>
      <p>{{ target?.modelName }} · {{ target?.modelKey }} · {{ target?.id }}</p>
    </OperationModal>
    <SmartTable>
      <template #category="{ row }">
        {{ categoryNames.get(row.categoryId) ?? row.categoryId }}
      </template>
      <template #status="{ row }">
        {{ $t(`bpm.modelPage.statuses.${row.status}`) }}
      </template>
      <template #table-option="{ row }">
        <SmartVxeTableAction :actions="getTableActions(row)" />
      </template>
    </SmartTable>
  </div>
</template>
