import type { SmartTableProps } from './types/SmartTablePropsType';

import { defineComponent, h, isReactive, watch } from 'vue';

import { SmartTableApi } from './smart-table-api';
import SmartTableComponent from './smart-table.vue';

/**
 * 创建绑定稳定 API 的表格组件，实例操作需要在表格挂载后调用。
 *
 * @typeParam T 表格行数据类型；无法推断且未指定时沿用 any
 * @param options 表格初始配置；响应式配置支持替换 columns
 * @returns 保留行类型的表格组件及其 API 实例
 * @throws 创建配置 Store 时的异常向调用方传播
 */
function useSmartTable<T extends Record<string, any> = any>(
  options: SmartTableProps<T>,
) {
  // 参数是否具有响应性
  const IS_REACTIVE = isReactive(options);

  const api = new SmartTableApi<T>(options);

  const SmartTable = defineComponent(
    (props: SmartTableProps<T>, { attrs, slots }) => {
      return () =>
        h(SmartTableComponent<T>, { ...props, ...attrs, api }, slots);
    },
    {
      name: 'SmartTable',
      inheritAttrs: false,
    },
  );
  if (IS_REACTIVE) {
    watch(
      () => options.columns,
      () => api.setState({ columns: options.columns }),
      { immediate: true },
    );
  }
  return [SmartTable, api] as const;
}

export { useSmartTable };
