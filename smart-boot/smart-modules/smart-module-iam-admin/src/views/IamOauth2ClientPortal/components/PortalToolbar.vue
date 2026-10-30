<script setup lang="ts">
import { IconifyIcon } from '@vben/icons';

import { Button, Input } from 'antdv-next';

/** 门户筛选工具栏通过模型回传搜索和收藏筛选，不直接请求数据。 */
defineProps<{
  favoriteCount: number;
  favoritesLoaded: boolean;
  /** 默认应用范围尚未确定时，不预选按钮，避免刷新时选中状态跳动。 */
  loading: boolean;
  refreshDisabled: boolean;
  totalCount: number;
}>();
const emit = defineEmits<{ refresh: [] }>();
const searchValue = defineModel<string>('searchValue', { required: true });
const onlyFavorites = defineModel<boolean>('onlyFavorites', { required: true });
</script>

<template>
  <div class="portal-toolbar flex flex-wrap items-center justify-between gap-4">
    <div
      aria-label="应用范围"
      :aria-busy="loading"
      class="flex items-center gap-2"
    >
      <button
        type="button"
        :aria-pressed="!loading && onlyFavorites"
        :disabled="loading || !favoritesLoaded"
        class="portal-filter flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
        @click="onlyFavorites = true"
      >
        <IconifyIcon aria-hidden="true" class="size-4" icon="lucide:star" />
        我的收藏
        <span class="text-xs tabular-nums">{{ favoriteCount }}</span>
      </button>
      <button
        type="button"
        :aria-pressed="!loading && !onlyFavorites"
        :disabled="loading"
        class="portal-filter flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
        @click="onlyFavorites = false"
      >
        全部应用
        <span class="text-xs tabular-nums">{{ totalCount }}</span>
      </button>
    </div>
    <div class="flex w-full items-center gap-3 sm:w-auto">
      <div class="portal-search min-w-0 flex-1 sm:w-72 sm:flex-none">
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
      <Button
        class="portal-refresh h-11 shrink-0"
        size="large"
        title="刷新应用与收藏"
        :loading="loading"
        :disabled="refreshDisabled"
        @click="emit('refresh')"
      >
        <template #icon>
          <IconifyIcon
            aria-hidden="true"
            class="size-4"
            icon="lucide:refresh-cw"
          />
        </template>
        刷新
      </Button>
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

.portal-filter:enabled:hover,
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

.portal-refresh {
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
