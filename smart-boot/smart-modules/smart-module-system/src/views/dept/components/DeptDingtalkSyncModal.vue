<script setup lang="ts">
/** 按需加载直属部门，只同步勾选项和必要祖先，并维护涉及的完整同级顺序。 */
import type {
  DeptDingtalkDepartment,
  DeptDingtalkNode,
  DeptDingtalkOrder,
} from '../SysDept.api';

import { computed, ref, watch } from 'vue';

import { useSmartTable, useVbenModal } from '@vben/common-ui';

import { successMessage, warnMessage } from '@smart/common/utils';
import { SmartIconButton } from '@smart/components';
import { Alert, RadioGroup } from 'antdv-next';

import { previewDingtalkApi, syncDingtalkApi } from '../SysDept.api';

/** 打开弹窗时固定本地起点，左侧组织树切换不会改变此次操作。 */
interface ModalData {
  deptId?: number | string;
  deptName?: string;
}

/** 下级状态仅在展开时确定，hasChild为true保留尚未加载节点的展开入口。 */
interface DeptRow extends DeptDingtalkNode {
  checked: boolean;
  children: DeptRow[];
  hasChild: boolean;
  key: string;
  loaded: boolean;
  loading: boolean;
  loadFailed: boolean;
}

const emit = defineEmits<{ operationSuccess: [] }>();
const target = ref<ModalData>({});
const scope = ref<'all' | 'current'>('all');
const nodes = ref<DeptRow[]>([]);
const loading = ref(false);
const loadFailed = ref(false);
const syncing = ref(false);
let requestVersion = 0;

const scopeOptions = computed(() => [
  { label: `当前部门：${target.value.deptName}`, value: 'current' },
  { label: '全部组织', value: 'all' },
]);

const [SmartTable, tableApi] = useSmartTable<DeptRow>({
  id: 'smart-sys-dept-dingtalk-sync',
  customConfig: { storage: true },
  columns: [
    { type: 'checkbox', width: 48 },
    { field: 'deptName', title: '部门名称', treeNode: true, minWidth: 260 },
    { field: 'deptId', title: '钉钉部门ID', width: 180 },
    {
      field: 'synced',
      title: '是否已同步',
      width: 110,
      formatter: ({ cellValue }) => (cellValue ? '已同步' : '未同步'),
      dynamicClass: ({ row }) =>
        row.synced ? 'text-color--success-bold' : 'text-color--warning-bold',
    },
    {
      field: 'loaded',
      title: '下级状态',
      width: 140,
      slots: { default: 'children-state' },
      dynamicClass: ({ row }) => {
        if (row.loading) return 'text-color--link-bold';
        if (row.loadFailed) return 'text-color--danger-bold';
        if (!row.loaded) return 'text-color--warning-bold';
        return row.hasChild
          ? 'text-color--success-bold'
          : 'text-muted-foreground font-bold';
      },
    },
  ],
  border: true,
  height: 'auto',
  useSearchForm: false,
  pagerConfig: false,
  rowConfig: { keyField: 'deptId', isHover: true, isCurrent: true },
  checkboxConfig: {
    // 仅对已加载节点联动；行字段让懒加载后的自动勾选也能更新提交集合。
    checkStrictly: false,
    checkField: 'checked',
    isShiftKey: true,
    checkMethod: () => !loading.value && !syncing.value,
  },
  treeConfig: {
    rowField: 'key',
    childrenField: 'children',
    hasChildField: 'hasChild',
    lazy: true,
    loadMethod: ({ row }) => loadChildren(row),
    toggleMethod: () => !loading.value && !syncing.value,
  },
  toolbarConfig: {
    // 动态按钮状态由插槽维护，工具栏配置保持固定。
    buttons: [{ slot: 'sync-actions' }],
  },
});

/** 仅展开内存中的已加载节点，用于全选和阻止加载期间提交，不发起请求。 */
function flattenRows(rows: DeptRow[]): DeptRow[] {
  return rows.flatMap((row) => [row, ...flattenRows(row.children)]);
}

