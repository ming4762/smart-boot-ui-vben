import type {
  VxeColumnPropTypes,
  VxeColumnSlotTypes,
  VxeGridPropTypes,
  VxeTableConstructor,
  VxeTableDefines,
  VxeTablePropTypes,
} from 'vxe-table';

/**
 * 列类型
 */
type SmartTableColumnComponent =
  | 'booleanTag'
  | 'button'
  | 'copyText'
  | 'switch'
  | 'tag'
  | 'useYnTag';

type SmartColumnAutoClass = 'Boolean';

/**
 * 可编辑表格组件
 */
type SmartTableEditRenderName =
  // 保留内置名称提示，同时允许业务注册的编辑渲染器。
  | '$input'
  | '$select'
  | '$switch'
  | 'AAutocomplete'
  | 'AButton'
  | 'AButtons'
  | 'ACascader'
  | 'ADatePicker'
  | 'AInput'
  | 'AInputNumber'
  | 'AMonthPicker'
  | 'ARangePicker'
  | 'ARate'
  | 'ASelect'
  | 'ASwitch'
  | 'ATimePicker'
  | 'ATreeSelect'
  | 'AWeekPicker'
  | 'input'
  | 'select'
  | 'textarea'
  | (string & {});

/** 按当前行生成编辑组件 props，保留行类型和组件参数类型。 */
type SmartTableEditRenderPropsHandler<D = any, P = Record<string, any>> = (
  row: D,
) => P;

type SmartTableColumnType = 'date' | 'dateTime' | VxeColumnPropTypes.Type;

/**
 * 可编辑编辑列配置
 */
interface SmartTableEditRender<D = any, P = Record<string, any>> extends Omit<
  VxeColumnPropTypes.EditRender<D, P>,
  'autofocus' | 'props'
> {
  autofocus?: boolean | string;
  name?: SmartTableEditRenderName;
  props?: P | SmartTableEditRenderPropsHandler<D, P>;
  // 是否必填
  required?: boolean;
  // 校验规则
  rules?: VxeTableDefines.ValidatorRule<D>[];
  // 是否阻止回车键事件冒泡，组织后回车不会调到下一行，默认true
  stopEnterBubbling?: boolean;
}

/**
 * 表格列动态class
 */
type SmartTableColumnDynamicClass<T = any> =
  | ((params: {
      $columnIndex: number;
      $rowIndex: number;
      $table: VxeTableConstructor<T>;
      _columnIndex: number;
      _rowIndex: number;
      column: VxeTableDefines.ColumnInfo<T>;
      columnIndex: number;
      row: T;
      rowIndex: number;
    }) => null | string | { [key: string]: boolean })
  | string;

/**
 * 列格式化类型
 */
type SmartTableColumnFormatType = 'date' | 'datetime';
type SmartTableColumnFormat<T = any> =
  | [SmartTableColumnFormatType, string]
  | SmartTableColumnFormatType
  | VxeColumnPropTypes.Formatter<T>;

/**
 * 列配置
 */
interface SmartTableColumn<T = any> extends Omit<
  VxeGridPropTypes.Column<T>,
  'children' | 'editRender' | 'type'
> {
  // 自动class
  autoClass?: SmartColumnAutoClass;
  /** 分组子列同样支持 SmartTable 的编辑校验扩展。 */
  children?: SmartTableColumn<T>[];
  component?: SmartTableColumnComponent;
  /** booleanTag/useYnTag/button/tag 的 default 仅在 null/undefined 时回退至行值。 */
  componentProps?:
    | ((params: VxeColumnSlotTypes.DefaultSlotParams<T>) => Record<string, any>)
    | Record<string, any>;
  // 动态CLASS
  dynamicClass?: SmartTableColumnDynamicClass<T>;
  /** 样式对象或回调，沿用 VXE 单元格样式契约，避免任意值被当作函数调用。 */
  dynamicStyle?: SmartTableColumnDynamicStyle<T>;
  editRender?: SmartTableEditRender<T>;
  flag?: 'ACTION' | 'CHECKBOX' | 'DEFAULT' | 'INDEX' | 'RADIO';
  formatter?: SmartTableColumnFormat<T>;
  type?: SmartTableColumnType;
}

/**
 * 表格列动态样式，复用 VXE 的样式对象、回调参数及返回值类型。
 */
type SmartTableColumnDynamicStyle<T = any> = VxeTablePropTypes.CellStyle<T>;

type SmartTableColumnAutoClass = 'Boolean';

export type {
  SmartTableColumn,
  SmartTableColumnAutoClass,
  SmartTableColumnComponent,
  SmartTableColumnDynamicClass,
  SmartTableColumnDynamicStyle,
  SmartTableColumnFormat,
  SmartTableColumnFormatType,
  SmartTableColumnType,
  SmartTableEditRender,
  SmartTableEditRenderName,
  SmartTableEditRenderPropsHandler,
};
