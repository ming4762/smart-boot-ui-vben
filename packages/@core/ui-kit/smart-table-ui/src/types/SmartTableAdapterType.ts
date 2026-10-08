import type { VxeUIExport } from 'vxe-table';

import type { Component, Ref, Slots } from 'vue';

import type { SmartAuthType } from '@vben-core/typings';

/** 无权限时隐藏或禁用操作入口。 */
type SmartAuthDisplayMode = 'disabled' | 'hide';

/** 表格操作权限适配配置。 */
interface SmartTableAuthConfig {
  /**
   * 判断权限函数
   * @param auth
   */
  authHandler: (auth?: SmartAuthType) => boolean;
  /**
   * 默认的显示模式
   */
  displayMode?: SmartAuthDisplayMode;
}

/** 表格消息与确认弹窗适配器，由宿主 UI 库实现。 */
interface SmartTableMessageHandler {
  /** 确认适配器应传递 onOk/onCancel/afterClose；关闭时调用 afterClose，等待 onOk 的 Promise 后关闭。 */
  confirm: (options: Record<string, any>) => void;
  error: (message: string) => void;
  success: (message: string) => void;
  warning: (message: string) => void;
}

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

export type { SetupSmartTable, SmartTableAuthConfig, SmartTableMessageHandler };
