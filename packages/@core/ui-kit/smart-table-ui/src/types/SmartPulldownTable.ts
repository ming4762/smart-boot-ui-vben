import type { VxePulldownProps } from 'vxe-pc-ui';

import type { Recordable } from '@vben-core/typings';

import type { SmartTableProps } from './SmartTablePropsType';

/** 下拉表格绑定值；null/undefined 表示清空。 */
type SmartPulldownTableValue = null | number | string | undefined;

/**
 * 下拉表格Props
 */
interface SmartPulldownTableProps<T = Recordable<any>> {
  allowClear?: boolean;
  /** 每次展开重新加载；进行中的初始化或展开请求会被复用，默认 false。 */
  alwaysLoad?: boolean;
  /** 无参数加载完整候选数组，支持 PromiseLike；加载失败时拒绝 Promise。 */
  api?: () => PromiseLike<T[]>;
  dropdownHeight?: number;
  dropdownWidth?: number;
  filterOption?: (searchValue: string, row: T) => boolean;
  /** 挂载后立即加载候选数据；false 时延迟至首次展开，默认 true。 */
  immediate?: boolean;
  pulldownProps?: Partial<VxePulldownProps>;
  searchIgnoreCase?: boolean;
  showField?: string;
  showFunction?: (row: T) => string;
  showSearch?: boolean;
  tableProps?: SmartTableProps<T>;
  /** null/undefined 表示清空，0 和空字符串均为合法选中值。 */
  value?: SmartPulldownTableValue;
  valueField: string;
}

/** 下拉表格事件；清空时 select 传 undefined，change 与绑定值类型一致。 */
interface SmartPulldownTableEvent<T = Recordable<any>> {
  change: [SmartPulldownTableValue];
  select: [T | undefined];
  'update:value': [SmartPulldownTableValue];
  visibleChange: [boolean];
}

export type {
  SmartPulldownTableEvent,
  SmartPulldownTableProps,
  SmartPulldownTableValue,
};
