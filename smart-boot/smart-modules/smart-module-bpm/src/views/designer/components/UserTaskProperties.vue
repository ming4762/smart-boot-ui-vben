<script setup lang="ts">
/** 用户任务配置：规则和动作分别暂存于表单，应用时整组写入一个原生命令；旧原生分配须明确确认替换。 */
import type { BpmAssigneeRule } from '../../../components/bpmn/extensions/assignee-rule-codec';
import type { BpmTaskAction } from '../../../components/bpmn/extensions/task-action-codec';
import type { BpmTaskActions, BpmTaskAssignees } from '../../../types/designer';

import { computed, ref, watch } from 'vue';

import { $t } from '@vben/locales';

import { SmartIconButton } from '@smart/components';
import {
  Alert,
  Checkbox,
  CheckboxGroup,
  Collapse,
  Form,
  Switch,
  Tag,
} from 'antdv-next';

import { encodeAssigneeRules } from '../../../components/bpmn/extensions/assignee-rule-codec';
import { encodeTaskActions } from '../../../components/bpmn/extensions/task-action-codec';
import AssigneeRuleEditor from './AssigneeRuleEditor.vue';

const props = defineProps<{
  assignees: BpmTaskAssignees;
  actions: BpmTaskActions;
  disabled: boolean;
  formEditable: boolean;
}>();
const emit = defineEmits<{
  formEditableChange: [value: boolean];
  applyActions: [actions: BpmTaskAction[]];
  apply: [rules: BpmAssigneeRule[], replaceNative: boolean];
}>();
const panels = computed(() => [
  {
    key: 'assignees',
    label: $t('bpm.designer.assignee.title'),
    forceRender: true,
  },
  {
    key: 'actions',
    label: $t('bpm.designer.taskActions.title'),
    forceRender: true,
  },
]);
const rules = ref<BpmAssigneeRule[]>([]);
const replaceNative = ref(false);
const invalid = ref(false);
watch(
  () => props.assignees,
  (value) => {
    rules.value = value.rules.map((rule) => ({
      ...rule,
      targetIds: [...rule.targetIds],
    }));
    replaceNative.value = false;
    invalid.value = false;
  },
  { immediate: true },
);
// 顺序来自后端动作白名单，文案沿用国际化；不提供自由输入动作代码。
const actionOptions = ['APPROVE', 'REJECT'] as const;
const selectedActions = ref<BpmTaskAction[]>([]);
// 仅剩一个已选动作时禁止取消，保持至少一种审批动作的原有约束。
const onlySelectedAction = computed(() =>
  selectedActions.value.length === 1 ? selectedActions.value[0] : undefined,
);
const invalidActions = ref(false);
watch(
  () => props.actions,
  (value) => {
    selectedActions.value = [...value.values];
    invalidActions.value = false;
  },
  { immediate: true },
);
/** 动作单独应用，不要求重填审批人规则，也不触发旧分配迁移。 */
function applyActions(): void {
  if (props.disabled) {
    return;
  }
  try {
    encodeTaskActions(selectedActions.value);
    invalidActions.value = false;
    emit('applyActions', [...selectedActions.value]);
  } catch {
    invalidActions.value = true;
  }
}
/** 添加空用户规则仅改变表单，完整校验后才允许写入 XML。 */
function add(): void {
  if (!props.disabled && rules.value.length < 32) {
    rules.value.push({ type: 'USER', targetIds: [] });
  }
}
/** 防御性检查数量、目标和变量；失败时保留表单及画布。 */
function apply(): void {
  if (props.disabled || (props.assignees.native && !replaceNative.value)) {
    return;
  }
  try {
    encodeAssigneeRules(rules.value);
    invalid.value = false;
    emit(
      'apply',
      rules.value.map((rule) => ({ ...rule, targetIds: [...rule.targetIds] })),
      replaceNative.value,
    );
  } catch {
    invalid.value = true;
  }
}
</script>

