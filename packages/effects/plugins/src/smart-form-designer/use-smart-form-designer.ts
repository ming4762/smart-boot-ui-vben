import type { SmartFormDesignerApi } from './types';

import { defineComponent, h, onBeforeUnmount } from 'vue';

import SmartFormDesigner from './form-designer.vue';

/**
 * 创建绑定独立 API 的表单设计器，在组件 ready 后调用 API。
 * @returns 设计器组件与 API 的只读元组；组件属性和事件与 SmartFormDesigner 一致
 * @throws API 在组件初始化前或卸载后调用时抛出错误
 */
export function useSmartFormDesigner() {
  let instance: SmartFormDesignerApi | undefined;

  /** 获取已就绪的组件 API，避免在组件初始化前操作设计器。 */
  function getApi(): SmartFormDesignerApi {
    if (!instance) {
      throw new Error('表单设计器尚未初始化');
    }
    return instance;
  }

  const api: SmartFormDesignerApi = {
    getDefinition: () => getApi().getDefinition(),
    getJson: () => getApi().getJson(),
    setDefinition: (definition) => getApi().setDefinition(definition),
    setJson: (json) => getApi().setJson(json),
  };

  const Designer = defineComponent(
    (
      props: InstanceType<typeof SmartFormDesigner>['$props'],
      { attrs, slots },
    ) => {
      onBeforeUnmount(() => {
        instance = undefined;
      });

      return () => {
        const componentProps = { ...props, ...attrs };
        return h(
          SmartFormDesigner,
          {
            ...componentProps,
            onReady: (value: SmartFormDesignerApi) => {
              // 先绑定 API，确保宿主在 ready 事件内即可调用返回的 API。
              instance = value;
              componentProps.onReady?.(value);
            },
          },
          slots,
        );
      };
    },
    { name: 'UseSmartFormDesigner', inheritAttrs: false },
  );

  return [Designer, api] as const;
}
