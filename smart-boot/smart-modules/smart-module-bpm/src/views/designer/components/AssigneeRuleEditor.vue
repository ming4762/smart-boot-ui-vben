<script setup lang="ts">
import type { BpmAssigneeRule } from '../../../components/bpmn/extensions/assignee-rule-codec';
import type { BpmAssigneeRuleType } from '../../../types/bpm';
/** 单条规则的受控表单；切换类型替换整个规则，清除不适用的目标和变量，保留通用说明。 */
import type { BpmDirectoryType } from '../BpmDesignerView.api';

import { computed } from 'vue';

import { $t } from '@vben/locales';

import { FormItem, Input, Select } from 'antdv-next';

import AssigneeTargetSelect from './AssigneeTargetSelect.vue';

const props = defineProps<{ rule: BpmAssigneeRule; disabled: boolean }>();
const emit = defineEmits<{ change: [rule: BpmAssigneeRule] }>();
// 与后端枚举保持一致，不开放任意处理器名称。
const types: BpmAssigneeRuleType[] = [
  'USER',
  'ROLE',
  'USER_GROUP',
  'INITIATOR',
  'INITIATOR_DEPARTMENT_LEADER',
  'DEPARTMENT_LEADER',
  'PROCESS_VARIABLE',
];
const typeOptions = computed(() =>
  types.map((value) => ({
    value,
    label: $t(`bpm.designer.assignee.types.${value}`),
  })),
);
const directoryType = computed(() =>
  ['DEPARTMENT_LEADER', 'ROLE', 'USER', 'USER_GROUP'].includes(props.rule.type)
    ? (props.rule.type as BpmDirectoryType)
    : undefined,
);
/** 切换规则类型时清空旧目标和变量，保留说明。 */
function changeType(value: unknown): void {
  const type = types.find((item) => item === value);
  if (props.disabled || !type) {
    return;
  }
  emit('change', {
    type,
    targetIds: [],
    description: props.rule.description,
    ...(type === 'PROCESS_VARIABLE' ? { variableName: '' } : {}),
  });
}
/** 输入仅修改本地规则快照，应用时由现有编解码器统一校验。 */
function changeText(
  field: 'description' | 'variableName',
  value: string,
): void {
  if (props.disabled) {
    return;
  }
  emit('change', {
    ...props.rule,
    [field]: value,
  });
}
</script>

<template>
  <div>
    <FormItem :label="$t('bpm.designer.assignee.type')">
      <Select
        :value="rule.type"
        :disabled="disabled"
        data-property="rule-type"
        :aria-label="$t('bpm.designer.assignee.type')"
        :options="typeOptions"
        @change="changeType"
      />
    </FormItem>
    <AssigneeTargetSelect
      v-if="directoryType"
      :key="directoryType"
      :type="directoryType"
      :value="rule.targetIds"
      :disabled="disabled"
      @change="emit('change', { ...rule, targetIds: $event })"
    />
    <FormItem
      v-if="rule.type === 'PROCESS_VARIABLE'"
      :label="$t('bpm.designer.assignee.variable')"
    >
      <Input
        :value="rule.variableName ?? ''"
        :disabled="disabled"
        :maxlength="64"
        data-property="rule-variable"
        :aria-label="$t('bpm.designer.assignee.variable')"
        autocomplete="off"
        @update:value="changeText('variableName', $event)"
      />
    </FormItem>
    <FormItem :label="$t('bpm.designer.assignee.description')" class="!mb-0">
      <Input
        :value="rule.description ?? ''"
        :disabled="disabled"
        data-property="rule-description"
        :aria-label="$t('bpm.designer.assignee.description')"
        @update:value="changeText('description', $event)"
      />
    </FormItem>
  </div>
</template>
