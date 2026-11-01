<script setup lang="ts">
import type { PermissionId } from '@smart-module/system';

import type { ManagedApplication } from '../IamApplicationPermissionManagementView.api';

import { computed, ref } from 'vue';

import { Alert, Button, Empty, Input, Spin, Tag } from 'antdv-next';

/** 展示安全应用摘要；筛选不改变服务端确认的应用范围。 */
const props = defineProps<{
  applications: ManagedApplication[];
  failed: boolean;
  loading: boolean;
  selectedApplicationId?: PermissionId;
}>();
const emit = defineEmits<{
  reload: [];
  select: [application: ManagedApplication];
}>();

const keyword = ref('');
const visibleApplications = computed(() =>
  props.applications.filter((application) =>
    `${application.applicationName} ${application.applicationCode}`
      .toLowerCase()
      .includes(keyword.value.toLowerCase()),
  ),
);
</script>

<template>
  <div class="bg-background flex h-full flex-col p-3">
    <div class="mb-3 flex items-center justify-between">
      <span class="font-medium">应用</span>
      <Button size="small" :loading="loading" @click="emit('reload')">
        刷新
      </Button>
    </div>
    <div class="flex min-h-0 flex-1 flex-col gap-3 px-1">
      <Input
        v-model:value="keyword"
        placeholder="搜索名称或编码"
        allow-clear
        aria-label="搜索应用"
      />
      <Spin :spinning="loading" class="min-h-0 flex-1 overflow-auto">
        <Alert v-if="failed" type="error" message="应用加载失败，请重试" />
        <Empty
          v-else-if="!loading && !visibleApplications.length"
          description="暂无应用"
        />
        <div v-else class="space-y-2 pb-1">
          <button
            v-for="application in visibleApplications"
            :key="application.applicationId"
            type="button"
            class="w-full rounded border p-3 text-left transition-colors hover:bg-accent"
            :class="{
              'border-primary bg-accent':
                selectedApplicationId === application.applicationId,
            }"
            :aria-pressed="selectedApplicationId === application.applicationId"
            @click="emit('select', application)"
          >
            <div class="font-medium">
              {{ application.applicationName }}
              <Tag>{{ application.applicationType }}</Tag>
              <Tag v-if="!application.useYn">停用</Tag>
            </div>
            <div class="text-muted-foreground mt-1 break-all text-xs">
              {{ application.applicationCode }}
            </div>
          </button>
        </div>
      </Spin>
    </div>
  </div>
</template>
