<script setup lang="ts">
/** 实例只读详情：绑定发布版本、引擎进度与历史证据；管理入口支持取消，工作台按后端能力办理/撤回；写操作仍由后端重新授权。 */
import type {
  BpmApprovalDetail,
  BpmAssigneeEvidence,
  BpmId,
  BpmProgress,
} from '../../types/bpm';
import type {
  BpmViewerHandle,
  BpmViewerHighlights,
  BpmViewerState,
} from '../../types/viewer';

import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  ref,
  watch,
} from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { $t } from '@vben/locales';
import { useAccessStore, useUserStore } from '@vben/stores';

import { assertBpmId } from '../../ids';
import { BPM_PERMISSIONS } from '../../permissions';
import {
  approveBpmTaskApi,
  getBpmApprovalDetailApi,
  rejectBpmTaskApi,
} from '../workbench/BpmWorkbenchView.api';
import {
  cancelBpmInstanceApi,
  getBpmInstanceProgressApi,
  withdrawBpmInstanceApi,
} from './BpmInstanceListView.api';

const props = defineProps<{ processInstanceId: BpmId; workbench?: boolean }>();
const emit = defineEmits<{ changed: [] }>();
const BpmnViewer = defineAsyncComponent(
  () => import('../../components/bpmn/BpmnViewer.vue'),
);
const access = useAccessStore();
const user = useUserStore();
const allowed = computed(
  () => has(BPM_PERMISSIONS.instance.get) || has(BPM_PERMISSIONS.workbench.get),
);
const detail = ref<BpmApprovalDetail>();
const progress = ref<BpmProgress>();
const viewer = ref<BpmViewerHandle>();
const loading = ref(false);
const submitting = ref(false);
const failed = ref(false);
const progressFailed = ref(false);
const notice = ref('');
const reason = ref('');
// 复用同一确认框串行处理四种操作，避免并行提交产生相互覆盖的能力快照。
const action = ref<'APPROVE' | 'CANCEL' | 'REJECT' | 'WITHDRAW'>('CANCEL');
const taskId = ref<BpmId>('');
const workbenchNotice = ref('');
const canWithdraw = computed(
  () =>
    props.workbench &&
    allowed.value &&
    has(BPM_PERMISSIONS.instance.withdraw) &&
    detail.value?.canWithdraw === true &&
    detail.value.process.status === 'RUNNING',
);
const actionTitle = computed(() =>
  action.value === 'CANCEL'
    ? $t('bpm.instancePage.cancelTitle')
    : $t(`bpm.workbenchPage.actions.${action.value}`),
);
const invalidReason = ref(false);
const confirming = ref(false);
const busy = computed(
  () => loading.value || submitting.value || confirming.value,
);
const canCancel = computed(
  () =>
    allowed.value &&
    has(BPM_PERMISSIONS.instance.manage) &&
    has(BPM_PERMISSIONS.instance.cancel) &&
    !progressFailed.value &&
    detail.value?.canCancel === true &&
    detail.value.process.status === 'RUNNING',
);
const document = computed(() =>
  detail.value
    ? {
        key: `${detail.value.process.processInstanceId}:${detail.value.definition.modelVersionId}`,
        xml: detail.value.definition.bpmnXml,
      }
    : undefined,
);
let version = 0;
let disposed = false;
const [CancelModal, cancelModal] = useVbenModal({
  fullscreenButton: false,
  onConfirm: () => {
    void submit();
  },
  onCancel: () => {
    cancelModal.close();
  },
  onOpenChange: (open) => {
    confirming.value = open;
  },
});

/** 功能权限只控制入口；实例关系、租户和最新状态由服务端核验。 */
function has(permission: string): boolean {
  return access.accessCodes.includes(permission);
}

/** 更换实例/身份/权限或卸载后，任何旧读取或取消结果均不得更新当前详情。 */
function current(request: number): boolean {
  return !disposed && request === version && allowed.value;
}

/**
 * 顺序读取同一实例详情和进度；跨接口状态不一致时保留版本图但不高亮过期进度。
 * @param updated 审批成功返回的完整详情；省略时读取最新详情
 * @returns 读取完成；失败显示重试，绝不以最新模型替代绑定版本
 */
