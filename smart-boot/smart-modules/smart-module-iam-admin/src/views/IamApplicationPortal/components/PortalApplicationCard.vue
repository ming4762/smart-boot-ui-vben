<script setup lang="ts">
import type { IamApplicationPortalItem } from '../IamApplicationPortal.api';

import { computed } from 'vue';

import { IconifyIcon } from '@vben/icons';

import IamApplicationLogo from '../../IamApplication/components/IamApplicationLogo.vue';

/** 应用卡片负责展示和发出收藏意图，收藏状态及写入由上层统一管理。 */
const props = withDefaults(
  defineProps<{
    /** cover 铺满上半区，horizontal 将图标与应用信息并排展示。 */
    cardLayout?: 'cover' | 'horizontal';
    application: IamApplicationPortalItem;
    favorite: boolean;
    favoriteDisabled: boolean;
    saving: boolean;
    tone: number;
  }>(),
  { cardLayout: 'cover' },
);
const emit = defineEmits<{ toggleFavorite: [] }>();

/** 完整展示 应用编码 的英文内容，将连续非字母字符转换为空格，缺失时回退 APP。 */
const applicationInitials = computed(() => {
  // 保留全部英文片段和原有顺序，分隔符统一为空格，兼容旧接口未返回该字段。
  return (
    props.application.applicationCode
      ?.replaceAll(/[^a-z]+/gi, ' ')
      .trim()
      .toUpperCase() || 'APP'
  );
});

/** 仅展示入口主机名，避免在卡片中暴露地址里的登录参数等认证信息。 */
const applicationHost = computed(() => {
  try {
    return new URL(props.application.entryUrl).hostname;
  } catch {
    return '';
  }
});
</script>

<template>
  <li
    class="portal-item relative min-w-0"
    :class="[
      `portal-tone-${tone}`,
      `portal-layout-${cardLayout}`,
      { 'portal-long-code': applicationInitials.length > 8 },
    ]"
  >
    <!-- 收藏按钮与入口链接并列，避免嵌套交互控件或收藏时打开应用。 -->
    <button
      type="button"
      :aria-label="`${favorite ? '取消收藏' : '收藏'}${application.applicationName}`"
      :title="favorite ? '取消收藏' : '收藏应用'"
      :aria-pressed="favorite"
      :aria-busy="saving"
      :disabled="favoriteDisabled"
      class="portal-favorite absolute right-3.5 top-3.5 z-10 flex size-11 items-center justify-center rounded-xl border"
      @click="emit('toggleFavorite')"
    >
      <IconifyIcon
        aria-hidden="true"
        class="size-5"
        :class="{
          'animate-spin': saving,
          'portal-star-filled': favorite,
        }"
        :icon="saving ? 'lucide:loader-circle' : 'lucide:star'"
      />
    </button>
    <a
      :aria-label="`打开${application.applicationName}（新标签页）`"
      :href="application.entryUrl"
      class="portal-card group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border"
      rel="noopener noreferrer"
      target="_blank"
    >
      <span class="portal-card-main">
        <span class="portal-card-logo">
          <IamApplicationLogo
            class="portal-logo-content"
            :logo-base64="application.logoBase64"
            :fallback-text="applicationInitials"
            :fit="cardLayout === 'cover' ? 'cover' : 'contain'"
            :variant="cardLayout === 'cover' ? 'cover' : 'icon'"
          />
        </span>
        <span class="portal-card-copy min-w-0">
          <span
            class="portal-card-title block text-base font-semibold leading-6"
          >
            {{ application.applicationName }}
          </span>
          <span
            v-if="application.remark"
            :title="application.remark"
            class="text-muted-foreground mt-2 line-clamp-2 text-sm leading-6"
          >
            {{ application.remark }}
          </span>
          <span
            v-else
            :title="applicationHost"
            class="text-muted-foreground mt-2 block truncate text-sm leading-6"
          >
            {{ applicationHost || '工作应用' }}
          </span>
        </span>
      </span>
      <span
        class="portal-card-footer mx-6 flex items-center justify-between gap-2 border-t pb-5 pt-4"
      >
        <span
          class="portal-card-action flex items-center gap-2 text-sm font-medium"
        >
          进入应用
          <IconifyIcon
            aria-hidden="true"
            class="size-3.5"
            icon="lucide:arrow-right"
          />
        </span>
        <span class="text-muted-foreground flex items-center gap-1.5 text-xs">
          新标签页打开
          <IconifyIcon
            aria-hidden="true"
            class="size-3"
            icon="lucide:external-link"
          />
        </span>
      </span>
    </a>
  </li>
</template>

<style scoped>
.portal-favorite {
  color: hsl(var(--muted-foreground));
  cursor: pointer;
  background: hsl(var(--background) / 92%);
  border-color: hsl(var(--border));
  box-shadow: 0 2px 8px hsl(var(--foreground) / 6%);
  transition:
    background-color 200ms,
    color 200ms;
}

.portal-favorite:hover,
.portal-favorite[aria-pressed='true'] {
  color: var(--portal-link-color);
  background: hsl(var(--background));
  border-color: hsl(var(--primary) / 30%);
}

