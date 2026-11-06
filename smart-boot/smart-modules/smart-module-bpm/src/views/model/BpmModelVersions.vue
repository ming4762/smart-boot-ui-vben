<script setup lang="ts">
/** 版本入口和设计页复用的只读区域；只读取 listVersions，不额外要求模型 get 权限。 */
import type { BpmId, BpmModelVersion } from '../../types/bpm';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { $t } from '@vben/locales';
import { useAccessStore, useUserStore } from '@vben/stores';

import BpmnViewer from '../../components/bpmn/BpmnViewer.vue';
import { assertBpmId } from '../../ids';
import { BPM_PERMISSIONS } from '../../permissions';
import { listBpmModelVersionsApi } from './BpmModelListView.api';

const props = defineProps<{ modelId: BpmId }>();
const access = useAccessStore();
const user = useUserStore();
const allowed = computed(() =>
  access.accessCodes.includes(BPM_PERMISSIONS.model.listVersions),
);
const versions = ref<BpmModelVersion[]>([]);
const selectedId = ref<BpmId>('');
const selected = computed(() =>
  versions.value.find((item) => item.id === selectedId.value),
);
const loading = ref(false);
const failed = ref(false);
let sequence = 0;
let disposed = false;

/** 上下文变化立即清空原图；旧响应不能展示其他用户或模型的版本。 */
function current(request: number): boolean {
  return !disposed && request === sequence && allowed.value;
}

/**
 * 查询真实不可变版本，检查模型归属和重复标识；不回退到最新草稿。
 * @returns 读取完成；失败清空旧版本并提供重试
 */
async function load(): Promise<void> {
  if (!allowed.value || loading.value || disposed) {
    return;
  }
  const request = ++sequence;
  const id = String(props.modelId);
  versions.value = [];
  selectedId.value = '';
  failed.value = false;
  loading.value = true;
  try {
    assertBpmId(id);
    if (id === '0') {
      throw new TypeError('Expected positive model ID');
    }
    const result = await listBpmModelVersionsApi(id);
    if (!current(request)) {
      return;
    }
    if (
      result.some((item) => String(item.modelId) !== id) ||
      new Set(result.map((item) => item.id)).size !== result.length ||
      new Set(result.map((item) => item.version)).size !== result.length
    ) {
      throw new TypeError('Version context mismatch');
    }
    versions.value = result.toSorted((a, b) => b.version - a.version);
    selectedId.value = versions.value[0]?.id ?? '';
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

watch(
  [() => props.modelId, () => access.accessCodes, () => user.userInfo],
  () => {
    sequence++;
    versions.value = [];
    selectedId.value = '';
    loading.value = false;
    failed.value = false;
    void load();
  },
  { deep: true, immediate: true, flush: 'sync' },
);
onBeforeUnmount(() => {
  disposed = true;
  sequence++;
});
</script>

<template>
  <section class="versions" :aria-busy="loading">
    <h3>{{ $t('bpm.modelPage.versions') }}</h3>
    <p>{{ $t('bpm.modelPage.modelId') }}: {{ modelId }}</p>
    <p v-if="!allowed" role="alert">{{ $t('bpm.forbidden') }}</p>
    <template v-else>
      <button data-action="refresh-versions" :disabled="loading" @click="load">
        {{ $t('bpm.refresh') }}
      </button>
      <p v-if="loading" role="status">{{ $t('bpm.loading') }}</p>
      <p v-else-if="failed" role="alert">
        {{ $t('bpm.release.versionsFailed') }}
      </p>
      <p v-else-if="!versions.length" role="status">
        {{ $t('bpm.release.noVersions') }}
      </p>
      <label v-else>
        {{ $t('bpm.release.version') }}
        <select v-model="selectedId" data-field="version" :disabled="loading">
          <option v-for="item in versions" :key="item.id" :value="item.id">
            v{{ item.version }} · {{ item.publishedTime }}
          </option>
        </select>
      </label>
      <template v-if="selected">
        <p>
          {{ $t('bpm.release.publishedBy') }}: {{ selected.publishedUserId }} ·
          {{ $t('bpm.modelPage.key') }}: {{ selected.processDefinitionKey }}
        </p>
        <p>{{ $t('bpm.release.immutable') }}</p>
        <BpmnViewer
          :document="{
            key: `${modelId}:${selected.id}`,
            xml: selected.bpmnXml,
          }"
        />
      </template>
    </template>
  </section>
</template>

<style scoped>
.versions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

button,
select {
  align-self: flex-start;
  padding: 6px 10px;
  background: var(--background, #fff);
  border: 1px solid var(--border, #d9d9d9);
  border-radius: 4px;
}
</style>
