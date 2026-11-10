<script setup lang="ts">
/** 两个用户管理入口共用：本地部门树确定范围，分页预览并增量同步直属人员。 */
import type { Recordable } from '@vben/types';

import type { DingtalkUserPreview } from './UserDingtalkSync.api';
import type { UserId } from './UserManagementPanel.types';

import { ref } from 'vue';

import { useSmartTable, useVbenModal } from '@vben/common-ui';

import { successMessage, warnMessage } from '@smart/common/utils';
import { SmartIconButton, SysDeptTree } from '@smart/components';
import { Alert } from 'antdv-next';

import {
  previewDingtalkUsersApi,
  syncDingtalkUsersApi,
} from './UserDingtalkSync.api';
import { getDeptListApi } from './UserManagementPanel.api';

/** 打开后固定租户；页面已选部门只用于初始定位。 */
interface ModalData {
  tenantId: UserId;
  deptId?: UserId;
}

/** SmartTable 使用独立行字段，提交时仍只取原始预览快照。 */
interface UserRow extends DingtalkUserPreview {
  dingtalkUserId: string;
  fullName: string;
  mobile?: null | string;
  email?: null | string;
}

const emit = defineEmits<{ operationSuccess: [] }>();
const target = ref<ModalData | null>(null);
const department = ref<null | Recordable<any>>(null);
// 钉钉只返回下一页游标，保留历史游标供上一页使用，无需响应式处理。
let cursors = [0];
let requestVersion = 0;

const [SmartTable, tableApi] = useSmartTable<UserRow>({
  id: 'sys-user-dingtalk-sync',
  customConfig: { storage: true },
  columns: [
    { type: 'checkbox', width: 46 },
    { field: 'fullName', title: '姓名', minWidth: 100 },
    { field: 'mobile', title: '手机号', width: 140 },
    { field: 'email', title: '邮箱', minWidth: 170 },
    { field: 'localName', title: '本地用户', minWidth: 100 },
    {
      field: 'action',
      title: '预计操作',
      width: 110,
      formatter: ({ cellValue }) =>
        ({ NEW: '新增', LINK: '关联', UPDATE: '已有用户', CONFLICT: '冲突' })[
          cellValue as DingtalkUserPreview['action']
        ],
      dynamicClass: ({ row }) =>
        row.action === 'CONFLICT'
          ? 'text-color--danger-bold'
          : 'text-color--success-bold',
    },
    { field: 'reason', title: '说明', minWidth: 260 },
  ],
  height: 'auto',
  border: true,
  showOverflow: 'tooltip',
  rowConfig: { keyField: 'dingtalkUserId', isHover: true, isCurrent: true },
  checkboxConfig: {
    isShiftKey: true,
    trigger: 'row',
    rowTrigger: 'single',
    checkMethod: ({ row }) => row.action !== 'CONFLICT',
  },
  useSearchForm: false,
  pagerConfig: {
    pageSize: 50,
    layouts: ['PrevPage', 'Number', 'NextPage'],
  },
  toolbarConfig: { buttons: [{ slot: 'sync-actions' }] },
});

/** 接口返回的本地关联直接决定可选部门，无需另做名称匹配或映射设置。 */
async function loadDepartments() {
  const current = target.value;
  if (!current) return [];
  const departments = await getDeptListApi(current.tenantId);
  if (current !== target.value) return [];
  const initial = departments.find(
    (item) => String(item.deptId) === String(current.deptId),
  );
  if (initial?.dingtalkDeptId) {
    department.value = initial;
    void loadPage(0);
  }
  return departments.map((item) => ({
    ...item,
    disabled: !item.dingtalkDeptId,
  }));
}

/** 选择部门后只加载直属人员，旧部门响应不得覆盖新选择。 */
function selectDepartment(_: UserId[], { selectedNodes }: any) {
  department.value = selectedNodes[0] ?? null;
  void loadPage(0);
}

