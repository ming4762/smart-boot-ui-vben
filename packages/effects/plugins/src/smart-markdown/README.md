# SmartMarkdown

## 直接使用组件

原有属性、事件和 `v-model:value` 用法保持不变：

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { SmartMarkdown } from '@vben/plugins/smart-markdown';

const content = ref('# Markdown');
</script>

<template>
  <SmartMarkdown v-model:value="content" :height="500" />
</template>
```

## 使用 useSmartMarkdown

与 `useVbenVxeGrid` 一样返回组件和 API，每次调用持有独立状态：

```vue
<script setup lang="ts">
import { useSmartMarkdown } from '@vben/plugins/smart-markdown';

const [Markdown, markdownApi] = useSmartMarkdown({
  value: '# Markdown',
  height: 500,
});
const content = markdownApi.useStore((state) => state.value ?? '');

/** 加载新的 Markdown 内容。 */
function loadContent() {
  markdownApi.setValue('# 新内容');
}

// 也支持函数式更新；嵌套对象合并，数组整体替换。
markdownApi.setState((previous) => ({ ...previous, theme: 'light' }));
// 保存时通过 markdownApi.getValue() 读取内容。
</script>

<template>
  <button @click="loadContent">加载内容</button>
  <Markdown @change="(value) => console.log(value)" />
  <span>当前字数：{{ content.length }}</span>
</template>
```

- 组件显式属性优先于 hook 配置，事件和属性会透传给 `SmartMarkdown`。
- 使用 `value` 或 `v-model:value` 绑定内容时，通过绑定值更新内容；未绑定时可以通过 `setValue` 管理内容。
- `setValue` 和 `setState` 可在挂载前调用，不主动触发 `change` 或 `update:value`；用户输入时会同步 API 状态，再透传事件。
- `options` 是初始化快照，后续通过 `setState` 更新。配置动态生效范围与直接使用组件一致；`mode`、`lang`、宽高和 Vditor `options` 变化不会自动重建编辑器，需要重建时可修改组件 `key`。
- 一组返回值对应一个组件实例；条件卸载后再次挂载时保留 hook 中的内容，Store 订阅随组件作用域清理。

## Vditor 资源

当前固定使用 Vditor 4.0.1。编辑器、`preview` 和 `html` 模式共享 `options.cdn`，默认地址为 `${import.meta.env.BASE_URL}vditor/4.0.1`。

`web-smart-boot` 和 `playground` 使用共享构建插件 `@vben/vite-config/vditor`，直接读取 `@vben/plugins` 安装的Vditor：开发时提供资源服务，构建时将完整 `dist` 目录写入 `vditor/<安装版本>/dist`。部署时上传完整构建产物即可，不需要手动维护 `public/vditor`。资源路径随应用 `base` 配置变化，支持子路径部署。

开发资源服务对成功响应设置 `Cache-Control: public, max-age=31536000, immutable` 和基于文件内容的 ETag。携带匹配 `If-None-Match` 的 GET/HEAD 请求返回 304，不重复传输文件。升级 Vditor 会改变资源 URL；同版本手动修改依赖资源后需要清除浏览器缓存，DevTools 的 Disable cache 会绕过浏览器缓存。

页面级资源复用由插件内部的 `vditor-resources.ts` 统一管理。`SmartMarkdown.vue` 只在初始化、就绪和销毁时调用资源生命周期接口，HTTP 服务和浏览器资源管理各自独立。

Vditor 4.0.1 销毁时会删除全局图标脚本标记，但保留已经生成的 SVG。资源模块在销毁后恢复同一个已执行的脚本节点，后续相同资源的编辑器直接命中 Vditor 的去重判断，不再执行图标同步 XHR，也不会重复插入 SVG；这一复用不依赖 HTTP 缓存。切换 `options.icon` 或 `options.cdn` 时，会使本模块管理的旧标记失效，按原有流程加载对应图标。Vditor 使用全局图标标记，不支持不同实例各自隔离一套图标。

生产环境的响应头由部署服务器或 CDN 配置；构建插件只输出资源文件。建议对 `vditor/<版本>/dist/` 配置相同的长期缓存策略，并确保升级时更新版本路径。

其他应用使用本组件时，可以在 Vite 配置的 `plugins` 中加入 `vditorAssetsPlugin()`（从 `@vben/vite-config/vditor` 导入），或者通过 `options.cdn` 指定同版本 Vditor 包的根地址。该地址下需要包含 `dist/js`、`dist/css` 和 `dist/images`，不能直接指向 `dist`。自定义地址的资源版本应与主包一致。

## 初始化与清理

实例以 `after` 完成为就绪依据。初始化期间的内容、主题变化会在就绪后应用，不会提前调用依赖 Lute 的编辑器方法。

Vditor 4.0.1 无法取消已经开始的初始化。组件提前卸载时立即使回调失效，并在 `after` 返回后的下一轮执行销毁；不会对尚未就绪的实例调用 `destroy()`。初始化或清理中的异常会输出到控制台。

## 示例与测试

在前端仓库根目录执行 `pnpm dev:play`，登录后访问 `/examples/smart-markdown`（组件示例 → Markdown 编辑器）。页面演示直接组件绑定、hook API 更新与读取、`useStore` 订阅、主题切换和卸载重挂载。

执行该模块的单元测试：

```bash
pnpm exec vitest run packages/effects/plugins/src/smart-markdown/__tests__
```

测试使用真实 Vue 生命周期和 Store，替换 Vditor 以控制异步就绪时机，覆盖 hook 状态和事件契约、直接组件绑定、资源地址及卸载边界。浏览器中的真实 Vditor 渲染通过 playground 手动验证。
