import type { SmartTableProps } from './types';

import { defineComponent, h, isReactive, watch } from 'vue';

import { SmartTableApi } from './smart-table-api';
import SmartTableComponent from './smart-table.vue';

/**
 * 创建绑定稳定 API 的表格组件，实例操作需要在表格挂载后调用。
 *
 * @param options 表格初始配置；响应式配置支持替换 columns
 * @returns 表格组件及其 API 实例
 */
function useSmartTable(options: SmartTableProps) {
  // 参数是否具有响应性
  const IS_REACTIVE = isReactive(options);

  const api = new SmartTableApi(options);

  const SmartTable = defineComponent(
    (props: SmartTableProps, { attrs, slots }) => {
      return () => h(SmartTableComponent, { ...props, ...attrs, api }, slots);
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