/** 收集勾选部门及其祖先，只提交同步字段；半选祖先不会带入未勾选的兄弟节点。 */
function collectDepartments(rows: DeptRow[]): DeptDingtalkDepartment[] {
  return rows.flatMap((row) => {
    const children = collectDepartments(row.children);
    return row.checked || children.length > 0
      ? [
          {
            deptId: row.deptId,
            parentId: row.parentId ?? null,
            deptName: row.deptName,
          },
          ...children,
        ]
      : [];
  });
}

/** 按完整同级列表编号，只刷新同步路径涉及的组，不按勾选结果重新编号。 */
function collectOrders(
  rows: DeptRow[],
  departments: DeptDingtalkDepartment[],
): DeptDingtalkOrder[] {
  const parentIds = new Set(
    departments
      .filter(
        (department) =>
          department.parentId !== null && department.parentId !== undefined,
      )
      .map((department) => String(department.parentId)),
  );
  return flattenRows(rows)
    .filter((row) => row.loaded && parentIds.has(row.key))
    .flatMap((row) =>
      row.children.map((child, index) => ({
        deptId: child.deptId,
        parentId: row.deptId,
        seq: Number(child.order ?? index + 1),
      })),
    );
}

const loadedRows = computed(() => flattenRows(nodes.value));
const checkedKeys = computed(() =>
  loadedRows.value.filter((row) => row.checked).map((row) => row.key),
);
const loadingChildren = computed(() =>
  loadedRows.value.some((row) => row.loading),
);

/** 外部ID统一为字符串，避免Long精度损失；不提前查询节点是否存在下级。 */
function createRows(data: DeptDingtalkNode[]): DeptRow[] {
  return data.map((node) => ({
    ...node,
    checked: false,
    children: [],
    hasChild: true,
    key: String(node.deptId),
    loaded: false,
    loading: false,
    loadFailed: false,
  }));
}

/** 清除旧范围并自动展开起点，仅预加载第二级，其余部门仍按需加载。 */
async function loadPreview() {
  const version = ++requestVersion;
  nodes.value = [];
  loading.value = true;
  loadFailed.value = false;
  try {
    // reloadData同时清除旧范围的勾选和懒加载缓存，不能沿用相同外部ID的旧状态。
    await tableApi.getGrid().reloadData([]);
    if (version !== requestVersion) return;
    const result = await previewDingtalkApi(
      scope.value === 'current' ? target.value.deptId : undefined,
    );
    if (version !== requestVersion) return;
    nodes.value = createRows(result);
    await tableApi.getGrid().reloadData(nodes.value);
    if (version !== requestVersion) return;
    // 根节点已就绪后开放展开，由懒加载入口读取直属下级，不递归展开。
    loading.value = false;
    await tableApi.getGrid().setTreeExpand(nodes.value, true);
  } catch {
    // 请求层负责错误提示，弹窗保留重试入口，防止使用旧范围继续提交。
    if (version === requestVersion) loadFailed.value = true;
  } finally {
    if (version === requestVersion) loading.value = false;
  }
}

/** 由SmartTable首次展开时调用；拒绝旧范围响应，失败交由表格保留手动重试入口。 */
async function loadChildren(row: DeptRow): Promise<DeptRow[]> {
  const version = requestVersion;
  row.loading = true;
  row.loadFailed = false;
  try {
    const result = await previewDingtalkApi(
      scope.value === 'current' ? target.value.deptId : undefined,
      row.deptId,
    );
    if (version !== requestVersion) throw new Error('组织范围已切换');
    const children = createRows(result);
    row.loaded = true;
    row.hasChild = children.length > 0;
    return children;
  } catch (error) {
    // 不自动重试，避免限流后持续调用；VXE会清除本次加载状态，允许再次展开。
    if (version === requestVersion) row.loadFailed = true;
    throw error;
  } finally {
    row.loading = false;
  }
}

