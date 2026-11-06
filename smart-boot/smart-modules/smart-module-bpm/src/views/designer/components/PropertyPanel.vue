<script setup lang="ts">
/** 属性面板使用 Antdv Next 表单编辑快照；点击应用后由画布执行原生命令，切换选区会丢弃未应用输入。 */
import type {
  BpmBasicProperties,
  BpmFlowCondition,
  BpmPropertyChange,
} from '../../../types/designer';

import { computed, ref, watch } from 'vue';

import { $t } from '@vben/locales';

import { SmartIconButton } from '@smart/components';
import {
  Alert,
  Empty,
  Form,
  FormItem,
  Input,
  Select,
  Tabs,
  Tag,
} from 'antdv-next';

import { buildCondition } from '../../../components/bpmn/extensions/condition';
import UserTaskProperties from './UserTaskProperties.vue';

const props = defineProps<{
  properties?: BpmBasicProperties;
  disabled: boolean;
  keyLocked: boolean;
  error: string;
}>();
const emit = defineEmits<{ apply: [change: BpmPropertyChange] }>();
// 面板显示业务名称，不向用户暴露内部 BPMN 类型标识。
const typeLabels: Record<string, string> = {
  'bpmn:Process': 'process',
  'bpmn:StartEvent': 'startEvent',
  'bpmn:EndEvent': 'endEvent',
  'bpmn:UserTask': 'userTask',
  'bpmn:ExclusiveGateway': 'exclusiveGateway',
  'bpmn:ParallelGateway': 'parallelGateway',
  'bpmn:SequenceFlow': 'sequenceFlow',
};
// 只展示当前元素适用的配置，减少属性区同时出现的表单。
const tabs = computed(() => [
  { key: 'basic', label: $t('bpm.designer.properties.title') },
  ...(props.properties?.assignees && props.properties.actions
    ? [{ key: 'task', label: $t('bpm.designer.workspace.approval') }]
    : []),
  ...(props.properties?.canCondition
    ? [{ key: 'condition', label: $t('bpm.designer.workspace.branch') }]
    : []),
]);
const id = ref('');
const name = ref('');
const condition = ref<BpmFlowCondition>({
  variable: '',
  operator: '',
  valueType: 'number',
  value: '',
});
// 操作符直接来自后端白名单；不允许自由输入表达式片段。
const operators = ['', '==', '!=', '>', '>=', '<', '<='] as const;
const operatorOptions = computed(() =>
  operators.map((value) => ({
    value,
    label: value || $t('bpm.designer.properties.variableOnly'),
  })),
);
const valueTypes = computed(() =>
  ['number', 'boolean', 'string'].map((value) => ({
    value,
    label: $t(`bpm.designer.properties.${value}`),
  })),
);
const preview = computed(() => {
  try {
    return buildCondition(condition.value);
  } catch {
    return '';
  }
});
watch(
  () => props.properties,
  (value) => {
    id.value = value?.id ?? '';
    name.value = value?.name ?? '';
    condition.value = value?.condition
      ? { ...value.condition }
      : {
          variable: '',
          operator: '',
          valueType: 'number',
          value: '',
        };
  },
  { immediate: true },
);
/** 用户切换标量类型时清空旧值；快照回显不经过该事件。 */
function resetValue(): void {
  condition.value.value = condition.value.valueType === 'boolean' ? 'true' : '';
}
</script>

