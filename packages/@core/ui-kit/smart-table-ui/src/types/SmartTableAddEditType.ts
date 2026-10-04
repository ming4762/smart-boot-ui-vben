import type { VNode } from 'vue';

import type { ModalApiOptions } from '@vben-core/popup-ui';

import type { SmartTableBasicFormConfig } from './SmartTableCommonType';

interface SmartTableModalSlotProps {
  isAdd: boolean;
}

type ModalFooterSlot =
  | ((data: SmartTableModalSlotProps) => null | VNode | VNode[])
  | string;

/**
 * 添加修改弹窗
 */
interface SmartTableModalSlots {
  'append-footer'?: ModalFooterSlot;
  'center-footer'?: ModalFooterSlot;
  'prepend-footer'?: ModalFooterSlot;
}

/**
 * 添加修改弹窗modal配置
 */
interface SmartTableAddEditModalConfig extends ModalApiOptions {
  slots?: SmartTableModalSlots;
}

/**
 * 添加修改表单配置
 */
interface SmartTableAddEditFormConfig extends SmartTableBasicFormConfig {
  size?: string;
}

/**
 * 添加编辑表单配置
 */
interface SmartTableAddEditConfig<T = any> {
  /** 编辑加载后的校验；接收加载结果及原选中行，等待异步结果，仅返回 false 时取消打开。 */
  afterLoadData?: (data: T, selectData?: T) => unknown;
  /** 保存后处理完整保存结果；等待异步处理，返回 false 时保留弹窗，不触发完成事件。 */
  afterSave?: (data: AfterSaveData<T>) => unknown;
  // 保存之前对数据进行处理
  beforeSave?: (data: T) => Promise<T> | T;
  /**
   * 表单配置项
   */
  formConfig?: Partial<SmartTableAddEditFormConfig>;
  /**
   * modal配置
   */
  modalConfig?: Partial<SmartTableAddEditModalConfig>;
  /** 替代默认编辑弹窗；等待异步处理，仅返回 false 表示未打开，其他结果视为已打开。 */
  openModalHandler?: (row: T, formData?: Record<string, any>) => unknown;
  // 添加修改前的校验
  saveUpdateValidate?: (
    isAdd: boolean,
    selectData?: T,
    formData?: Record<string, any>,
  ) => boolean | Promise<boolean>;
}

/** 保存完成后的数据，包含操作模式、请求行及后台返回结果。 */
interface AfterSaveData<T = any> {
  insertRecords: T[];
  isAdd: boolean;
  // 后台返回结果
  saveResult?: any;
  updateRecords: T[];
}

/**
 * SmartTableAddEditProps
 */
interface SmartTableAddEditModalProps<T = any> {
  /** 等待保存后处理，仅返回 false 时停止完成事件与关闭流程，异常保留弹窗并反馈。 */
  afterSave?: SmartTableAddEditConfig<T>['afterSave'];
  beforeSave?: SmartTableAddEditConfig<T>['beforeSave'];
  formConfig?: Partial<SmartTableAddEditFormConfig>;
  saveFunction?: (data: any) => Promise<any>;
  t: (code: string, ...args: string[]) => string;
  tableId?: string;
}

/** 弹窗初始化数据及结果通知，用于等待生命周期中的异步加载和处理关闭竞态。 */
interface SmartAddEditModalCallbackData<T = any> {
  afterSave?: () => void;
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
  AfterSaveData,
  SmartAddEditModalCallbackData,
  SmartTableAddEditConfig,
  SmartTableAddEditFormConfig,
  SmartTableAddEditModalConfig,
  SmartTableAddEditModalProps,
  SmartTableModalSlots,
};
