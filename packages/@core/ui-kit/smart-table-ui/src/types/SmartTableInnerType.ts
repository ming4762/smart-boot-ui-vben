import type { ComputedRef, Ref } from 'vue';

import type { Nullable, SmartAuthType } from '@vben-core/typings';

import type { SmartSearchFormParameter } from './SmartSearchFormType';
import type { SmartTableAction } from './SmartTableActionType';
import type {
  SmartTableAddEditConfig,
  SmartTableAddEditFormConfig,
} from './SmartTableAddEditType';
import type { SmartTableRenderProps } from './SmartTablePropsType';

/** 表格内部共享的响应式状态。 */
interface SmartTableInnerContext {
  /**
   * 搜索表单显示状态
   */
  computedSearchFormVisible: ComputedRef<boolean>;
  /**
   * 表格加载状态
   */
  tableLoading: Ref<boolean>;
}

/** 供内部 hooks 使用的表格上下文，不作为公共 API。 */
type SmartTableContext = SmartTableAction & {
  getBindValues: ComputedRef<SmartTableRenderProps>;
  id: string;
  t: (key: string, args?: any) => string;
  tableInnerAction: SmartTableInnerActionType;
  tableInnerContext: SmartTableInnerContext;
  wrapRef: Ref<Nullable<HTMLElement>>;
};

/** 延迟读取当前表格上下文，避免 hooks 初始化顺序耦合。 */
type SmartTableContextHandler = () => SmartTableContext;

/**
 * 内部表格布局属性。
 * @deprecated 仅供组件内部使用；公共导出保留以兼容旧版本。
 */
interface SmartTableLayoutProps {
  showSearch?: boolean;
}

/**
 * 表格内部函数
 */
interface SmartTableInnerActionType {
  getSearchFormParameter: () => Promise<SmartSearchFormParameter | undefined>;
  hasPermission: (auth?: SmartAuthType | string) => boolean;
  setSmartTableProps: (props: Partial<SmartTableRenderProps>) => void;
}

/**
 * 内部新增编辑弹窗属性，不属于公共表格配置。
 */
interface SmartTableAddEditModalProps<T = any> {
  /** 等待保存后处理，仅返回 false 时停止完成事件与关闭流程，异常保留弹窗并反馈。 */
  afterSave?: SmartTableAddEditConfig<T>['afterSave'];
  beforeSave?: SmartTableAddEditConfig<T>['beforeSave'];
  formConfig?: Partial<SmartTableAddEditFormConfig>;
  saveFunction?: (data: any) => Promise<any>;
  t: (code: string, ...args: string[]) => string;
}

/** 弹窗初始化数据及结果通知，用于等待生命周期中的异步加载和处理关闭竞态。 */
interface SmartAddEditModalCallbackData<T = any> {
  formData?: Record<string, any>;
  getFunction?: (data: T) => Promise<T>;
  isAdd: boolean;
  /** 初始化失败时向打开弹窗的 API 调用方传播异常。 */
  onInitializeError?: (error: unknown) => void;
  /** 初始化完成返回 true，关闭或校验失败返回 false；重复通知由 Promise 忽略。 */
  onInitialized?: (ready: boolean) => void;
  selectData?: T;
  validateFunction?: SmartTableAddEditConfig<T>['afterLoadData'];
}

export type {
  SmartAddEditModalCallbackData,
  SmartTableAddEditModalProps,
  SmartTableContext,
  SmartTableContextHandler,
  SmartTableInnerActionType,
  SmartTableInnerContext,
  SmartTableLayoutProps,
};
