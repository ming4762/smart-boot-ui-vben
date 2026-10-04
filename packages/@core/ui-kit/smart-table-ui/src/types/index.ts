import type { VxeGridDefines, VxeGridPropTypes, VxeUIExport } from 'vxe-table';

import type { Component, EmitFn, Ref, Slots } from 'vue';

import type { SmartAuthType } from '@vben-core/typings';

import type { SmartTableApi } from '../smart-table-api';
import type { SmartTableAction } from './SmartTableActionType';
import type { SmartTableRenderProps } from './SmartTableCommonType';
import type { SmartTableMessageHandler } from './SmartTableMessageType';

/**
 * table layout props
 */
interface SmartTableLayoutProps {
  showSearch?: boolean;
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
  proxyDelete: [{ status: boolean }];
  register: [SmartTableAction<T>];
  'toolbar-tool-click': [VxeGridDefines.ToolbarToolClickEventParams<T>];
};

/** 根据事件声明约束 hooks 的事件名称和参数元组，保持 Vue emit 的调用契约。 */
type SmartTableEmit<T = any> = EmitFn<SmartTableRenderListeners<T>>;

/**
 * SmartTable props
 */
interface SmartTableProps<T = any> extends SmartTableRenderProps<T> {
  abc?: string;
}

/**
 * SmartTable API 类型别名，所有方法由 SmartTableApi 固定提供。
 */
type ExtendSmartTableApi<T = any> = SmartTableApi<T>;

/**
 * 初始化表格接口
 */
interface SetupSmartTable {
  componentHandler?: (name: string) => Component | string | undefined;
  configSmartTable: (ui: VxeUIExport) => void;
  // 默认插槽
  defaultSlots?: () => Slots;
  i18nHandler?: (key: string, args?: any) => string;
  messageHandler?: SmartTableMessageHandler;
  permissionHandler?: (code?: SmartAuthType) => boolean;
  watcherField: Ref<{ locale: string; theme: string }>;
}

export type {
  ExtendSmartTableApi,
  SetupSmartTable,
  SmartTableAction,
  SmartTableEmit,
  SmartTableLayoutProps,
  SmartTableProps,
  SmartTableRenderListeners,
};

export type {
  SmartPulldownTableEvent,
  SmartPulldownTableProps,
  SmartPulldownTableValue,
} from './SmartPulldownTable';
export type {
  SearchSymbol,
  SmartSearchFormParameter,
  SmartSearchFormProps,
  SmartSearchFormSchema,
  SmartSearchFormSeparator,
} from './SmartSearchFormType';
export type {
  AfterSaveData,
  SmartTableAddEditConfig,
  SmartTableAddEditFormConfig,
  SmartTableAddEditModalConfig,
  SmartTableModalSlots,
} from './SmartTableAddEditType';
export type {
  SmartTableAjaxQueryParams,
  SmartTableFetchParams,
  SmartTableProxyAjax,
  SmartTableProxyConfig,
} from './SmartTableAjaxType';
export type { SmartTableAuthConfig } from './SmartTableAuthType';
export type {
  SmartTableButton,
  SmartTableButtonCode,
  SmartTableButtonRender,
  SmartTableToolbarTool,
} from './SmartTableButtonType';

export type {
  SmartTableColumn,
  SmartTableColumnComponent,
  SmartTableColumnDynamicClass,
  SmartTableColumnDynamicStyle,
  SmartTableColumnFormat,
  SmartTableColumnFormatType,
  SmartTableColumnType,
  SmartTableEditRender,
  SmartTableEditRenderName,
  SmartTableEditRenderPropsHandler,
} from './SmartTableColumnType';
export type {
  SmartCheckboxConfig,
  SmartTableBasicFormConfig,
  SmartTableRenderProps,
  SmartTableSize,
  SmartTableToolbarConfig,
} from './SmartTableCommonType';

export type { SmartTableMessageHandler } from './SmartTableMessageType';
export type {
  SmartTableActionItem,
  SmartTableRowActionProps,
} from './SmartTableRowActionType';
export type { RowTriggerMode, SmartTableSeqConfig } from './SmartTableRowType';
export type {
  SmartTableToolbarColumnConfig,
  SmartTableToolbarSizeSetting,
} from './SmartTableToolbarConfigType';
