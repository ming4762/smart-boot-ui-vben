<script setup lang="ts">
/** 小型无损目录选择器；查询/回显失败只提示，不修改已选 ID，不加载整棵部门树。 */
import type {
  BpmDirectoryOption,
  BpmDirectoryType,
} from '../BpmDesignerView.api';

import { onBeforeUnmount, ref, watch } from 'vue';

import { Loading } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { SmartIconButton } from '@smart/components';
import { Alert, Checkbox, Empty, Input, SpaceCompact } from 'antdv-next';

import { listBpmAssigneeTargets } from '../BpmDesignerView.api';

const props = defineProps<{
  type: BpmDirectoryType;
  value: string[];
  disabled: boolean;
}>();
const emit = defineEmits<{ change: [ids: string[]] }>();
const keyword = ref('');
const appliedKeyword = ref('');
const options = ref<BpmDirectoryOption[]>([]);
const labels = ref<Record<string, string>>({});
const loading = ref(false);
const failed = ref(false);
const labelFailed = ref(false);
const page = ref(1);
const hasNext = ref(false);
const searched = ref(false);
let searchRequest = 0;
let labelRequest = 0;
let disposed = false;

/** 回显只补名称，不将返回列表作为已选值，避免失效/不可见对象被误删。 */
watch(
  () => [props.type, props.value] as const,
  async ([type, ids]) => {
    const request = ++labelRequest;
    labelFailed.value = false;
    const missing = ids.filter((id) => !(id in labels.value));
    if (missing.length === 0) {
      return;
    }
    try {
      const result = await listBpmAssigneeTargets(type, { ids: missing });
      if (disposed || request !== labelRequest) {
        return;
      }
      for (const option of result.options) {
        labels.value[option.id] = option.label;
      }
    } catch {
      if (!disposed && request === labelRequest) {
        labelFailed.value = true;
      }
    }
  },
  { immediate: true },
);

/** 只接受最近一次查询，组件卸载后不再写入状态。 */
async function search(nextPage = 1, term = keyword.value): Promise<void> {
  if (props.disabled || loading.value) {
    return;
  }
  const request = ++searchRequest;
  loading.value = true;
  failed.value = false;
  searched.value = true;
  options.value = [];
  try {
    const result = await listBpmAssigneeTargets(props.type, {
      keyword: term,
      page: nextPage,
    });
    if (disposed || request !== searchRequest) {
      return;
    }
    options.value = result.options;
    for (const option of result.options) {
      labels.value[option.id] = option.label;
    }
    if (props.value.every((id) => id in labels.value)) {
      labelFailed.value = false;
    }
    page.value = nextPage;
    appliedKeyword.value = term;
    hasNext.value = result.hasNext;
  } catch {
    if (!disposed && request === searchRequest) {
      failed.value = true;
      hasNext.value = false;
    }
  } finally {
    if (!disposed && request === searchRequest) {
      loading.value = false;
    }
  }
}

/** 选项 ID 已解析为字符串；不把查询结果覆盖整个选择，支持跨页多选。 */
function toggle(id: string): void {
  if (props.disabled || loading.value) {
    return;
  }
  emit(
    'change',
    props.value.includes(id)
      ? props.value.filter((value) => value !== id)
      : [...props.value, id],
  );
}
onBeforeUnmount(() => {
  disposed = true;
  searchRequest++;
  labelRequest++;
});
</script>

<template>
  <div class="mb-4 space-y-3">
    <ul v-if="value.length" class="space-y-1">
      <li
        v-for="id in value"
        :key="id"
        class="bg-muted/40 flex items-center justify-between gap-1 rounded px-2 py-1 text-xs"
      >
        <span class="min-w-0 break-all">
          {{ labels[id] || $t('bpm.designer.assignee.unresolved') }} ({{ id }})
        </span>
        <SmartIconButton
          type="text"
          size="small"
          class="shrink-0"
          :disabled="disabled || loading"
          :aria-label="$t('bpm.designer.assignee.removeTarget', { id })"
          pre-icon="ant-design:close-outlined"
          @click="toggle(id)"
        />
      </li>
    </ul>
    <SpaceCompact class="w-full">
      <Input
        v-model:value="keyword"
        :disabled="disabled || loading"
        :placeholder="$t('bpm.designer.assignee.searchName')"
        :aria-label="$t('bpm.designer.assignee.searchName')"
        @press-enter.prevent="search()"
      />
      <SmartIconButton
        :disabled="disabled || loading"
        :loading="loading"
        data-action="search-targets"
        pre-icon="ant-design:search-outlined"
        @click="search()"
      >
        {{ $t('bpm.designer.assignee.search') }}
      </SmartIconButton>
    </SpaceCompact>
    <Alert
      v-if="failed || labelFailed"
      type="warning"
      show-icon
      :title="$t('bpm.designer.assignee.queryFailed')"
    />
    <Loading
      v-if="searched"
      :spinning="loading"
      :text="$t('bpm.designer.assignee.loading')"
      class="min-h-16"
    >
      <template v-if="!loading && !failed">
        <Empty
          v-if="!options.length"
          :image="Empty.PRESENTED_IMAGE_SIMPLE"
          :description="$t('bpm.designer.assignee.empty')"
        />
        <div
          v-else
          class="max-h-60 space-y-2 overflow-y-auto rounded border p-2"
        >
          <Checkbox
            v-for="option in options"
            :key="option.id"
            class="!ms-0 flex w-full"
            :checked="value.includes(option.id)"
            :disabled="disabled"
            @change="toggle(option.id)"
          >
            <span class="text-xs break-all">
              {{ option.label }} ({{ option.id }})
            </span>
          </Checkbox>
        </div>
        <div class="mt-2 flex items-center justify-between gap-2">
          <SmartIconButton
            size="small"
            :disabled="disabled || page <= 1"
            pre-icon="ant-design:left-outlined"
            @click="search(page - 1, appliedKeyword)"
          >
            {{ $t('bpm.designer.assignee.previous') }}
          </SmartIconButton>
          <span class="text-muted-foreground text-xs tabular-nums">{{
            page
          }}</span>
          <SmartIconButton
            size="small"
            :disabled="disabled || !hasNext"
            post-icon="ant-design:right-outlined"
            @click="search(page + 1, appliedKeyword)"
          >
            {{ $t('bpm.designer.assignee.next') }}
          </SmartIconButton>
        </div>
      </template>
    </Loading>
  </div>
</template>