<template>
  <section class="mb-4 space-y-2 border-b pb-4">
    <div class="flex items-center justify-between gap-3">
      <span>{{ $t('bpm.definitionEditor.formEditable') }}</span>
      <Switch
        :checked="formEditable"
        :disabled="disabled"
        :aria-label="$t('bpm.definitionEditor.formEditable')"
        data-property="form-editable"
        @change="emit('formEditableChange', $event === true)"
      />
    </div>
    <p class="text-muted-foreground text-xs leading-5">
      {{ $t('bpm.definitionEditor.formEditableHint') }}
    </p>
  </section>
  <Collapse
    :items="panels"
    :default-active-key="['assignees']"
    :bordered="false"
    class="!bg-transparent"
    expand-icon-placement="end"
  >
    <template #labelRender="{ item }">
      <span class="flex items-center gap-2 font-medium">
        {{ item.label }}
        <Tag v-if="item.key === 'assignees'" class="!m-0">
          {{ rules.length }}
        </Tag>
      </span>
    </template>
    <template #contentRender="{ item }">
      <section
        v-if="item.key === 'assignees'"
        class="space-y-3"
        :aria-label="$t('bpm.designer.assignee.title')"
      >
        <p class="text-muted-foreground text-xs leading-5">
          {{ $t('bpm.designer.assignee.hint') }}
        </p>
        <template v-if="assignees.native">
          <Alert
            type="warning"
            show-icon
            :title="$t('bpm.designer.assignee.nativeHint')"
          >
            <template #description>
              <output class="break-all">{{
                assignees.native.assignee || assignees.native.candidateUsers
              }}</output>
            </template>
          </Alert>
          <Checkbox
            v-model:checked="replaceNative"
            :disabled="disabled"
            data-property="replace-native"
          >
            {{ $t('bpm.designer.assignee.replaceNative') }}
          </Checkbox>
        </template>
        <Form layout="vertical" :disabled="disabled" @submit="apply">
          <div
            v-for="(rule, index) in rules"
            :key="index"
            class="bg-muted/20 mb-3 rounded-lg border p-3"
          >
            <div class="mb-3 flex items-center justify-between gap-2">
              <span class="text-muted-foreground text-xs font-medium">{{
                $t('bpm.designer.workspace.ruleIndex', { index: index + 1 })
              }}</span>
              <SmartIconButton
                type="text"
                danger
                size="small"
                :disabled="disabled"
                data-action="remove-rule"
                pre-icon="ant-design:delete-outlined"
                @click="rules.splice(index, 1)"
              >
                {{ $t('bpm.designer.assignee.remove') }}
              </SmartIconButton>
            </div>
            <AssigneeRuleEditor
              :rule="rule"
              :disabled="disabled"
              @change="rules[index] = $event"
            />
          </div>
          <div class="flex flex-wrap gap-2">
            <SmartIconButton
              :disabled="disabled || rules.length >= 32"
              data-action="add-rule"
              pre-icon="ant-design:plus-outlined"
              @click="add"
            >
              {{ $t('bpm.designer.assignee.add') }}
            </SmartIconButton>
            <SmartIconButton
              type="primary"
              html-type="submit"
              :disabled="disabled || (!!assignees.native && !replaceNative)"
              data-action="apply-assignees"
              pre-icon="ant-design:check-outlined"
            >
              {{ $t('bpm.designer.assignee.apply') }}
            </SmartIconButton>
          </div>
        </Form>
        <Alert
          v-if="invalid"
          type="error"
          show-icon
          :title="$t('bpm.designer.properties.invalidAssignee')"
        />
      </section>
      <section
        v-else
        class="space-y-3"
        :aria-label="$t('bpm.designer.taskActions.title')"
      >
        <p class="text-muted-foreground text-xs leading-5">
          {{ $t('bpm.designer.taskActions.hint') }}
        </p>
        <p role="status" class="text-muted-foreground text-xs leading-5">
          {{
            $t(
              props.actions.implicit
                ? 'bpm.designer.taskActions.defaultHint'
                : 'bpm.designer.taskActions.explicitHint',
            )
          }}
        </p>
        <Form layout="vertical" :disabled="disabled" @submit="applyActions">
          <CheckboxGroup
            v-model:value="selectedActions"
            class="mb-4 flex flex-wrap gap-4"
          >
            <Checkbox
              v-for="action in actionOptions"
              :key="action"
              :value="action"
              :data-property="`action-${action}`"
              :disabled="disabled || onlySelectedAction === action"
            >
              {{ $t(`bpm.designer.taskActions.${action}`) }}
            </Checkbox>
          </CheckboxGroup>
          <SmartIconButton
            type="primary"
            html-type="submit"
            block
            :disabled="disabled || selectedActions.length === 0"
            data-action="apply-actions"
            pre-icon="ant-design:check-outlined"
          >
            {{ $t('bpm.designer.taskActions.apply') }}
          </SmartIconButton>
        </Form>
        <Alert
          v-if="invalidActions"
          type="error"
          show-icon
          :title="$t('bpm.designer.properties.invalidActions')"
        />
      </section>
    </template>
  </Collapse>
</template>