async function load(updated?: BpmApprovalDetail): Promise<void> {
  if (!allowed.value || busy.value) {
    return;
  }
  const request = ++version;
  const id = String(props.processInstanceId);
  detail.value = undefined;
  progress.value = undefined;
  failed.value = false;
  progressFailed.value = false;
  loading.value = true;
  try {
    assertBpmId(id);
    if (id === '0') {
      throw new TypeError('Expected positive instance ID');
    }
    // 审批接口已经返回完整详情，直接采用其结果，不追加模型查询或重复 detail 请求。
    const result = updated ?? (await getBpmApprovalDetailApi(id));
    if (String(result.process.processInstanceId) !== id) {
      throw new TypeError('Detail context mismatch');
    }
    if (!current(request)) {
      return;
    }
    detail.value = result;
    try {
      const state = await getBpmInstanceProgressApi(id);
      if (
        String(state.processInstanceId) !== id ||
        state.tenantId !== result.process.tenantId ||
        state.processDefinitionKey !== result.process.processDefinitionKey ||
        state.businessKey !== result.process.businessKey ||
        state.status !== result.process.status
      ) {
        throw new TypeError('Progress context or state changed');
      }
      if (current(request)) {
        progress.value = state;
      }
    } catch {
      if (current(request)) {
        progressFailed.value = true;
      }
    }
  } catch {
    if (current(request)) {
      failed.value = true;
    }
  } finally {
    if (current(request)) {
      loading.value = false;
    }
  }
}

/** 只按实际进度标记用户任务；重复节点无法概括多次执行时显示未知，不猜测分支/连线或审批结论。 */
const highlights = computed<BpmViewerHighlights | undefined>(() => {
  if (!document.value || !progress.value) {
    return undefined;
  }
  const states = new Map<string, BpmViewerState>();
  for (const node of progress.value.nodes) {
    if (node.status === 'NOT_STARTED') {
      continue;
    }
    let state: BpmViewerState = 'cancelled';
    if (node.status === 'ACTIVE') {
      state = 'active';
    } else if (node.status === 'COMPLETED') {
      state = 'completed';
    }
    states.set(node.nodeKey, states.has(node.nodeKey) ? 'unknown' : state);
  }
  return {
    documentKey: document.value.key,
    elements: [...states].map(([id, state]) => ({ id, state })),
    legend: ['active', 'completed', 'cancelled', 'unknown'].map((state) => ({
      state: state as BpmViewerState,
      label: $t(`bpm.instancePage.graphStates.${state}`),
    })),
  };
});

/** 原始规则类型若不在首期七类中则显示原文；不猜测缺失的历史规则。 */
function ruleName(type: string): string {
  return [
    'DEPARTMENT_LEADER',
    'INITIATOR',
    'INITIATOR_DEPARTMENT_LEADER',
    'PROCESS_VARIABLE',
    'ROLE',
    'USER',
    'USER_GROUP',
  ].includes(type)
    ? $t(`bpm.designer.assignee.types.${type}`)
    : type;
}

/**
 * 展示解析证据中的审批人名称，旧证据缺失时保留原始 ID。
 * @param item 创建任务时保存的审批人快照
 * @returns 姓名、账号或原始审批人 ID
 */
function assigneeName(item: BpmAssigneeEvidence): BpmId {
  return (
    item.evidence?.resolvedUser.fullName ||
    item.evidence?.resolvedUser.username ||
    item.assigneeId
  );
}

/** 功能权限与服务端任务能力必须同时满足；管理权限、任务行状态不能代替实际资格。 */
function canDecide(id: BpmId, decision: 'APPROVE' | 'REJECT'): boolean {
  return !!(
    props.workbench &&
    allowed.value &&
    detail.value?.process.status === 'RUNNING' &&
    has(
      decision === 'APPROVE'
        ? BPM_PERMISSIONS.workbench.approve
        : BPM_PERMISSIONS.workbench.reject,
    ) &&
    detail.value.tasks.some(
      (task) => task.taskId === id && task.status === 'ACTIVE',
    ) &&
    detail.value.taskActions.some(
      (item) => item.taskId === id && item.allowedActions.includes(decision),
    )
  );
}

