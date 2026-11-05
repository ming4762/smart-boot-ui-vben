# 通用表单设计器

使用 `@form-create/antd-designer`（Ant Design Vue）设计表单，通过独立入口引用：

```vue
<script setup lang="ts">
import type { SmartFormDefinition } from '@vben/plugins/smart-form-renderer';

import { shallowRef } from 'vue';
import { useSmartFormDesigner } from '@vben/plugins/smart-form-designer';

const [FormDesigner, designerApi] = useSmartFormDesigner();
const definition = shallowRef<SmartFormDefinition>({ rule: [], option: {} });

/** 交给业务页面保存或预览当前定义。 */
function save() {
  definition.value = designerApi.getDefinition();
}
</script>

<template>
  <FormDesigner
    :definition="definition"
    :height="650"
    :config="{ showSaveBtn: true }"
    @save="definition = $event"
  />
  <button @click="save">获取表单定义</button>
</template>
```

`useSmartFormDesigner()` 返回 `[组件, API]`，每次调用创建独立绑定。组件属性和事件保持不变；无需声明组件 ref，在 `ready` 后直接调用 `designerApi`。初始化前或卸载后调用 API 会抛出错误。同一组返回值用于一个组件实例。也可直接导入 `SmartFormDesigner` 使用组件 ref。

- `definition`：初始表单或待加载表单；替换对象会重新加载，不监听其内部编辑变化。
- `config`：透传 FcDesigner 配置，业务字段限制由调用方设置。
- `height`：数字按像素处理，也支持 CSS 高度字符串。
- `ready(api)`：初始化完成，可调用实例方法。
- `save(definition)`：设计器保存按钮事件；组件不调用业务接口。
- `getDefinition()` / `setDefinition(definition)`：读取或加载独立的表单定义，请在 `ready` 后调用。
- `getJson()` / `setJson(json)`：导出与恢复包含 `rule`、`option` 的 JSON 文本，内部复用 FormCreate 序列化和解析，保留特殊规则；JSON 语法或必要结构错误时抛错。

保存与恢复示例：

```ts
const json = designerApi.getJson(); // 保存此文本
designerApi.setJson(json); // 重开后加载，需等待 ready
definition.value = designerApi.getDefinition(); // 交给运行时渲染
```

最小审查入口位于 playground 的 `/examples/smart-form`。编辑含一层明细的表单后，导出 JSON、恢复示例，再粘贴 JSON 导入；检查设计结果、填写回显、校验与只读切换。

设计器和 antdv-next 渲染器以 `rule + option` 交换数据。设计器内置预览使用其自身的 Ant Design Vue 渲染器，实际运行效果请用 `SmartFormRenderer` 预览。仅支持设计器和运行时都已注册的组件，设计器专属的 `TableForm` 等扩展不会自动注册到运行时。

组件在独立 Vue 应用中注册 Ant Design Vue，不向宿主注册 `a-*` 组件，也不自动继承宿主的 UI Provider。没有导入全局 reset CSS。规则中含函数等特殊值时，应使用 FormCreate 的 `toJson` / `parseJson` 持久化，不直接使用原生 JSON 方法。
