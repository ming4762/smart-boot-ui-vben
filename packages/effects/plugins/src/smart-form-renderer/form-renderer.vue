<script setup lang="ts">
import type { App } from 'vue';

import type {
  FormCreateApi,
  SmartFormData,
  SmartFormRendererApi,
  SmartFormRendererEvents,
  SmartFormRendererProps,
} from './types';

import {
  computed,
  createApp,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  shallowRef,
  useTemplateRef,
} from 'vue';

import formCreate from '@form-create/antdv-next';
import AntdvNext from 'antdv-next';

/** 基于 antdv-next 的通用 FormCreate 渲染器，支持填写、校验和只读展示。 */
defineOptions({ name: 'SmartFormRenderer' });

const props = withDefaults(defineProps<SmartFormRendererProps>(), {
  readonly: false,
});
const emit = defineEmits<SmartFormRendererEvents>();
const model = defineModel<SmartFormData>({ default: () => ({}) });
const container = useTemplateRef<HTMLDivElement>('container');
const api = shallowRef<FormCreateApi>();
// FormCreate 会修改规则；复制后可让同一份定义用于多个填写页面。
const rules = computed(() =>
  reactive(formCreate.copyRules(props.definition.rule)),
);
const options = computed(() => ({
  ...props.definition.option,
  // 提交由宿主业务页面处理，避免表单内置按钮绕过业务流程。
  submitBtn: false,
  resetBtn: false,
  // 替换填写数据时清除未提供的旧字段值。
  forceCoverValue: true,
}));
const FormCreate = formCreate.$form();
let app: App | undefined;

/**
 * 获取当前填写数据，不包含规则和表单配置。
 * @returns 当前字段值的快照
 */
function getData(): SmartFormData {
  return api.value?.formData() ?? { ...model.value };
}

/**
 * 校验当前表单。
 * @returns 校验通过后完成的 Promise
 * @throws 未初始化错误或 FormCreate 返回的校验错误
 */
async function validate(): Promise<void> {
  // 外部刚替换 v-model 时，先让字段和 FormItem 使用最新数据。
  await nextTick();
  if (!api.value) {
    throw new Error('表单渲染器尚未初始化');
  }
  await api.value.validate();
}

const publicApi: SmartFormRendererApi = { getData, validate };

/** 同步运行时数据，并向宿主页面通知变化。 */
function updateData(data: SmartFormData): void {
  model.value = { ...data };
  emit('change', model.value);
}

onMounted(() => {
  const mountContainer = container.value;
  // 模板 ref 未就绪时跳过创建，避免挂载到空容器。
  if (!mountContainer) {
    return;
  }

  // 两套 UI 都使用 a-* 名称；独立应用仅注册本渲染器所需的 UI。
  app = createApp({
    name: 'SmartFormRendererHost',
    setup: () => () =>
      h(FormCreate, {
        rule: rules.value,
        option: options.value,
        modelValue: model.value,
        disabled: props.readonly,
        preview: props.readonly,
        'onUpdate:modelValue': updateData,
        'onUpdate:api': (value: FormCreateApi) => {
          api.value = value;
        },
        onMounted: () => emit('ready', publicApi),
      }),
  });
  app.use(AntdvNext);
  app.use(formCreate);
  app.mount(mountContainer);
});

onBeforeUnmount(() => {
  app?.unmount();
  api.value = undefined;
});

defineExpose(publicApi);
</script>

<template>
  <div ref="container"></div>
</template>
