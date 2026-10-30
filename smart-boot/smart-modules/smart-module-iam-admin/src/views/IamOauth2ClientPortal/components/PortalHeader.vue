<script setup lang="ts">
import { IconifyIcon } from '@vben/icons';

/** 门户页头仅展示工作空间说明和授权应用数量。 */
defineProps<{
  count: number;
  loading: boolean;
}>();
</script>

<template>
  <header class="portal-header relative overflow-hidden rounded-2xl border">
    <div class="relative min-w-0">
      <div
        class="portal-eyebrow mb-5 flex items-center gap-2 text-sm font-medium"
      >
        <IconifyIcon aria-hidden="true" class="size-4" icon="lucide:blocks" />
        <span>我的工作空间</span>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <h1
          id="application-portal-title"
          class="text-foreground text-3xl font-semibold tracking-tight"
        >
          应用门户
        </h1>
        <span class="portal-header-tag rounded-full border px-3 py-1 text-xs">
          一站式应用入口
        </span>
      </div>
      <p class="text-muted-foreground mt-3 text-sm leading-6">
        连接你的工作应用，从这里开启高效的一天。
      </p>
    </div>

    <div class="portal-summary relative flex items-center gap-5">
      <span
        aria-hidden="true"
        class="portal-summary-icon flex size-14 items-center justify-center rounded-2xl border"
      >
        <IconifyIcon class="size-7" icon="lucide:layout-grid" />
      </span>
      <div>
        <div class="text-muted-foreground text-sm">可访问应用</div>
        <div class="text-foreground mt-1 flex items-baseline gap-2">
          <span class="text-4xl font-semibold tabular-nums">
            {{ loading ? '—' : count }}
          </span>
          <span class="text-muted-foreground text-sm">个</span>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.portal-eyebrow {
  color: var(--portal-link-color);
}

.portal-header {
  display: flex;
  gap: 32px;
  align-items: center;
  justify-content: space-between;
  padding: 36px 40px;
  background:
    radial-gradient(
      ellipse at 95% 0%,
      hsl(var(--primary) / 10%),
      transparent 60%
    ),
    hsl(var(--background));
  border-color: hsl(var(--primary) / 12%);
}

.portal-header-tag {
  color: var(--portal-link-color);
  background: hsl(var(--primary) / 5%);
  border-color: hsl(var(--primary) / 16%);
}

.portal-summary {
  flex-shrink: 0;
  padding: 8px 16px 8px 32px;
  border-left: 1px solid hsl(var(--primary) / 14%);
}

.portal-summary-icon {
  color: var(--portal-link-color);
  background: hsl(var(--background) / 80%);
  border-color: hsl(var(--primary) / 12%);
}

@container (max-width: 899px) {
  .portal-header {
    padding: 28px;
  }

  .portal-summary-icon {
    display: none;
  }
}

@container (max-width: 559px) {
  .portal-header {
    align-items: flex-start;
    padding: 24px;
  }

  .portal-summary {
    display: none;
  }
}
</style>
