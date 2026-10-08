import type {
  VxeComponentSizeType,
  VxeGridEventProps,
  VxeGridProps,
  VxeGridPropTypes,
  VxeTablePropTypes,
} from 'vxe-table';

import type { ClassType } from '@vben-core/typings';

import type { SmartSearchFormProps } from './SmartSearchFormType';
import type { SmartTableAuthConfig } from './SmartTableAdapterType';
import type { SmartTableAddEditConfig } from './SmartTableAddEditType';
import type { SmartTableProxyConfig } from './SmartTableAjaxType';
import type { SmartTableColumn } from './SmartTableColumnType';
import type { SmartTableProxyDeleteEventData } from './SmartTableEventType';
import type { SmartTableToolbarConfig } from './SmartTableToolbarType';

/**
 * 行触发模式，单选/多选
 */
type RowTriggerMode = 'multiple' | 'single';

/**
 * 序号配置项
 */
interface SmartTableSeqConfig<T = any> extends VxeTablePropTypes.SeqConfig<T> {
  // 序号是否绑定分页
  seqBindPage?: boolean;
}

/**
 * 表格尺寸 TODO：tiny未支持
 */
type SmartTableSize = 'tiny' | VxeComponentSizeType;

/**
 * 表格 checkbox配置
 */
interface SmartCheckboxConfig<
  T = any,
> extends VxeTablePropTypes.CheckboxConfig<T> {
  // 是否支持ctrl选中，rowTrigger必须为single
  rowCtrl?: boolean;
  // 是否支持shift多选，rowTrigger必须为single
  rowShift?: boolean;
  // 是否支持行触发选中
  rowTrigger?: RowTriggerMode;
}

/**
 * 表格高度
 */
type TableHeightType = number | string;

/** SmartTable 扩展配置；行类型与原生 Grid、列及业务操作保持一致。 */
interface SmartTableBasicProps<T = any> {
  // 添加修改配置
  addEditConfig?: SmartTableAddEditConfig<T>;
  authConfig?: SmartTableAuthConfig;
  // checkbox配置
  checkboxConfig?: boolean | SmartCheckboxConfig<T>;
  class?: ClassType;
  columns?: SmartTableColumn<T>[];
  height?: TableHeightType;
  /** SmartTable 删除完成事件沿用 status 结果，区别于 VXE 原生代理删除事件参数。 */
  onProxyDelete?: (result: SmartTableProxyDeleteEventData) => void;
  // 分页配置
  pagerConfig?: boolean | VxeGridPropTypes.PagerConfig;
  proxyConfig?: SmartTableProxyConfig<T>;
  // 搜索表单配置
  searchFormConfig?: SmartSearchFormProps;
  seqConfig?: SmartTableSeqConfig<T>;
  size?: SmartTableSize;
  toolbarConfig?: SmartTableToolbarConfig;
  // 是否使用搜索表单
  useSearchForm?: boolean;
}

/** 原生 Grid 配置与事件，使用 SmartTable 扩展替换同名配置。 */
type SmartTableProps<T = any> = Omit<VxeGridEventProps<T>, 'onProxyDelete'> &
  Omit<
    VxeGridProps<T>,
    | 'checkboxConfig'
    | 'columns'
    | 'pagerConfig'
    | 'proxyConfig'
    | 'seqConfig'
    | 'size'
    | 'toolbarConfig'
  > &
  SmartTableBasicProps<T>;

/** 保留原有名称兼容调用方；公共属性统一由 SmartTableProps 定义。 */
type SmartTableRenderProps<T = any> = SmartTableProps<T>;

export type {
  RowTriggerMode,
  SmartCheckboxConfig,
  SmartTableProps,
  SmartTableRenderProps,
  SmartTableSeqConfig,
  SmartTableSize,
};
