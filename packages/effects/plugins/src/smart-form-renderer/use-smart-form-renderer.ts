import type { SmartFormRendererApi } from './types';

import { defineComponent, h, onBeforeUnmount } from 'vue';

import SmartFormRenderer from './form-renderer.vue';

/**
 * 创建绑定独立 API 的表单渲染器，在组件 ready 后调用 API。
 * @returns 渲染器组件与 API 的只读元组；组件属性、v-model 和事件与 SmartFormRenderer 一致
 * @throws API 在组件初始化前或卸载后调用时抛出错误；validate 会透传校验错误
 */
export function useSmartFormRenderer() {
  let instance: SmartFormRendererApi | undefined;

  /** 获取已就绪的组件 API，避免在组件初始化前操作表单。 */
  function getApi(): SmartFormRendererApi {
    if (!instance) {
      throw new Error('表单渲染器尚未初始化');
    }
    return instance;
  }

  const api: SmartFormRendererApi = {
    getData: () => getApi().getData(),
    validate: async () => getApi().validate(),
  };

  const Renderer = defineComponent(
    (
      props: InstanceType<typeof SmartFormRenderer>['$props'],
      { attrs, slots },
    ) => {
      onBeforeUnmount(() => {
        instance = undefined;
      });

      return () => {
        const componentProps = { ...props, ...attrs };
        return h(
          SmartFormRenderer,
          {
            ...componentProps,
            onReady: (value: SmartFormRendererApi) => {
              // 先绑定 API，确保宿主在 ready 事件内即可调用返回的 API。
              instance = value;
              componentProps.onReady?.(value);
            },
          },
          slots,
        );
      };
    },
    { name: 'UseSmartFormRenderer', inheritAttrs: false },
  );

  return [Renderer, api] as const;
}