/** 确认与提交共享能力检查，打开确认框不视为后端已授权。 */
function canSubmit(next: typeof action.value, id: BpmId): boolean {
  if (next === 'CANCEL') {
    return canCancel.value;
  }
  if (next === 'WITHDRAW') {
    return canWithdraw.value;
  }
  return canDecide(id, next);
}

/** 确认框保留具体任务/实例身份；权限或实例变化由统一 watch 立即关闭。 */
function confirmAction(next: typeof action.value, id: BpmId = ''): void {
  if (busy.value || !canSubmit(next, id)) {
    return;
  }
  action.value = next;
  taskId.value = id;
  reason.value = '';
  invalidReason.value = false;
  cancelModal.open();
}

/**
 * 串行办理并核对响应上下文；失败也刷新能力，不自动重试可能已提交的写操作。
 * @returns 提交与刷新完成；异常通过页面提示，过期身份结果被忽略
 */
async function submit(): Promise<void> {
  const next = action.value;
  const id = taskId.value;
  if (
    submitting.value ||
    loading.value ||
    !detail.value ||
    !canSubmit(next, id)
  ) {
    return;
  }
  const text = reason.value.trim();
  if ((next !== 'APPROVE' && !text) || text.length > 500) {
    invalidReason.value = true;
    return;
  }
  const request = version;
  const original = detail.value;
  submitting.value = true;
  cancelModal.close();
  confirming.value = false;
  notice.value = '';
  workbenchNotice.value = '';
  let succeeded = false;
  let updated: BpmApprovalDetail | undefined;
  try {
    if (next === 'APPROVE' || next === 'REJECT') {
      const result =
        next === 'APPROVE'
          ? await approveBpmTaskApi({ taskId: id, opinion: text })
          : await rejectBpmTaskApi({ taskId: id, opinion: text });
      if (
        !sameProcess(result.process, original.process) ||
        result.definition.modelVersionId !==
          original.definition.modelVersionId ||
        result.definition.bpmnXml !== original.definition.bpmnXml ||
        !result.tasks.some(
          (task) =>
            task.taskId === id &&
            task.status === 'COMPLETED' &&
            task.outcome === next,
        ) ||
        (next === 'REJECT' && result.process.status !== 'REJECTED')
      ) {
        throw new TypeError('Decision context mismatch');
      }
      updated = result;
    } else {
      const result = await (
        next === 'CANCEL' ? cancelBpmInstanceApi : withdrawBpmInstanceApi
      )({
        processInstanceId: original.process.processInstanceId,
        reason: text,
      });
      if (
        !sameProcess(result, original.process) ||
        (result.stateChanged &&
          result.status !== (next === 'CANCEL' ? 'CANCELLED' : 'WITHDRAWN'))
      ) {
        throw new TypeError('Termination context mismatch');
      }
      if (current(request) && !result.stateChanged) {
        if (next === 'CANCEL') {
          notice.value = 'unchanged';
        } else {
          workbenchNotice.value = 'unchanged';
        }
      }
    }
    succeeded = true;
    if (current(request)) {
      if (next === 'CANCEL') {
        notice.value ||= 'cancelled';
      } else {
        workbenchNotice.value ||= 'succeeded';
      }
    }
  } catch {
    if (current(request)) {
      if (next === 'CANCEL') {
        notice.value = 'cancelFailed';
      } else {
        workbenchNotice.value = 'submitFailed';
      }
    }
  } finally {
    if (current(request)) {
      submitting.value = false;
    }
  }
  if (!current(request)) {
    return;
  }
  // 网络错误可能发生在提交之后；清除旧能力再读。成功审批使用返回详情，终止操作重新读取详情。
  const refreshRequest = version + 1;
  await load(updated);
  if (!current(refreshRequest)) {
    return;
  }
  if (succeeded && failed.value) {
    if (next === 'CANCEL') {
      notice.value = 'refreshFailed';
    } else {
      workbenchNotice.value = 'refreshFailed';
    }
  }
  emit('changed');
}

/** ID、租户、流程和业务定位必须完全一致，拒绝跨上下文结果覆盖当前页面。 */
function sameProcess(
  result: {
    processInstanceId: BpmId;
    tenantId: BpmId;
    processDefinitionKey: string;
    businessKey: string;
  },
  original: BpmApprovalDetail['process'],
): boolean {
  return (
    result.processInstanceId === original.processInstanceId &&
    result.tenantId === original.tenantId &&
    result.processDefinitionKey === original.processDefinitionKey &&
    result.businessKey === original.businessKey
  );
}

