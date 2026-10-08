/** 工具栏渲染器注册名称，供注册模块和工具栏配置共同引用。 */
export const SmartTableToolbarCustomRenderer =
  'SmartTableToolbarCustomRenderer';
export const SmartTableToolbarVxeButtonRenderer =
  'SmartTableToolbarVxeButtonRenderer';
export const SmartTableToolbarComponentRenderer =
  'SmartTableToolbarComponentRenderer';
export const SmartTableToolbarSlotRenderer = 'SmartTableToolbarSlotRenderer';

/** 已注册的 SmartTable 工具栏渲染器名称。 */
export type VxeTableRenderer =
  | typeof SmartTableToolbarComponentRenderer
  | typeof SmartTableToolbarCustomRenderer
  | typeof SmartTableToolbarSlotRenderer
  | typeof SmartTableToolbarVxeButtonRenderer;