.portal-star-filled :deep(path) {
  fill: currentcolor;
}

.portal-favorite:focus-visible {
  outline: 2px solid var(--portal-link-color);
  outline-offset: 3px;
}

.portal-favorite:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.portal-item {
  /* 配色只用于区分入口，不表示应用状态或权限等级。 */
  --portal-app-color: var(--primary);

  container-type: inline-size;
}

.portal-tone-1 {
  --portal-app-color: 174 70% 36%;
}

.portal-tone-2 {
  --portal-app-color: 258 68% 60%;
}

.portal-tone-3 {
  --portal-app-color: 28 84% 48%;
}

.portal-card {
  min-height: 344px;
  color: hsl(var(--foreground));
  text-decoration: none;
  background: hsl(var(--card));
  border-color: hsl(var(--border));
  box-shadow: 0 2px 4px hsl(var(--foreground) / 2%);
  transition:
    border-color 200ms,
    box-shadow 200ms,
    transform 200ms;
}

.portal-card:hover {
  color: hsl(var(--foreground));
  border-color: hsl(var(--portal-app-color) / 45%);
  box-shadow: 0 8px 24px hsl(var(--foreground) / 7%);
  transform: translateY(-3px);
}

.portal-card:active {
  background: hsl(var(--muted));
  transform: translateY(0);
}

.portal-card:focus-visible {
  outline: 2px solid var(--portal-link-color);
  outline-offset: 4px;
}

.portal-card-main {
  flex: 1;
  min-width: 0;
}

.portal-card-logo {
  position: relative;
  display: block;

  /* 与图标上传裁剪统一为 2:1，随卡片宽度等比缩放，避免固定高度造成二次裁切。 */
  aspect-ratio: 2 / 1;
  container-type: inline-size;
  overflow: hidden;
  color: color-mix(
    in srgb,
    hsl(var(--portal-app-color)) 65%,
    hsl(var(--foreground))
  );
  background: linear-gradient(
    125deg,
    hsl(var(--portal-app-color) / 7%),
    hsl(var(--portal-app-color) / 16%)
  );
}

/* 装饰只位于背景层，上传的图片会覆盖它，透明图片和文字简称保留轻量层次。 */
.portal-card-logo::before {
  position: absolute;
  top: -90px;
  right: -40px;
  width: 220px;
  height: 220px;
  content: '';
  border: 1px solid hsl(var(--portal-app-color) / 12%);
  border-radius: 50%;
}

.portal-logo-content {
  position: relative;
  z-index: 1;
}

.portal-card-logo :deep(.iam-application-logo-initials) {
  width: 100%;
  padding: 24px;
  font-size: clamp(40px, 18cqw, 64px);
  line-height: 1.2;
  text-align: center;
  letter-spacing: -0.04em;
  overflow-wrap: anywhere;
}

/* 长代码降低字号并避开右上角收藏按钮，完整内容仍允许自然换行。 */
.portal-long-code .portal-card-logo :deep(.iam-application-logo-initials) {
  padding-top: 64px;
  font-size: clamp(24px, 10cqw, 36px);
}

.portal-card-copy {
  display: block;
  padding: 20px 24px;
}

.portal-layout-horizontal .portal-card {
  min-height: 232px;
}

.portal-layout-horizontal .portal-card-main {
  display: flex;
  gap: 20px;
  align-items: center;
  padding: 48px 24px 24px;
}

.portal-layout-horizontal .portal-card-logo {
  --portal-logo-size: 96px;

  flex-shrink: 0;
  width: 96px;
  aspect-ratio: 1;
  border: 1px solid hsl(var(--portal-app-color) / 10%);
  border-radius: 20px;
}

.portal-layout-horizontal .portal-card-logo::before {
  display: none;
}

.portal-layout-horizontal
  .portal-card-logo
  :deep(.iam-application-logo-initials) {
  padding: 10px;
  font-size: 28px;
}

.portal-layout-horizontal.portal-long-code
  .portal-card-logo
  :deep(.iam-application-logo-initials) {
  padding: 10px;
  font-size: 18px;
}

.portal-layout-horizontal .portal-card-copy {
  flex: 1;
  padding: 0;
}

/* 文字封面仍随行数增高；横排模式保留原图标尺寸，避免完整 应用编码 被裁切。 */
.portal-card-logo:has(.iam-application-logo-initials),
.portal-card-logo:has(.iam-application-logo-initials) .portal-logo-content {
  height: auto;
  min-height: var(--portal-logo-size, 186px);
  aspect-ratio: auto;
}

.portal-card-title {
  overflow-wrap: anywhere;
}

.portal-card-footer {
  border-color: hsl(var(--border) / 70%);
}

.portal-card-action {
  color: var(--portal-link-color);
}

@container (max-width: 319px) {
  .portal-layout-horizontal .portal-card-main {
    gap: 16px;
    padding-right: 20px;
    padding-left: 20px;
  }

  .portal-layout-horizontal .portal-card-logo {
    --portal-logo-size: 80px;

    width: 80px;
    border-radius: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .portal-card,
  .portal-favorite {
    transition: none;
  }

  .portal-card:hover {
    transform: none;
  }
}
</style>
