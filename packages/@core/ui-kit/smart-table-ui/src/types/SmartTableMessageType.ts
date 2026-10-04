interface SmartTableMessageHandler {
  /** 确认适配器应传递 onOk/onCancel/afterClose；关闭时调用 afterClose，等待 onOk 的 Promise 后关闭。 */
  confirm: (options: Record<string, any>) => void;
  error: (message: string) => void;
  success: (message: string) => void;
  warning: (message: string) => void;
}

export type { SmartTableMessageHandler };
