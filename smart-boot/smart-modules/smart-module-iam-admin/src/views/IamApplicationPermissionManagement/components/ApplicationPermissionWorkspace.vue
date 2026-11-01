<script setup lang="ts">
import type { PermissionId } from '@smart-module/system';

import type { ManagedApplication } from '../IamApplicationPermissionManagementView.api';
import type { ApplicationPermissionTab } from '../IamApplicationPermissionManagementView.config';

import { SysTenantSelect } from '@smart/components';
import { Empty, Tabs, Tooltip } from 'antdv-next';

import ApplicationPermissionPanels from './ApplicationPermissionPanels.vue';

/** 根据父级确认的应用和页签创建工作区，切换应用时销毁原请求范围。 */
defineProps<{
  selected?: ManagedApplication;
  tabs: (ApplicationPermissionTab & { disabled: boolean })[];
}>();

const activeTab = defineModel<string>('activeTab', { required: true });
const tenantId = defineModel<PermissionId | undefined>('tenantId');
</script>

<template>
  <div class="permission-container bg-background flex h-full min-w-0 flex-col">
    <Empty v-if="!selected" description="请选择应用" class="pt-12" />
    <template v-else>
      <div class="flex min-h-11 shrink-0 flex-wrap items-center gap-3 p-[10px]">
        <div class="font-medium">{{ selected.applicationName }} · 权限管理</div>
        <label
          v-if="activeTab === 'role' || activeTab === 'subscription'"
          class="flex items-center gap-2"
        >
          目标租户
          <SysTenantSelect
            v-model:value="tenantId"
            size="small"
            class="w-56"
            placeholder="请选择租户"
            allow-clear
          />
        </label>
      </div>
      <!-- 应用变化时销毁全部页签，清除旧表格勾选、弹窗及请求范围。 -->
      <Tabs
        v-if="tabs.length"
        :key="selected.applicationId"
        v-model:active-key="activeTab"
        :items="tabs"
        class="min-h-0"
        :class="{ 'flex-1': activeTab }"
      >
        <template #labelRender="{ item }">
          <Tooltip v-if="item.disabled" color="red" title="无权限">
            <span>{{ item.label }}</span>
          </Tooltip>
          <span v-else>{{ item.label }}</span>
        </template>
        <template #contentRender="{ item }">
          <!-- 权限撤销后销毁已访问的面板，避免保留其请求和操作入口。 -->
          <ApplicationPermissionPanels
            v-if="!item.disabled"
            :activated="activeTab === item.key"
            :application-code="selected.applicationCode"
            :application-id="selected.applicationId"
            :access-policy="selected.accessPolicy"
            :tenant-id="tenantId"
            :tab="String(item.key)"
          />
        </template>
      </Tabs>
      <Empty
        v-if="!activeTab"
        description="没有可用的应用管理权限"
        class="pt-12"
      />
    </template>
  </div>
</template>

<style lang="scss" scoped>
.permission-container {
  :deep(.ant-tabs-body) {
    height: 100%;
  }

  :deep(.ant-tabs-content) {
    height: 100%;
  }

  :deep(.ant-tabs-nav) {
    padding: 0 10px;
  }
}
</style>
