<script setup lang="ts">
import type { PermissionId } from '@smart-module/system';

import type { ManagedApplication } from './IamApplicationPermissionManagementView.api';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { useAccess } from '@vben/access';
import { ResizableLayout } from '@vben/common-ui';

import ApplicationPermissionWorkspace from './components/ApplicationPermissionWorkspace.vue';
import ManagedApplicationList from './components/ManagedApplicationList.vue';
import { listManagedApplicationsApi } from './IamApplicationPermissionManagementView.api';
import { applicationPermissionTabs } from './IamApplicationPermissionManagementView.config';

const route = useRoute();
const entryPath = route.path;
const requestedApplicationId = computed(() => {
  const id = route.query.applicationId;
  return typeof id === 'number' || typeof id === 'string'
    ? String(id)
    : undefined;
});
const requestedTab = computed(() =>
  typeof route.query.tab === 'string' ? route.query.tab : undefined,
);

/** IAM Admin 应用集中权限管理入口。应用变化会清空租户与面板状态。 */
const { hasAccessByAuth } = useAccess();
const applications = ref<ManagedApplication[]>([]);
const selected = ref<ManagedApplication>();
const tenantId = ref<PermissionId>();
const loading = ref(false);
const failed = ref(false);
const activeTab = ref('user-access');
const controller = new AbortController();
onBeforeUnmount(() => controller.abort());

// 保留无权限入口用于提示，但默认选择和 URL 恢复只能使用有权限的页签。
const tabs = computed(() =>
  applicationPermissionTabs
    // 未识别类型也仅开放用户访问，不把 URL 参数当作资源管理能力的依据。
    .filter(
      (tab) =>
        selected.value?.applicationType === 'OAUTH2' ||
        tab.key === 'user-access',
    )
    .map((tab) => ({
      ...tab,
      disabled: !hasAccessByAuth(tab.permission),
    })),
);
const availableTabs = computed(() => tabs.value.filter((tab) => !tab.disabled));
/** 应用变化销毁表单、行选择与勾选树，并重新要求选择目标租户。 */
function selectApplication(application: ManagedApplication) {
  if (
    String(selected.value?.applicationId) === String(application.applicationId)
  ) {
    return;
  }
  selected.value = application;
  tenantId.value = undefined;
  activeTab.value = availableTabs.value[0]?.key ?? '';
}

/** 仅从服务端允许的应用列表恢复链接范围，不信任 URL 中的应用类型。 */
function restoreLocationScope() {
  // 缓存页面离开后不再跟随其他页面的查询参数变化。
  if (route.path !== entryPath || loading.value) {
    return;
  }
  const application = requestedApplicationId.value
    ? applications.value.find(
        (item) => String(item.applicationId) === requestedApplicationId.value,
      )
    : applications.value[0];
  if (application) {
    selectApplication(application);
  } else {
    selected.value = undefined;
    tenantId.value = undefined;
  }
  activeTab.value =
    availableTabs.value.find((tab) => tab.key === requestedTab.value)?.key ??
    availableTabs.value[0]?.key ??
    '';
}

watch([requestedApplicationId, requestedTab], restoreLocationScope);
watch(availableTabs, (availableTabs) => {
  if (!availableTabs.some((tab) => tab.key === activeTab.value)) {
    activeTab.value = availableTabs[0]?.key ?? '';
  }
});

/** 列表刷新失败时移除旧应用，避免继续使用失效范围。 */
async function reload() {
  loading.value = true;
  failed.value = false;
  selected.value = undefined;
  tenantId.value = undefined;
  try {
    applications.value = await listManagedApplicationsApi(controller.signal);
  } catch {
    applications.value = [];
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
        <ManagedApplicationList
          :applications="applications"
          :failed="failed"
          :loading="loading"
          :selected-application-id="selected?.applicationId"
          @reload="reload"
          @select="selectApplication"
        />
      </template>
      <template #second>
        <ApplicationPermissionWorkspace
          v-model:active-tab="activeTab"
          v-model:tenant-id="tenantId"
          :selected="selected"
          :tabs="tabs"
        />
      </template>
    </ResizableLayout>
  </div>
</template>
