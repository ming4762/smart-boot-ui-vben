<script setup lang="ts">
import type { PermissionId } from '@smart-module/system';

import type { IamApplicationAccessPolicy } from '../IamApplicationPermissionManagementView.config';

import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  ref,
  shallowRef,
  toRef,
} from 'vue';

import { useTabLazy } from '@vben/hooks';

import {
  FunctionManagementPanel,
  RoleManagementPanel,
  TenantPackageManagementPanel,
  TenantSubscriptionManagementPanel,
} from '@smart-module/system';
import { Empty } from 'antdv-next';

import { createIamPermissionAdapters } from '../adapters';

/** 每个 Tab 保留实例，仅在激活且自身请求范围变化时切换请求范围。 */
const props = defineProps<{
  activated: boolean;
  applicationCode: null | string;
  applicationId: PermissionId;
  accessPolicy?: IamApplicationAccessPolicy | null;
  tab: string;
  tenantId?: PermissionId;
}>();

/** 用户访问控制按需加载，避免未访问该页签时初始化表格和绑定弹窗。 */
const ApplicationUserAccessPanel = defineAsyncComponent(
  () => import('./IamApplicationUserList.vue'),
);
const activated = toRef(props, 'activated');
const scopeTenantId = computed(() =>
  props.tab === 'role' || props.tab === 'subscription'
    ? props.tenantId
    : undefined,
);
const scopeKey = computed(
  () =>
    `${props.applicationId}:${props.applicationCode}:${scopeTenantId.value ?? 'none'}`,
);
const loadedScopeKey = ref('');
const loadedTenantId = shallowRef<PermissionId>();
const scopeSignal = shallowRef<AbortSignal>();
const adapters = shallowRef<ReturnType<typeof createIamPermissionAdapters>>();
let controller: AbortController | undefined;

/** 固定当前面板的应用与租户范围，切换时取消尚未完成的请求。 */
function loadScope() {
  controller?.abort();
  controller = new AbortController();
  // 用户访问控制不依赖应用资源适配器，也不要求选择目标租户。
  adapters.value =
    props.tab === 'user-access'
      ? undefined
      : createIamPermissionAdapters(
          props.applicationId,
          scopeTenantId.value,
          controller.signal,
        );
  scopeSignal.value = controller.signal;
  loadedTenantId.value = scopeTenantId.value;
  loadedScopeKey.value = scopeKey.value;
}

useTabLazy(scopeKey, activated, loadScope, { immediate: true });
onBeforeUnmount(() => controller?.abort());
</script>

<template>
  <ApplicationUserAccessPanel
    v-if="scopeSignal && tab === 'user-access'"
    :key="`user-access:${loadedScopeKey}`"
    :activated="activated"
    :application-id="applicationId"
    :access-policy="accessPolicy"
    :signal="scopeSignal"
  />
  <FunctionManagementPanel
    v-else-if="adapters && tab === 'function'"
    :key="`function:${loadedScopeKey}`"
    :adapter="adapters.functions"
    :application-code="applicationCode"
    :signal="scopeSignal"
  />
  <TenantPackageManagementPanel
    v-else-if="adapters && tab === 'package'"
    :key="`package:${loadedScopeKey}`"
    :adapter="adapters.packages"
  />
  <Empty
    v-else-if="adapters && loadedTenantId == null"
    description="请先选择目标租户"
    class="pt-12"
  />
  <RoleManagementPanel
    v-else-if="adapters && tab === 'role'"
    :key="`role:${loadedScopeKey}`"
    :adapter="adapters.roles"
  />
  <TenantSubscriptionManagementPanel
    v-else-if="adapters && tab === 'subscription'"
    :key="`subscription:${loadedScopeKey}`"
    :adapter="adapters.subscriptions"
    :tenant-id="loadedTenantId"
    :activated="false"
  />
</template>
