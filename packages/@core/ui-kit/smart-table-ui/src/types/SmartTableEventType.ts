import type { VxeGridDefines, VxeGridPropTypes } from 'vxe-table';

import type { EmitFn } from 'vue';

import type { SmartTableAction } from './SmartTableActionType';

/** SmartTable 删除完成事件结果，与 VXE 原生删除事件参数保持独立。 */
interface SmartTableProxyDeleteEventData {
  status: boolean;
}

/**
 * SmartTable事件
 */
type SmartTableRenderListeners<T = any> = {
  addEditModalShow: [
    {
      // 新增或未传入额外表单数据时允许为空，与弹窗打开参数保持一致。
      formData?: Record<string, any>;
      isAdd: boolean;
      selectData?: T;
    },
  ];
  afterSaveUpdate: [boolean];
  cellClick: [VxeGridDefines.CellClickEventParams<T>];
  formQuery: [];
  // 表格初始化完成时间
  initialized: [];
  'proxy-query': [
    VxeGridPropTypes.ProxyAjaxQueryParams<T> &
      VxeGridPropTypes.ProxyAjaxResponseParams,
  ];
  proxyDelete: [SmartTableProxyDeleteEventData];
  register: [SmartTableAction<T>];
  'toolbar-tool-click': [VxeGridDefines.ToolbarToolClickEventParams<T>];
};

/** 根据事件声明约束 hooks 的事件名称和参数元组，保持 Vue emit 的调用契约。 */
type SmartTableEmit<T = any> = EmitFn<SmartTableRenderListeners<T>>;

export type {
  SmartTableEmit,
  SmartTableProxyDeleteEventData,
  SmartTableRenderListeners,
};