/** 全选仅作用于已加载节点，不触发下级查询，也不隐式包含未加载部门。 */
async function selectAll(checked: boolean) {
  await (checked
    ? tableApi.getGrid().setCheckboxRow(loadedRows.value, true)
    : tableApi.getGrid().clearCheckboxRow());
}

const [Modal, modalApi] = useVbenModal<ModalData>({
  title: '同步钉钉',
  confirmText: '确认同步',
  confirmDisabled: true,
  draggable: true,
  async onOpened() {
    target.value = { ...modalApi.getData() };
    scope.value = target.value.deptId ? 'current' : 'all';
    await loadPreview();
  },
  onClosed() {
    requestVersion++;
    nodes.value = [];
    loading.value = false;
  },
  async onConfirm() {
    if (loading.value || loadingChildren.value || syncing.value) return;
    if (checkedKeys.value.length === 0) {
      warnMessage('请选择需要同步的部门');
      return;
    }
    const deptId = scope.value === 'current' ? target.value.deptId : undefined;
    const departments = collectDepartments(nodes.value);
    const orders = collectOrders(nodes.value, departments);
    syncing.value = true;
    modalApi.lock();
    try {
      const result = await syncDingtalkApi(deptId, departments, orders);
      successMessage(
        `同步完成，新增 ${result.createdCount} 个部门，更新 ${result.updatedCount} 个部门`,
      );
      modalApi.close();
      emit('operationSuccess');
    } finally {
      syncing.value = false;
      modalApi.unlock();
    }
  },
});

watch([loading, loadingChildren, checkedKeys], () => {
  modalApi.setState({
    confirmDisabled:
      loading.value || loadingChildren.value || checkedKeys.value.length === 0,
  });
});
</script>

<template>
  <Modal class="h-[70vh] w-[800px]" content-class="flex min-h-0 flex-col">
    <div class="flex min-h-0 flex-1 flex-col gap-3">
      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <span>同步范围：</span>
        <RadioGroup
          v-if="target.deptId"
          v-model:value="scope"
          :disabled="syncing"
          :options="scopeOptions"
          option-type="button"
          @change="loadPreview"
        />
        <span v-else>全部组织</span>
      </div>
      <Alert
        class="shrink-0"
        message="默认展示两级部门，其余下级展开后加载。勾选父部门会联动已加载下级；同步勾选部门及必要上级，并按完整同级列表更新已有兄弟部门的排序，未勾选的兄弟部门只调整排序，不新增或修改其他信息。"
        show-icon
        type="info"
      />
      <Alert
        v-if="loadFailed"
        class="shrink-0"
        message="组织结构加载失败，请重新加载后再同步。"
        show-icon
        type="warning"
      />
      <SmartTable class="min-h-0 flex-1" :loading="loading">
        <template #sync-actions>
          <div class="flex flex-wrap items-center gap-2">
            <SmartIconButton
              :disabled="loading || loadingChildren || syncing"
              color="green"
              variant="outlined"
              size="small"
              pre-icon="ant-design:check-square-outlined"
              @click="selectAll(true)"
            >
              全选已加载
            </SmartIconButton>
            <SmartIconButton
              :disabled="loading || loadingChildren || syncing"
              color="orange"
              variant="outlined"
              size="small"
              pre-icon="ant-design:clear-outlined"
              @click="selectAll(false)"
            >
              清空
            </SmartIconButton>
            <SmartIconButton
              :disabled="loadingChildren || syncing"
              :loading="loading"
              type="primary"
              size="small"
              pre-icon="ant-design:reload-outlined"
              @click="loadPreview"
            >
              重新加载
            </SmartIconButton>
            <span class="text-muted-foreground">
              已勾选 {{ checkedKeys.length }} 个部门
            </span>
          </div>
        </template>
        <template #children-state="{ row }">
          <span v-if="row.loading">加载中</span>
          <span v-else-if="row.loadFailed">加载失败，可重试</span>
          <span v-else-if="!row.loaded">展开后加载</span>
          <span v-else>{{ row.hasChild ? '已加载' : '无下级' }}</span>
        </template>
      </SmartTable>
    </div>
  </Modal>
</template>
