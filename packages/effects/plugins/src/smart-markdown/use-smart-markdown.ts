import type { SmartMarkdownApi, SmartMarkdownProps } from './types';

import { defineComponent, h, mergeProps, onBeforeUpdate } from 'vue';

import { Store, useStore } from '@vben-core/shared/store';
import { mergeWithArrayOverride } from '@vben-core/shared/utils';

import SmartMarkdown from './smart-markdown.vue';

/**
 * 创建共享配置和内容状态的 Markdown 组件及 API。
 *
 * @param options 初始化配置；后续通过 API 或组件属性更新，组件显式属性优先
 * @returns Markdown 组件与管理 API 的只读元组；一组返回值对应一个组件实例
 */
export function useSmartMarkdown(options: SmartMarkdownProps = {}) {
  const store = new Store<SmartMarkdownProps>({ value: '', ...options });
  const api: SmartMarkdownApi = {
    getValue: () => store.state.value ?? '',
    setState: (stateOrFn) => {
      store.setState((previous) =>
        mergeWithArrayOverride(
          typeof stateOrFn === 'function' ? stateOrFn(previous) : stateOrFn,
          previous,
        ),
      );
    },
    setValue: (value) => {
      api.setState({ value });
    },
    useStore: (selector) => useStore(store, selector),
  };

  const Markdown = defineComponent(
    (props: InstanceType<typeof SmartMarkdown>['$props'], { attrs, slots }) => {
      const state = useStore(store);

      /** attrs 本身不具备响应性，在组件更新前同步外部绑定的内容。 */
      const syncValue = () => {
        const value = props.value ?? attrs.value;
        if (typeof value === 'string' && value !== store.state.value) {
          api.setValue(value);
        }
      };
      syncValue();
      onBeforeUpdate(syncValue);

      return () =>
        h(
          SmartMarkdown,
          mergeProps(
            { ...state.value },
            // 先保存输入，再调用宿主监听器，确保监听器读取 API 时取得最新内容。
            { 'onUpdate:value': api.setValue },
            { ...props },
            attrs,
          ),
          slots,
        );
    },
    { name: 'UseSmartMarkdown', inheritAttrs: false },
  );

  return [Markdown, api] as const;
}

/** useSmartMarkdown 的函数签名，供业务适配层复用。 */
export type UseSmartMarkdown = typeof useSmartMarkdown;