<template>
  <aside
    class="bpmn-property-panel bg-card flex min-h-0 min-w-0 flex-col border-l"
    :aria-label="$t('bpm.designer.workspace.inspector')"
  >
    <header class="shrink-0 space-y-3 border-b px-4 py-4">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold">
          {{ $t('bpm.designer.workspace.inspector') }}
        </h2>
        <Tag v-if="properties" class="!m-0" color="blue">
          {{ $t(`bpm.designer.properties.${typeLabels[properties.type]}`) }}
        </Tag>
      </div>
      <p v-if="properties" class="text-sm font-medium break-all">
        {{ properties.name || properties.id }}
      </p>
      <p class="text-muted-foreground text-xs leading-5">
        {{ $t('bpm.designer.properties.applyHint') }}
      </p>
    </header>
    <Empty
      v-if="!properties"
      class="px-4"
      :image="Empty.PRESENTED_IMAGE_SIMPLE"
      :description="$t('bpm.designer.properties.multiple')"
    />
    <!-- 切换元素重建页签；同一元素切换页签保留尚未应用的输入。 -->
    <Tabs
      v-else
      :key="properties.id"
      class="min-h-0 flex-1"
      :items="tabs"
      :animated="false"
      :styles="{
        root: { display: 'flex', flexDirection: 'column', height: '100%' },
        header: { marginBottom: 0, paddingInline: '16px' },
        body: { minHeight: 0, flex: 1, overflowY: 'auto' },
      }"
    >
      <template #contentRender="{ item }">
        <div class="p-4">
          <Form
            v-if="item.key === 'basic'"
            layout="vertical"
            :disabled="disabled"
            @submit="emit('apply', { kind: 'basic', id, name })"
          >
            <FormItem
              :label="
                $t(
                  properties.type === 'bpmn:Process'
                    ? 'bpm.designer.properties.key'
                    : 'bpm.designer.properties.id',
                )
              "
              :extra="
                keyLocked && properties.type === 'bpmn:Process'
                  ? $t('bpm.designer.properties.keyLocked')
                  : undefined
              "
            >
              <Input
                v-model:value="id"
                data-property="id"
                :aria-label="
                  $t(
                    properties.type === 'bpmn:Process'
                      ? 'bpm.designer.properties.key'
                      : 'bpm.designer.properties.id',
                  )
                "
                :disabled="
                  disabled || (keyLocked && properties.type === 'bpmn:Process')
                "
                :maxlength="255"
                autocomplete="off"
              />
            </FormItem>
            <FormItem :label="$t('bpm.designer.properties.name')">
              <Input
                v-model:value="name"
                data-property="name"
                :aria-label="$t('bpm.designer.properties.name')"
              />
            </FormItem>
            <SmartIconButton
              type="primary"
              html-type="submit"
              block
              :disabled="disabled"
              data-action="apply-basic"
              pre-icon="ant-design:check-outlined"
            >
              {{ $t('bpm.designer.properties.apply') }}
            </SmartIconButton>
          </Form>
          <UserTaskProperties
            v-else-if="
              item.key === 'task' && properties.assignees && properties.actions
            "
            :key="properties.id"
            :assignees="properties.assignees"
            :actions="properties.actions"
            :form-editable="properties.formEditable ?? false"
            @form-editable-change="
              emit('apply', { kind: 'formEditable', value: $event })
            "
            :disabled="disabled"
            @apply-actions="emit('apply', { kind: 'actions', actions: $event })"
            @apply="
              (rules, replaceNative) =>
                emit('apply', { kind: 'assignees', rules, replaceNative })
            "
          />
          <section v-else-if="item.key === 'condition'" class="space-y-4">
            <p class="text-muted-foreground text-xs leading-5">
              {{ $t('bpm.designer.properties.branchHint') }}
            </p>
            <Alert
              v-if="properties.isDefault"
              type="info"
              show-icon
              :title="$t('bpm.designer.properties.defaultFlow')"
            />
            <SmartIconButton
              v-else-if="properties.canDefault"
              :disabled="disabled"
              data-action="set-default"
              pre-icon="ant-design:branches-outlined"
              @click="emit('apply', { kind: 'default' })"
            >
              {{ $t('bpm.designer.properties.setDefault') }}
            </SmartIconButton>
            <Form
              layout="vertical"
              :disabled="disabled || properties.isDefault"
              @submit="
                emit('apply', {
                  kind: 'condition',
                  condition: { ...condition },
                })
              "
            >
              <FormItem :label="$t('bpm.designer.properties.variable')">
                <Input
                  v-model:value="condition.variable"
                  data-property="variable"
                  :aria-label="$t('bpm.designer.properties.variable')"
                  :maxlength="64"
                  autocomplete="off"
                />
              </FormItem>
              <FormItem :label="$t('bpm.designer.properties.operator')">
                <Select
                  v-model:value="condition.operator"
                  data-property="operator"
                  :aria-label="$t('bpm.designer.properties.operator')"
                  :options="operatorOptions"
                />
              </FormItem>
              <template v-if="condition.operator">
                <FormItem :label="$t('bpm.designer.properties.valueType')">
                  <Select
                    v-model:value="condition.valueType"
                    data-property="value-type"
                    :aria-label="$t('bpm.designer.properties.valueType')"
                    :options="valueTypes"
                    @change="resetValue"
                  />
                </FormItem>
                <FormItem :label="$t('bpm.designer.properties.value')">
                  <Select
                    v-if="condition.valueType === 'boolean'"
                    v-model:value="condition.value"
                    data-property="boolean"
                    :aria-label="$t('bpm.designer.properties.value')"
                    :options="[
                      { value: 'true', label: 'true' },
                      { value: 'false', label: 'false' },
                    ]"
                  />
                  <Input
                    v-else
                    v-model:value="condition.value"
                    data-property="value"
                    :aria-label="$t('bpm.designer.properties.value')"
                    autocomplete="off"
                  />
                </FormItem>
              </template>
              <output
                v-if="preview"
                class="bg-muted mb-4 block rounded p-3 font-mono text-xs break-all"
              >
                {{ preview }}
              </output>
              <div class="flex flex-wrap gap-2">
                <SmartIconButton
                  type="primary"
                  html-type="submit"
                  :disabled="disabled || properties.isDefault"
                  data-action="apply-condition"
                  pre-icon="ant-design:check-outlined"
                >
                  {{ $t('bpm.designer.properties.applyCondition') }}
                </SmartIconButton>
                <SmartIconButton
                  :disabled="
                    disabled || properties.isDefault || !properties.condition
                  "
                  data-action="clear-condition"
                  pre-icon="ant-design:clear-outlined"
                  @click="emit('apply', { kind: 'condition' })"
                >
                  {{ $t('bpm.designer.properties.clearCondition') }}
                </SmartIconButton>
              </div>
            </Form>
          </section>
        </div>
      </template>
    </Tabs>
    <Alert
      v-if="error"
      class="mx-4 mb-4 shrink-0"
      type="error"
      show-icon
      :title="$t(`bpm.designer.properties.${error}`)"
    />
  </aside>
</template>

<style scoped>
.bpmn-property-panel :deep(.ant-form-item) {
  margin-bottom: 16px;
}

@media (max-width: 1024px) {
  .bpmn-property-panel {
    min-height: 360px;
    border-top: 1px solid hsl(var(--border));
    border-left: 0;
  }
}
</style>
