<script lang="ts" setup>
/** 演示 SmartMarkdown 的组件绑定、hook API 及内容订阅。 */
import { ref } from 'vue';

import { Page } from '@vben/common-ui';
import { SmartMarkdown, useSmartMarkdown } from '@vben/plugins/smart-markdown';

import { Button, Card } from 'antdv-next';

/** 两种接入方式共用的初始示例，方便比较内容同步行为。 */
const initialContent = `# SmartMarkdown

基于 **Vditor 4.0.1** 的 Markdown 编辑器。

- 支持直接使用组件
- 支持 useSmartMarkdown 管理内容

> 编辑下方内容，观察字数和 change 事件。
`;
const directContent = ref(initialContent);
const directChangeCount = ref(0);
const hookChangeCount = ref(0);
const savedContent = ref('');
const mounted = ref(true);

const [Markdown, markdownApi] = useSmartMarkdown({
  value: initialContent,
  height: 360,
  theme: 'light',
});
const hookContent = markdownApi.useStore((state) => state.value ?? '');
const hookTheme = markdownApi.useStore((state) => state.theme ?? 'light');

/** 重置直接绑定的内容，演示通过 v-model 从外部更新。 */
function resetDirect() {
  directContent.value = initialContent;
}

/** 使用 API 更新内容；程序赋值不会主动触发 change 事件。 */
function loadContent() {
  markdownApi.setValue('# API 加载内容\n\n通过 `setValue` 更新编辑器。');
}

/** 保存 hook 当前内容，也可在编辑器暂时卸载时读取。 */
function saveContent() {
  savedContent.value = markdownApi.getValue();
}

/** 通过函数式配置更新切换主题，展示 setState 的用法。 */
function toggleTheme() {
  markdownApi.setState((state) => ({
    theme: state.theme === 'dark' ? 'light' : 'dark',
  }));
}
</script>

<template>
  <Page
    title="Markdown 编辑器"
    description="直接组件绑定与 useSmartMarkdown 两种接入方式；Vditor 资源由本地构建插件提供。"
  >
    <Card class="mb-5" title="直接使用组件 · v-model:value">
      <div class="mb-3 flex flex-wrap items-center gap-3">
        <Button @click="resetDirect">重置内容</Button>
        <span>字数：{{ directContent.length }}</span>
        <span>change 次数：{{ directChangeCount }}</span>
      </div>
      <SmartMarkdown
        v-model:value="directContent"
        :height="360"
        @change="directChangeCount++"
      />
      <details class="mt-3">
        <summary>查看绑定的 Markdown</summary>
        <pre class="mt-2 whitespace-pre-wrap break-words">{{
          directContent
        }}</pre>
      </details>
    </Card>

    <Card class="mb-5" title="使用 hook · 组件与 API">
      <div class="mb-3 flex flex-wrap items-center gap-3">
        <Button @click="loadContent">API 加载内容</Button>
        <Button type="primary" @click="saveContent">读取并保存</Button>
        <Button @click="toggleTheme">切换主题（{{ hookTheme }}）</Button>
        <Button @click="mounted = !mounted">
          {{ mounted ? '卸载编辑器' : '重新挂载' }}
        </Button>
      </div>
      <p class="mb-3">
        useStore 订阅字数：{{ hookContent.length }}；change 次数：{{
          hookChangeCount
        }}。 卸载后可继续通过 API 更新内容，重新挂载时恢复。
      </p>
      <Markdown v-if="mounted" @change="hookChangeCount++" />
    </Card>

    <Card title="通过 getValue 保存的 Markdown">
      <pre class="whitespace-pre-wrap break-words">{{
        savedContent || '点击“读取并保存”查看内容'
      }}</pre>
    </Card>
  </Page>
</template>
