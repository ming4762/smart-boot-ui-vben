<script setup lang="ts">
import type { UserManagementPanelProps } from './UserManagementPanel.types';

import { computed } from 'vue';

import { useUserStore } from '@vben/stores';

import UserManagementContent from './UserManagementContent.vue';

/** 完整用户管理公共入口；按目标租户销毁并重建业务实例，隔离旧请求和弹窗状态。 */
const props = withDefaults(defineProps<UserManagementPanelProps>(), {
  activated: true,
  initialValues: () => ({}),
  queryParameters: () => ({}),
  tableId: 'smart-sys-user-list-view',
  tenantId: undefined,
});
const userStore = useUserStore();
const targetTenantId = computed(
  () => props.tenantId ?? userStore.getUserTenant?.tenantId,
);
</script>

<template>
  <UserManagementContent
    v-if="targetTenantId"
    :key="String(targetTenantId)"
    :tenant-id="targetTenantId"
    :activated="props.activated"
    :initial-values="props.initialValues"
    :query-parameters="props.queryParameters"
    :table-id="props.tableId"
  />
  <div
    v-else
    class="flex h-full items-center justify-center text-muted-foreground"
  >
    请选择租户
  </div>
</template>
