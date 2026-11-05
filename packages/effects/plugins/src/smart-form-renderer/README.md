# 通用表单渲染器

使用 `@form-create/antdv-next` 渲染表单，通过独立入口引用：

```vue
<script setup lang="ts">
import type {
  SmartFormData,
  SmartFormDefinition,
} from '@vben/plugins/smart-form-renderer';

import { ref, shallowRef } from 'vue';
import { useSmartFormRenderer } from '@vben/plugins/smart-form-renderer';

const [FormRenderer, rendererApi] = useSmartFormRenderer();
const data = ref<SmartFormData>({});
const definition = shallowRef<SmartFormDefinition>({
  rule: [
    { type: 'input', field: 'name', title: '名称', effect: { required: true } },
  ],
  option: {},
});

/** 校验通过后，由业务页面提交填写数据。 */
async function submit() {
  await rendererApi.validate();
  console.log(rendererApi.getData());
}
</script>

<template>
  <FormRenderer v-model="data" :definition="definition" />
  <button @click="submit">提交</button>
</template>
```

`useSmartFormRenderer()` 返回 `[组件, API]`，每次调用创建独立绑定。组件属性、`v-model` 和事件保持不变；无需声明组件 ref，在 `ready` 后直接调用 `rendererApi`。初始化前或卸载后调用 API 会抛出错误，`validate` 以 Promise 拒绝返回。同一组返回值用于一个组件实例。也可直接导入 `SmartFormRenderer` 使用组件 ref。

- `definition`：表单规则与配置；切换表单时替换定义对象，并同时设置对应的填写数据。
- `v-model`：填写数据，支持回显和外部替换。
- `readonly`：只读展示并禁用编辑；可动态切换。
- `ready(api)`：表单挂载完成，可调用实例方法。
- `change(data)`：填写数据更新事件。
- `getData()`：获取当前填写数据。
- `validate()`：返回 Promise；未初始化或校验失败时拒绝，由业务页面处理。

组件隐藏内置提交、重置按钮，由宿主页面处理业务操作。复制规则以避免修改外部定义；不会导入设计器或 Ant Design Vue。

组件在独立 Vue 应用内注册 antdv-next，不向宿主注册同名组件，也不自动继承宿主的 UI Provider。没有导入全局 reset CSS。规则中含函数等特殊值时，应使用 FormCreate 的 `toJson` / `parseJson` 持久化，不直接使用原生 JSON 方法。
