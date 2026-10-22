<script setup lang="ts">
import type { SysTenantProps } from '../SysTenantManagerPlatformView.confg';

import { UserManagementPanel } from '../../../../components/user';

/** 租户用户页签只传递上下文；未选择租户时不挂载面板，避免回退登录租户。 */
const props = defineProps<SysTenantProps>();
</script>

<template>
  <UserManagementPanel
    v-if="props.tenantId"
    :tenant-id="props.tenantId"
    :activated="props.activated"
    table-id="system-tenant-userList"
    class="h-full"
  />
  <div
    v-else
    class="flex h-full items-center justify-center text-muted-foreground"
  >
    请选择租户
  </div>
</template>
