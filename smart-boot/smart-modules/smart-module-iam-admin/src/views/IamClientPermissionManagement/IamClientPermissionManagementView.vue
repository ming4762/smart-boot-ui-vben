<script setup lang="ts">
import type { PermissionId } from '@smart-module/system';

import type { ManagedClient } from './IamClientPermissionManagementView.api';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { useAccess } from '@vben/access';
import { ResizableLayout } from '@vben/common-ui';

import ClientPermissionWorkspace from './components/ClientPermissionWorkspace.vue';
import ManagedClientList from './components/ManagedClientList.vue';
import { listManagedClientsApi } from './IamClientPermissionManagementView.api';
import { clientPermissionTabs } from './IamClientPermissionManagementView.config';

const route = useRoute();
const entryPath = route.path;
const requestedClientId = computed(() => {
  const id = route.query.clientId;
  return typeof id === 'number' || typeof id === 'string'
    ? String(id)
    : undefined;
});
const requestedTab = computed(() =>
  typeof route.query.tab === 'string' ? route.query.tab : undefined,
);

/** IAM Admin 客户端集中权限管理入口。客户端变化会清空租户与面板状态。 */
const { hasAccessByAuth } = useAccess();
const clients = ref<ManagedClient[]>([]);
const selected = ref<ManagedClient>();
const tenantId = ref<PermissionId>();
const loading = ref(false);
const failed = ref(false);
const activeTab = ref('user-access');
const controller = new AbortController();
onBeforeUnmount(() => controller.abort());

// 保留无权限入口用于提示，但默认选择和 URL 恢复只能使用有权限的页签。
const tabs = computed(() =>
  clientPermissionTabs.map((tab) => ({
    ...tab,
    disabled: !hasAccessByAuth(tab.permission),
  })),
);
const availableTabs = computed(() => tabs.value.filter((tab) => !tab.disabled));
/** 客户端变化销毁表单、行选择与勾选树，并重新要求选择目标租户。 */
function selectClient(client: ManagedClient) {
  if (String(selected.value?.clientId) === String(client.clientId)) {
    return;
  }
  selected.value = client;
  tenantId.value = undefined;
  activeTab.value = availableTabs.value[0]?.key ?? '';
}

/** 仅从服务端允许的客户端列表恢复链接范围，不信任 URL 中的客户端类型。 */
function restoreLocationScope() {
  // 缓存页面离开后不再跟随其他页面的查询参数变化。
  if (route.path !== entryPath || loading.value) {
    return;
  }
  const client = requestedClientId.value
    ? clients.value.find(
        (item) => String(item.clientId) === requestedClientId.value,
      )
    : clients.value[0];
  if (client) {
    selectClient(client);
  } else {
    selected.value = undefined;
    tenantId.value = undefined;
  }
  activeTab.value =
    availableTabs.value.find((tab) => tab.key === requestedTab.value)?.key ??
    availableTabs.value[0]?.key ??
    '';
}

watch([requestedClientId, requestedTab], restoreLocationScope);
watch(availableTabs, (availableTabs) => {
  if (!availableTabs.some((tab) => tab.key === activeTab.value)) {
    activeTab.value = availableTabs[0]?.key ?? '';
  }
});

/** 列表刷新失败时移除旧客户端，避免继续使用失效范围。 */
async function reload() {
  loading.value = true;
  failed.value = false;
  selected.value = undefined;
  tenantId.value = undefined;
  try {
    clients.value = await listManagedClientsApi(controller.signal);
  } catch {
    clients.value = [];
    failed.value = !controller.signal.aborted;
  } finally {
    loading.value = false;
    restoreLocationScope();
  }
}
onMounted(reload);
</script>

<template>
  <div class="page-container h-full min-h-[500px]">
    <ResizableLayout
      class="h-full"
      divider-size="5px"
      :first-size="280"
      resize-mode="preview"
      resizable
      size-unit="px"
    >
      <template #first>
        <ManagedClientList
          :clients="clients"
          :failed="failed"
          :loading="loading"
          :selected-client-id="selected?.clientId"
          @reload="reload"
          @select="selectClient"
        />
      </template>
      <template #second>
        <ClientPermissionWorkspace
          v-model:active-tab="activeTab"
          v-model:tenant-id="tenantId"
          :selected="selected"
          :tabs="tabs"
        />
      </template>
    </ResizableLayout>
  </div>
</template>
