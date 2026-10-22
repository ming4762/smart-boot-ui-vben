<script setup lang="ts">
import type { UserId } from '../../components/user';

import { computed, ref, watch } from 'vue';

import { ResizableLayout } from '@vben/common-ui';
import { useUserStore } from '@vben/stores';

import { SysDeptTree } from '@smart/components';

import { getDeptListApi, UserManagementPanel } from '../../components/user';

/** 用户管理入口独占部门导航；公共面板只接收列表条件和新增默认值。 */
const userStore = useUserStore();
const tenantId = computed(() => userStore.getUserTenant?.tenantId);
const currentDeptId = ref<null | UserId>(null);
const departmentContext = computed(() => ({
  deptIdList: currentDeptId.value === null ? [] : [currentDeptId.value],
}));

// 切换登录租户后清除原部门，部门树和公共面板随各自 key 重建。
watch(tenantId, () => {
  currentDeptId.value = null;
});

/** 加载登录租户的部门，未取得租户上下文时不发起查询。 */
const loadDepartments = () =>
  tenantId.value ? getDeptListApi(tenantId.value) : Promise.resolve([]);

/** 选中部门同时用于筛选用户及新增用户的默认部门。 */
const handleDeptSelected = (ids: UserId[]) => {
  currentDeptId.value = ids[0] ?? null;
};
</script>

<template>
  <ResizableLayout
    v-if="tenantId"
    class="page-container h-full"
    divider-size="5px"
    resize-mode="preview"
    resizable
    :first-size="240"
    size-unit="px"
  >
    <template #first>
      <SysDeptTree
        :key="String(tenantId)"
        class="h-full bg-background p-2"
        :load-departments="loadDepartments"
        show-search
        @select="handleDeptSelected"
      />
    </template>
    <template #second>
      <UserManagementPanel
        :tenant-id="tenantId"
        :query-parameters="departmentContext"
        :initial-values="departmentContext"
        class="h-full"
      />
    </template>
  </ResizableLayout>
  <div
    v-else
    class="flex h-full items-center justify-center text-muted-foreground"
  >
    请选择租户
  </div>
</template>
