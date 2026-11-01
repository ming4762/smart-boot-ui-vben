<script setup lang="ts">
import { IconifyIcon } from '@vben/icons';

import { Button, Empty, Spin } from 'antdv-next';

import PortalApplicationCard from './components/PortalApplicationCard.vue';
import PortalHeader from './components/PortalHeader.vue';
import PortalToolbar from './components/PortalToolbar.vue';
import { useApplicationPortal } from './hooks/useApplicationPortal';

/** 应用门户页面只负责布局与状态分支，业务状态由 hooks 管理。 */
defineOptions({ name: 'IamApplicationPortal' });

withDefaults(
  defineProps<{
    /** cover 图片铺满上半区；horizontal 图标与应用信息并排，切换不影响搜索和收藏。 */
    cardLayout?: 'cover' | 'horizontal';
  }>(),
  { cardLayout: 'cover' },
);

const {
  applicationCount,
  favoriteCount,
  favoritesDisabled,
  favoritesLoaded,
  favoritesLoading,
  filteredApplicationList,
  isFavorite,
  isSavingFavorite,
  loadFavorites,
  loading,
  onlyFavorites,
  refreshDisabled,
  refreshPortal,
  searchValue,
  showAllApplications,
  toggleFavorite,
} = useApplicationPortal();
</script>

<template>
  <div class="page-container portal-page h-full overflow-auto">
    <section aria-labelledby="application-portal-title" class="w-full">
      <PortalHeader :count="applicationCount" :loading="loading" />

      <PortalToolbar
        v-model:search-value="searchValue"
        v-model:only-favorites="onlyFavorites"
        :total-count="applicationCount"
        :favorite-count="favoriteCount"
        :favorites-loaded="favoritesLoaded"
        :loading="loading"
        :refresh-disabled="refreshDisabled"
        @refresh="refreshPortal"
      />

      <div
        v-if="!favoritesLoading && !favoritesLoaded"
        class="text-muted-foreground mb-4 flex items-center gap-2 text-sm"
        role="status"
      >
        收藏加载失败，暂时无法修改收藏。
        <Button size="small" @click="loadFavorites">重新加载</Button>
      </div>

      <Spin :spinning="loading" description="正在加载应用…">
        <div v-if="loading" aria-hidden="true" class="portal-grid">
          <div
            v-for="item in 4"
            :key="item"
            class="bg-card portal-skeleton overflow-hidden rounded-2xl border"
          >
            <div
              v-if="cardLayout === 'cover'"
              class="bg-muted aspect-[2/1]"
            ></div>
            <div v-else class="flex items-center gap-5 px-6 pb-0 pt-12">
              <div class="bg-muted size-24 shrink-0 rounded-2xl"></div>
              <div class="flex-1">
                <div class="bg-muted h-5 w-2/3 rounded"></div>
                <div class="bg-muted mt-3 h-4 w-full rounded"></div>
              </div>
            </div>
            <div class="p-6">
              <template v-if="cardLayout === 'cover'">
                <div class="bg-muted h-5 w-2/3 rounded"></div>
                <div class="bg-muted mt-3 h-4 w-1/2 rounded"></div>
              </template>
              <div class="bg-muted mt-4 h-px w-full"></div>
              <div class="bg-muted mt-4 h-4 w-1/3 rounded"></div>
            </div>
          </div>
        </div>
        <ul
          v-else-if="filteredApplicationList.length > 0"
          aria-label="可访问的应用"
          class="portal-grid m-0 list-none p-0"
        >
          <PortalApplicationCard
            v-for="application in filteredApplicationList"
            :key="application.id"
            :card-layout="cardLayout"
            :application="application"
            :tone="application.tone"
            :favorite="isFavorite(application.id)"
            :favorite-disabled="
              favoritesDisabled || isSavingFavorite(application.id)
            "
            :saving="isSavingFavorite(application.id)"
            @toggle-favorite="toggleFavorite(application.id)"
          />
        </ul>

        <div v-else class="bg-card rounded-2xl border border-dashed py-16">
          <Empty
            :description="
              searchValue
                ? '未找到匹配的应用，试试其他关键词'
                : onlyFavorites
                  ? '还没有收藏应用，点击卡片上的星标添加'
                  : '暂无可访问的应用，请联系管理员授权'
            "
          >
            <Button
              v-if="searchValue || onlyFavorites"
              @click="showAllApplications"
            >
              查看全部应用
            </Button>
          </Empty>
        </div>
      </Spin>

      <p
        class="text-muted-foreground mt-6 flex items-center justify-center gap-2 text-xs leading-5"
      >
        <IconifyIcon
          aria-hidden="true"
          class="size-3.5 shrink-0"
          icon="lucide:info"
        />
        应用由管理员统一分配，如需更多应用权限，请联系管理员
      </p>
    </section>
  </div>
</template>

<style scoped>
.portal-page {
  /* 混入正文颜色，让主题强调色在明暗背景下都保持足够的文字对比度。 */
  --portal-link-color: color-mix(
    in srgb,
    hsl(var(--primary)) 65%,
    hsl(var(--foreground))
  );

  padding: 20px;
  container-type: inline-size;
  background: hsl(var(--background-deep));
}

.portal-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 20px;
}

@container (max-width: 1199px) {
  .portal-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@container (max-width: 899px) {
  .portal-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@container (max-width: 559px) {
  .portal-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
}

@media (max-width: 640px) {
  .portal-page {
    padding: 16px;
  }
}
</style>
