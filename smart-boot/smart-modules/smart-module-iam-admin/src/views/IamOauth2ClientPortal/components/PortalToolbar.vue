<script setup lang="ts">
import { IconifyIcon } from '@vben/icons';

import { Input } from 'antdv-next';

/** 门户筛选工具栏通过模型回传搜索和收藏筛选，不直接请求数据。 */
defineProps<{
  favoriteCount: number;
  favoritesLoaded: boolean;
  totalCount: number;
}>();
const searchValue = defineModel<string>('searchValue', { required: true });
const onlyFavorites = defineModel<boolean>('onlyFavorites', { required: true });
</script>

<template>
  <div class="portal-toolbar flex flex-wrap items-center justify-between gap-4">
    <div aria-label="应用范围" class="flex items-center gap-2">
      <button
        type="button"
        :aria-pressed="!onlyFavorites"
        class="portal-filter flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
        @click="onlyFavorites = false"
      >
        全部应用
        <span class="text-xs tabular-nums">{{ totalCount }}</span>
      </button>
      <button
        type="button"
        :aria-pressed="onlyFavorites"
        :disabled="!favoritesLoaded"
        class="portal-filter flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
        @click="onlyFavorites = true"
      >
        <IconifyIcon aria-hidden="true" class="size-4" icon="lucide:star" />
        我的收藏
        <span class="text-xs tabular-nums">{{ favoriteCount }}</span>
      </button>
    </div>
    <div class="portal-search w-full sm:w-72">
      <label for="portal-search" class="sr-only">搜索应用名称或备注</label>
      <Input
        id="portal-search"
        v-model:value="searchValue"
        allow-clear
        placeholder="搜索应用名称或备注"
        size="large"
      >
        <template #prefix>
          <IconifyIcon
            aria-hidden="true"
            class="text-muted-foreground mr-1 size-4"
            icon="lucide:search"
          />
        </template>
      </Input>
    </div>
  </div>
</template>

<style scoped>
.portal-toolbar {
  margin: 32px 0 20px;
}

.portal-filter {
  color: hsl(var(--muted-foreground));
  cursor: pointer;
  background: transparent;
  transition:
    background-color 200ms,
    color 200ms;
}

.portal-filter:hover,
.portal-filter[aria-pressed='true'] {
  color: var(--portal-link-color);
  background: hsl(var(--primary) / 8%);
}

.portal-filter:focus-visible {
  outline: 2px solid var(--portal-link-color);
  outline-offset: 3px;
}

.portal-filter:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.portal-search :deep(.ant-input-affix-wrapper) {
  min-height: 44px;
  font-size: 14px;
  border-radius: 10px;
}

@container (max-width: 559px) {
  .portal-toolbar {
    margin-top: 24px;
  }

  .portal-search {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .portal-filter {
    transition: none;
  }
}
</style>