watch(
  [
    () => props.processInstanceId,
    () => props.workbench,
    () => access.accessCodes,
    () => user.userInfo,
  ],
  () => {
    version++;
    cancelModal.close();
    confirming.value = false;
    loading.value = false;
    submitting.value = false;
    detail.value = undefined;
    progress.value = undefined;
    failed.value = false;
    progressFailed.value = false;
    notice.value = '';
    workbenchNotice.value = '';
    reason.value = '';
    invalidReason.value = false;
    if (allowed.value) {
      void load();
    }
  },
  { immediate: true, deep: true, flush: 'sync' },
);
onBeforeUnmount(() => {
  disposed = true;
  version++;
  cancelModal.close();
});
</script>

<template>
  <section
    class="instance-detail"
    :aria-label="$t('bpm.instancePage.detail')"
    :aria-busy="loading || submitting"
  >
    <CancelModal :title="actionTitle">
      <p>
        {{
          action === 'CANCEL'
            ? $t('bpm.instancePage.cancelConfirm')
            : $t('bpm.workbenchPage.confirm')
        }}
      </p>
      <p v-if="taskId">{{ $t('bpm.instancePage.taskId') }}: {{ taskId }}</p>
      <p>{{ detail?.process.businessKey }} · {{ processInstanceId }}</p>
      <label>
        {{
          action === 'APPROVE'
            ? $t('bpm.workbenchPage.optionalOpinion')
            : $t('bpm.instancePage.reason')
        }}
        <textarea
          v-model="reason"
          data-field="cancel-reason"
          rows="3"
          maxlength="500"
        ></textarea>
      </label>
      <p v-if="invalidReason" role="alert">
        {{
          $t(
            action === 'APPROVE'
              ? 'bpm.workbenchPage.invalidOpinion'
              : 'bpm.instancePage.invalidReason',
          )
        }}
      </p>
    </CancelModal>
    <h2>{{ $t('bpm.instancePage.detail') }} · {{ processInstanceId }}</h2>
    <p v-if="!allowed" role="alert">{{ $t('bpm.forbidden') }}</p>
    <template v-else>
      <div class="actions">
        <button
          data-action="refresh-instance"
          :disabled="busy"
          @click="
            notice = '';
            workbenchNotice = '';
            load();
          "
        >
          {{ $t(loading ? 'bpm.loading' : 'bpm.instancePage.refresh') }}
        </button>
        <button
          v-if="canCancel"
          data-action="cancel-instance"
          :disabled="busy"
          @click="confirmAction('CANCEL')"
        >
          {{ $t('bpm.instancePage.cancelTitle') }}
        </button>
        <button
          v-if="canWithdraw"
          data-action="withdraw-instance"
          :disabled="busy"
          @click="confirmAction('WITHDRAW')"
        >
          {{ $t('bpm.workbenchPage.actions.WITHDRAW') }}
        </button>
      </div>
      <p v-if="workbenchNotice" role="status">
        {{ $t(`bpm.workbenchPage.${workbenchNotice}`) }}
      </p>
      <p v-if="notice" role="status">{{ $t(`bpm.instancePage.${notice}`) }}</p>
      <p v-if="failed" role="alert">
        {{ $t('bpm.instancePage.detailFailed') }}
      </p>
      <template v-if="detail">
        <dl class="summary">
          <div>
            <dt>{{ $t('bpm.instancePage.businessKey') }}</dt>
            <dd>{{ detail.process.businessKey }}</dd>
          </div>
          <div>
            <dt>{{ $t('bpm.instancePage.key') }}</dt>
            <dd>{{ detail.process.processDefinitionKey }}</dd>
          </div>
          <div>
            <dt>{{ $t('bpm.modelPage.status') }}</dt>
            <dd data-field="detail-status">
              {{ $t(`bpm.instancePage.statuses.${detail.process.status}`) }}
            </dd>
          </div>
          <div>
            <dt>{{ $t('bpm.instancePage.startTime') }}</dt>
            <dd>{{ detail.process.startTime }}</dd>
          </div>
          <div>
            <dt>{{ $t('bpm.instancePage.endTime') }}</dt>
            <dd>{{ detail.process.endTime || '—' }}</dd>
          </div>
          <div>
            <dt>{{ $t('bpm.instancePage.resultReason') }}</dt>
            <dd>{{ detail.process.resultReason || '—' }}</dd>
          </div>
          <div>
            <dt>{{ $t('bpm.release.version') }}</dt>
            <dd data-field="bound-version">
              v{{ detail.definition.version }} ·
              {{ detail.definition.modelVersionId }}
            </dd>
          </div>
        </dl>
        <h3>{{ $t('bpm.viewer.diagram') }}</h3>
        <p>{{ $t('bpm.instancePage.graphHint') }}</p>
        <p v-if="progressFailed" role="alert">
          {{ $t('bpm.instancePage.progressFailed') }}
        </p>
        <BpmnViewer
          v-if="document"
          ref="viewer"
          :document="document"
          :highlights="highlights"
        />
        <h3>{{ $t('bpm.instancePage.progress') }}</h3>
        <div v-if="progress" class="table-scroll">
          <table data-field="progress">
            <thead>
              <tr>
                <th>{{ $t('bpm.instancePage.node') }}</th>
                <th>{{ $t('bpm.modelPage.status') }}</th>
                <th>{{ $t('bpm.instancePage.assignee') }}</th>
                <th>{{ $t('bpm.instancePage.startTime') }}</th>
                <th>{{ $t('bpm.instancePage.endTime') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(node, index) in progress.nodes" :key="index">
                <td>
                  <button @click="viewer?.focusElement(node.nodeKey)">
                    {{ node.nodeName || node.nodeKey }}
                  </button>
                  <br />{{ node.nodeKey }}
                </td>
                <td>{{ $t(`bpm.instancePage.nodeStates.${node.status}`) }}</td>
                <td>{{ node.assigneeIds.join(', ') || '—' }}</td>
                <td>{{ node.startTime }}</td>
                <td>{{ node.endTime || '—' }}</td>
              </tr>
            </tbody>
          </table>
          <p v-if="progress.nodes.length === 0">{{ $t('bpm.empty') }}</p>
        </div>
        <h3>{{ $t('bpm.instancePage.tasks') }}</h3>
        <p>{{ $t('bpm.instancePage.taskHint') }}</p>
        <div class="table-scroll">
          <table data-field="tasks">
            <thead>
              <tr>
                <th>{{ $t('bpm.instancePage.node') }}</th>
                <th>{{ $t('bpm.instancePage.taskId') }}</th>
                <th>{{ $t('bpm.modelPage.status') }}</th>
                <th>{{ $t('bpm.instancePage.assignee') }}</th>
                <th>{{ $t('bpm.instancePage.outcome') }}</th>
                <th>{{ $t('bpm.instancePage.opinion') }}</th>
                <th v-if="workbench">{{ $t('bpm.modelPage.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="task in detail.tasks" :key="task.taskId">
                <td>
                  {{ task.taskName || task.taskDefinitionKey }}<br />{{
                    task.taskDefinitionKey
                  }}
                </td>
                <td>{{ task.taskId }}</td>
                <td>{{ $t(`bpm.instancePage.taskStates.${task.status}`) }}</td>
                <td>{{ task.assigneeId || '—' }}</td>
                <td>
                  {{ task.outcome || $t('bpm.instancePage.noConclusion') }}
                </td>
                <td>{{ task.opinion || '—' }}</td>
                <td v-if="workbench">
                  <div class="actions">
                    <button
                      v-if="canDecide(task.taskId, 'APPROVE')"
                      data-action="approve-task"
                      :disabled="busy"
                      @click="confirmAction('APPROVE', task.taskId)"
                    >
                      {{ $t('bpm.workbenchPage.actions.APPROVE') }}
                    </button>
                    <button
                      v-if="canDecide(task.taskId, 'REJECT')"
                      data-action="reject-task"
                      :disabled="busy"
                      @click="confirmAction('REJECT', task.taskId)"
                    >
                      {{ $t('bpm.workbenchPage.actions.REJECT') }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="detail.tasks.length === 0">{{ $t('bpm.empty') }}</p>
        </div>
        <h3>{{ $t('bpm.instancePage.operations') }}</h3>
        <div class="table-scroll">
          <table data-field="operations">
            <thead>
              <tr>
                <th>{{ $t('bpm.modelPage.actions') }}</th>
                <th>{{ $t('bpm.instancePage.taskId') }}</th>
                <th>{{ $t('bpm.instancePage.operator') }}</th>
                <th>{{ $t('bpm.instancePage.time') }}</th>
                <th>{{ $t('bpm.instancePage.opinion') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in detail.operations" :key="index">
                <td>
                  {{
                    $t(`bpm.instancePage.operationTypes.${item.operationType}`)
                  }}
                </td>
                <td>{{ item.taskId || '—' }}</td>
                <td>{{ item.operatorId }}</td>
                <td>{{ item.operationTime }}</td>
                <td>{{ item.opinion || '—' }}</td>
              </tr>
            </tbody>
          </table>
          <p v-if="detail.operations.length === 0">{{ $t('bpm.empty') }}</p>
        </div>
        <h3>{{ $t('bpm.instancePage.evidence') }}</h3>
        <p>{{ $t('bpm.instancePage.evidenceHint') }}</p>
        <p v-if="detail.assigneeSnapshots.length === 0">
          {{ $t('bpm.instancePage.noEvidence') }}
        </p>
        <details
          v-for="(item, index) in detail.assigneeSnapshots"
          :key="index"
          data-field="evidence"
        >
          <summary>
            {{ $t('bpm.instancePage.taskId') }} {{ item.taskId }} ·
            {{ assigneeName(item) }}
            · {{ ruleName(item.ruleType) }}
          </summary>
          <p>{{ $t('bpm.instancePage.assignee') }}: {{ item.assigneeId }}</p>
          <template v-if="item.evidence">
            <p>
              {{ $t('bpm.instancePage.rule') }}:
              {{ ruleName(item.evidence.ruleType) }} ·
              {{ item.evidence.targetIds.join(', ') || '—' }} ·
              {{ item.evidence.variableName || '—' }}
            </p>
            <p>{{ item.evidence.description }}</p>
            <p>
              {{ item.evidence.resolvedUser.fullName }} ·
              {{ item.evidence.resolvedUser.username }} ·
              {{ item.evidence.resolvedUser.userId }}
            </p>
            <p v-if="item.evidence.resolvedDepartment">
              {{ item.evidence.resolvedDepartment.departmentName }} ·
              {{ item.evidence.resolvedDepartment.departmentId }} ·
              {{ $t('bpm.instancePage.leader') }}
              {{ item.evidence.resolvedDepartment.leaderUserId || '—' }}
            </p>
            <p>
              {{ $t('bpm.instancePage.resolvedAt') }}:
              {{ item.evidence.resolvedAt }}
            </p>
          </template>
          <p v-else>{{ $t('bpm.instancePage.noEvidence') }}</p>
        </details>
      </template>
    </template>
  </section>
</template>

<style scoped>
.instance-detail {
  min-width: 0;
  overflow-wrap: anywhere;
}

h2,
h3 {
  margin: 18px 0 10px;
  font-weight: 600;
}

p {
  margin: 10px 0;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 12px;
  margin: 16px 0;
}

dt {
  color: hsl(var(--muted-foreground));
}

dd {
  margin: 4px 0 0;
  white-space: pre-wrap;
}

.table-scroll {
  max-width: 100%;
  overflow: auto;
}

table {
  width: 100%;
  min-width: 700px;
  border-collapse: collapse;
}

th,
td {
  padding: 8px;
  vertical-align: top;
  text-align: left;
  white-space: pre-wrap;
  border-bottom: 1px solid hsl(var(--border));
}

label {
  display: grid;
  gap: 6px;
}

button,
textarea {
  padding: 6px 10px;
  background: hsl(var(--background));
  border: 1px solid hsl(var(--border));
  border-radius: 4px;
}

button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

button:focus-visible,
textarea:focus-visible,
summary:focus-visible {
  outline: 2px solid hsl(var(--primary));
  outline-offset: 2px;
}

details {
  padding: 12px 0;
  border-bottom: 1px solid hsl(var(--border));
}

summary {
  cursor: pointer;
}
</style>
