<script setup lang="ts">
import type { Options as DesignerOptions } from '@form-create/ant-design-vue';

import type { App } from 'vue';

import type { SmartFormDefinition } from '../smart-form-renderer/types';
import type {
  FcDesignerInstance,
  SmartFormDesignerApi,
  SmartFormDesignerEvents,
  SmartFormDesignerProps,
} from './types';

import {
  createApp,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useTemplateRef,
  watch,
} from 'vue';

import FcDesigner from '@form-create/antd-designer';
import AntDesignVue from 'ant-design-vue';

/** 基于 Ant Design Vue 的通用 FcDesigner，不依赖 BPM 业务。 */
defineOptions({ name: 'SmartFormDesigner' });

const props = withDefaults(defineProps<SmartFormDesignerProps>(), {
  height: 650,
});
const emit = defineEmits<SmartFormDesignerEvents>();
const container = useTemplateRef<HTMLDivElement>('container');
const designer = shallowRef<FcDesignerInstance>();
let app: App | undefined;

/** 获取已挂载的设计器；初始化前调用时抛出明确错误。 */
function getDesigner(): FcDesignerInstance {
  if (!designer.value) {
    throw new Error('表单设计器尚未初始化');
  }
  return designer.value;
}

/**
 * 使用 FormCreate 序列化导出规则与选项，保留特殊规则。
 * @returns 与设计器编辑状态独立的表单定义
 * @throws 设计器尚未初始化时抛出错误
 */
function getDefinition(): SmartFormDefinition {
  const instance = getDesigner();
  return {
    rule: FcDesigner.formCreate.parseJson(instance.getJson()),
    option: FcDesigner.formCreate.parseJson(
      `[${instance.getOptionsJson()}]`,
    )[0] as SmartFormDefinition['option'],
  };
}

/**
 * 加载表单定义，复制规则和选项以避免修改外部数据。
 * @param definition 待加载的规则和表单配置
 * @returns 无返回值
 * @throws 设计器尚未初始化时抛出错误
 */
function setDefinition(definition: SmartFormDefinition): void {
  const instance = getDesigner();
  // 两个 UI 栈的选项类型不同，在 JSON 导入边界使用设计器自身的类型。
  instance.setOptions(
    FcDesigner.formCreate.parseJson(
      FcDesigner.formCreate.toJson([definition.option]),
    )[0] as DesignerOptions,
  );
  instance.setRule(FcDesigner.formCreate.copyRules(definition.rule));
}

/**
 * 导出可保存的完整定义 JSON，由设计器负责规则与选项的特殊值序列化。
 * @returns 包含 rule 和 option 的 JSON 对象文本
 * @throws 设计器尚未初始化时抛出错误
 */
function getJson(): string {
  const instance = getDesigner();
  return `{"rule":${instance.getJson()},"option":${instance.getOptionsJson()}}`;
}

/**
 * 恢复完整定义 JSON，复用 FormCreate 解析规则与选项中的特殊值。
 * @param json getJson 导出的 JSON 对象文本
 * @returns 无返回值
 * @throws 未初始化、JSON 语法或定义结构错误时抛出错误
 */
function setJson(json: string): void {
  const { rule, option } =
    FcDesigner.formCreate.parseJson(`[${json}]`)[0] ?? {};
  // 在修改设计器前确认必要结构，避免误贴填写数据时覆盖现有定义。
  if (
    !Array.isArray(rule) ||
    !option ||
    typeof option !== 'object' ||
    Array.isArray(option)
  ) {
    throw new Error('表单定义必须包含 rule 数组和 option 对象');
  }
  setDefinition({ rule, option });
}

const publicApi: SmartFormDesignerApi = {
  getDefinition,
  getJson,
  setDefinition,
  setJson,
};

watch(
  () => props.definition,
  (definition) => {
    if (designer.value) {
      setDefinition(definition ?? { rule: [], option: {} });
    }
  },
);

onMounted(async () => {
  const mountContainer = container.value;
  // 模板 ref 未就绪时跳过创建，避免挂载到空容器。
  if (!mountContainer) {
    return;
  }

  // FcDesigner 依赖全局 a-* 组件；限定在独立应用内，避免覆盖宿主的 antdv-next。
  app = createApp({
    name: 'SmartFormDesignerHost',
    setup: () => () =>
      h(FcDesigner, {
        ref: designer,
        height:
          typeof props.height === 'number' ? `${props.height}px` : props.height,
        config: props.config,
        onSave: () => emit('save', getDefinition()),
      }),
  });
  app.use(AntDesignVue);
  app.use(FcDesigner);
  app.use(FcDesigner.formCreate);
  app.mount(mountContainer);
  // 嵌套应用的模板 ref 在宿主本次挂载刷新完成后才可读取。
  await nextTick();
  if (props.definition) {
    setDefinition(props.definition);
  }
  emit('ready', publicApi);
});

onBeforeUnmount(() => {
  app?.unmount();
  designer.value = undefined;
});

defineExpose(publicApi);
</script>

<template>
  <div ref="container"></div>
</template>
