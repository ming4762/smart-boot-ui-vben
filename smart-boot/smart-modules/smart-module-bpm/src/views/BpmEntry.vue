<script setup lang="ts">
/** BPM 最小入口：验证菜单、当前用户权限和首屏 API；完整操作页面后续扩展。 */
import type { BpmEntryArea, BpmId } from '../types/bpm';

import { computed, ref, watch } from 'vue';

import { Page } from '@vben/common-ui';
import { $t } from '@vben/locales';
import { useAccessStore } from '@vben/stores';

import { canAccessBpmEntry } from '../permissions';
import { listBpmCategoriesApi } from './category/BpmCategoryListView.api';
import { pageBpmInstancesApi } from './instance/BpmInstanceListView.api';
import { pageBpmModelsApi } from './model/BpmModelListView.api';
import { pageBpmTodoApi } from './workbench/BpmWorkbenchView.api';

/** 页面摘要行，不将标识符转为数字。 */
interface EntryRow {
  id: BpmId;
  label: string;
}
const props = defineProps<{ area: BpmEntryArea }>();
const accessStore = useAccessStore();
const allowed = computed(() =>
  canAccessBpmEntry(props.area, accessStore.accessCodes),
);
const loading = ref(false);
const loaded = ref(false);
const failed = ref(false);
const rows = ref<EntryRow[]>([]);
const total = ref(0);
let requestVersion = 0;
// 路由复用同一组件时，清空上一入口的数据，并阻止旧请求覆盖新入口。
watch([() => props.area, allowed], () => {
  requestVersion++;
  rows.value = [];
  total.value = 0;
  loaded.value = false;
  failed.value = false;
  loading.value = false;
});

/**
 * 获取当前入口的首屏摘要。
 * @returns 加载完成后的 Promise；请求错误由统一客户端提示，页面保留重试入口
 */
async function loadPreview(): Promise<void> {
  // 直达路径也检查权限；隐藏菜单不能替代接口或页面访问控制。
  if (!allowed.value || loading.value) {
    return;
  }
  const version = ++requestVersion;
  let previewRows: EntryRow[] = [];
  let previewTotal = 0;
  loading.value = true;
  failed.value = false;
  try {
    switch (props.area) {
      case 'category': {
        const result = await listBpmCategoriesApi();
        previewTotal = result.length;
        previewRows = result
          .slice(0, 20)
          .map((item) => ({ id: item.id, label: item.categoryName }));
        break;
      }
      case 'model': {
        const result = await pageBpmModelsApi({ page: 1, size: 20 });
        previewTotal = result.total;
        previewRows = result.records.map((item) => ({
          id: item.id,
          label: item.modelName,
        }));
        break;
      }
      case 'instance': {
        const result = await pageBpmInstancesApi({ page: 1, size: 20 });
        previewTotal = result.total;
        previewRows = result.records.map((item) => ({
          id: item.processInstanceId,
          label: item.businessKey,
        }));
        break;
      }
      case 'workbench': {
        const result = await pageBpmTodoApi({ page: 1, size: 20 });
        previewTotal = result.total;
        previewRows = result.records.map((item) => ({
          id: item.taskId,
          label: item.taskName || item.businessKey,
        }));
        break;
      }
    }
    if (version !== requestVersion || !allowed.value) {
      return;
    }
    rows.value = previewRows;
    total.value = previewTotal;
    loaded.value = true;
  } catch {
    if (version === requestVersion) {
      failed.value = true;
    }
  } finally {
    if (version === requestVersion) {
      loading.value = false;
    }
  }
}
</script>

<template>
  <Page :title="$t(`bpm.${area}`)">
    <section class="bg-card rounded-xl p-6">
      <p v-if="!allowed" role="alert">{{ $t('bpm.forbidden') }}</p>
      <template v-else>
        <button
          class="bg-primary text-primary-foreground rounded px-4 py-2"
          :disabled="loading"
          @click="loadPreview"
        >
          {{ $t(loading ? 'bpm.loading' : 'bpm.refresh') }}
        </button>
        <p v-if="failed" class="mt-4" role="alert">{{ $t('bpm.retry') }}</p>
        <template v-if="loaded && !failed">
          <p class="mt-4">{{ $t('bpm.total', { total }) }}</p>
          <p v-if="rows.length === 0">{{ $t('bpm.empty') }}</p>
          <ul v-else class="mt-4 space-y-2">
            <li v-for="row in rows" :key="row.id">{{ row.label }}</li>
          </ul>
        </template>
      </template>
    </section>
  </Page>
</template>
