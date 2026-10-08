import type { VxeButtonProps } from 'vxe-pc-ui';
import type { VxeGridPropTypes, VxeToolbarPropTypes } from 'vxe-table';

import type { Component, ComputedRef, Ref, VNode } from 'vue';

import type { SmartAuthType } from '@vben-core/typings';

type SmartTableButtonType = 'button' | 'reset' | 'submit' | 'text';
type SmartTableButtonStatus =
  | 'danger'
  | 'info'
  | 'primary'
  | 'success'
  | 'warning';
type SmartTableButtonCode =
  // VXE 支持业务自定义编码，保留内置编码提示而不限制扩展。
  | 'delete'
  | 'export'
  | 'import'
  | 'insert'
  | 'insert_actived'
  | 'mark_cancel'
  | 'ModalAdd'
  | 'ModalEdit'
  | 'open_export'
  | 'open_import'
  | 'query'
  | 'reload'
  | 'remove'
  | 'reset_custom'
  | 'save'
  | 'useYnFalse'
  | 'useYnTrue'
  | (string & {});

type SmartTableButtonCustomRender = 'ant' | 'element';

/**
 * 下拉按钮配置
 */
interface SmartTableBasicButtonDropdowns {
  auth?: SmartAuthType | string;
  circle?: boolean;
  code?: SmartTableButtonCode;
  disabled?: boolean | ComputedRef<boolean>;
  icon?: string;
  name?: string;
  round?: boolean;
  // 按钮状态
  status?: SmartTableButtonStatus;
  // 按钮类型
  type?: SmartTableButtonType;
  visible?: boolean;
}

/**
 * 按钮渲染配置
 */
interface SmartTableButtonRender {
  events?: any;
  name?: string;
  props?: any;
}

/** 工具栏按钮及递归下拉项配置。 */
interface SmartTableButton extends SmartTableBasicButtonDropdowns {
  buttonRender?: SmartTableButtonRender;
  // 点击事件是否触发加载状态
  clickLoading?: boolean;
  // 是否是ant-design按钮，false：使用vxe-table原有的按钮，true使用VxeTableToolButtonRenderer进行渲染
  customRender?: SmartTableButtonCustomRender;
  'destroy-on-close'?: boolean;
  /** 下拉项支持与顶层按钮相同的配置转换和权限约束。 */
  dropdowns?: SmartTableButton[];
  placement?: string;
  props?:
    | ComputedRef<Record<string, any>>
    | Record<string, any>
    | Ref<Record<string, any>>;
  // 是否使用插槽
  slot?: ((button: SmartTableButton) => [VNode] | string | VNode) | string;
  transfer?: boolean;
}

/** 工具栏工具配置，可通过组件或插槽扩展。 */
interface SmartTableToolbarTool extends VxeToolbarPropTypes.ToolConfig {
  code?: string;

  component?: Component;

  props?: Record<string, any>;

  slot?: ((tool: SmartTableToolbarTool) => [VNode] | string | VNode) | string;
}

/**
 * 工具栏列设置配置
 */
interface SmartTableToolbarColumnConfig {
  buttonProps?: VxeButtonProps;
  trigger?: 'click' | 'hover' | 'manual';
}

/** 工具栏尺寸设置按钮配置。 */
interface SmartTableToolbarSizeSetting {
  buttonProps?: VxeButtonProps;
}

/** SmartTable 工具栏配置，组合按钮、工具及内置列和尺寸设置。 */
interface SmartTableToolbarConfig extends Omit<
  VxeGridPropTypes.ToolbarConfig,
  'buttons'
> {
  buttons?: SmartTableButton[];
  column?: boolean | SmartTableToolbarColumnConfig;
  // 是否显示搜索
  showSearch?: boolean | SmartTableToolbarTool;
  // 尺寸配置
  sizeSetting?: boolean | SmartTableToolbarSizeSetting;
  tools?: SmartTableToolbarTool[];
}

export type {
  SmartTableButton,
  SmartTableButtonCode,
  SmartTableButtonRender,
  SmartTableToolbarColumnConfig,
  SmartTableToolbarConfig,
  SmartTableToolbarSizeSetting,
  SmartTableToolbarTool,
};