/** 按游标加载当前页，弹窗统一管理等待状态；忽略关闭前发出的旧请求。 */
async function loadPage(index: number) {
  const version = ++requestVersion;
  if (index === 0) {
    cursors = [0];
    tableApi.setPagerConfig({ currentPage: 1, total: 0 });
  }
  const tenantId = target.value?.tenantId;
  const deptId = department.value?.deptId;
  modalApi.setState({ loading: true, confirmDisabled: true });
  try {
    await tableApi.getGrid().reloadData([]);
    if (!tenantId || !deptId) return;
    const result = await previewDingtalkUsersApi(
      { tenantId, deptId },
      cursors[index] ?? 0,
      index * 50,
    );
    if (version !== requestVersion) return;
    // 钉钉无总数，分页边界只开放到下一页；不显示总数，也不提供任意跳页。
    tableApi.setPagerConfig({
      currentPage: index + 1,
      total: (index + 1 + Number(result.hasMore)) * 50,
    });
    cursors[index + 1] = result.nextCursor;
    await tableApi
      .getGrid()
      .reloadData(result.records.map((item) => ({ ...item, ...item.user })));
  } finally {
    if (version === requestVersion) {
      modalApi.setState({ loading: false, confirmDisabled: false });
    }
  }
}

const [Modal, modalApi] = useVbenModal<ModalData>({
  title: '同步钉钉用户',
  confirmText: '同步选中用户',
  onOpened() {
    const data = modalApi.getData();
    // 未传入弹窗数据时不加载部门，避免生成缺少租户的同步目标。
    target.value = data ? { ...data } : null;
    tableApi.setPagerConfig({ currentPage: 1, total: 0 });
  },
  onClosed() {
    ++requestVersion;
    target.value = null;
    department.value = null;
    modalApi.setState({ loading: false, confirmDisabled: false });
  },
  async onConfirm() {
    const tenantId = target.value?.tenantId;
    const deptId = department.value?.deptId;
    const selected: UserRow[] = tableApi.getGrid().getCheckboxRecords();
    if (!tenantId || !deptId || selected.length === 0) {
      warnMessage('请选择部门及需要同步的用户');
      return;
    }
    modalApi.lock();
    try {
      const result = await syncDingtalkUsersApi(
        { tenantId, deptId },
        selected.map((row) => row.user),
      );
      successMessage(
        `已处理 ${selected.length} 名用户：新增 ${result.createdCount}，关联 ${result.linkedCount}，资料更新 ${result.updatedCount}`,
      );
      modalApi.close();
      emit('operationSuccess');
    } finally {
      modalApi.unlock();
    }
  },
});
</script>

<template>
  <Modal class="h-[75vh] w-[1250px]" content-class="flex min-h-0 flex-col">
    <div class="flex min-h-0 flex-1 flex-col gap-3">
      <Alert
        message="选择已同步的钉钉部门，仅同步直属人员。全选只作用于当前页；保留其他部门关系，不创建登录账号。"
        show-icon
        type="info"
        class="shrink-0"
      />
      <div class="flex min-h-0 flex-1 gap-3">
        <div class="flex w-[260px] shrink-0 flex-col border-r pr-3">
          <div class="mb-2 text-sm font-medium">
            选择部门（灰色部门尚未关联钉钉）
          </div>
          <SysDeptTree
            v-if="target"
            class="min-h-0 flex-1"
            :load-departments="loadDepartments"
            :selected-keys="department ? [department.deptId] : []"
            @select="selectDepartment"
          />
        </div>
        <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
          <div class="shrink-0 font-medium">
            {{
              department
                ? `当前部门：${department.deptName}`
                : '请在左侧选择已同步的钉钉部门'
            }}
          </div>
          <SmartTable
            class="min-h-0 flex-1"
            @page-change="loadPage($event.currentPage - 1)"
          >
            <template #sync-actions>
              <SmartIconButton
                pre-icon="ant-design:reload-outlined"
                size="small"
                type="primary"
                :disabled="!department"
                @click="loadPage(0)"
              >
                重新加载
              </SmartIconButton>
            </template>
          </SmartTable>
        </div>
      </div>
    </div>
  </Modal>
</template>
