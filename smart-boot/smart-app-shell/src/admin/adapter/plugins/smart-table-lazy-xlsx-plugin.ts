import type { VxeUIPluginObject } from '@vben/common-ui';

import VxeUIPluginExportXLSX from '@vxe-ui/plugin-export-xlsx';

// 多个表格的首次 XLSX 操作共用一次加载；成功后继续复用已注入的 ExcelJS。
let excelReady: Promise<void> | undefined;

/**
 * 首次 XLSX 操作时加载并注入 ExcelJS，失败后允许后续操作重试。
 * @returns ExcelJS 完成注入的 Promise
 * @throws 动态模块加载或插件配置失败时拒绝 Promise
 */
function ensureExcelReady(): Promise<void> {
  excelReady ??= import('exceljs')
    .then(({ default: ExcelJS }) => {
      VxeUIPluginExportXLSX.setConfig({ ExcelJS });
    })
    .catch((error) => {
      excelReady = undefined;
      throw error;
    });
  return excelReady;
}

/** 保留 XLSX 插件的格式注册和处理逻辑，仅延迟加载 ExcelJS。 */
export const SmartTableLazyXlsxPlugin: VxeUIPluginObject = {
  /**
   * 注册官方插件，并包装本次新增的导入、导出拦截器。
   * @param vxeUI 当前 VXE UI 实例
   * @returns 无返回值；XLSX 操作通过原调用流程等待加载结果
   * @throws 官方插件未注册预期拦截器时抛出错误
   */
  install(vxeUI) {
    // 官方 XLSX 插件使用这两个事件；快照用于保留其他插件的拦截器。
    const eventTypes = ['event.export', 'event.import'] as const;
    const previousHandlers = new Map(
      eventTypes.map((eventType) => [
        eventType,
        new Set(vxeUI.interceptor.get(eventType)),
      ]),
    );
    vxeUI.use(VxeUIPluginExportXLSX);

    for (const eventType of eventTypes) {
      const handlers = vxeUI.interceptor
        .get(eventType)
        .filter((handler) => !previousHandlers.get(eventType)?.has(handler));
      if (handlers.length === 0) {
        throw new Error(`XLSX 插件未注册 ${eventType} 拦截器`);
      }
      for (const handler of handlers) {
        vxeUI.interceptor.delete(eventType, handler);
        vxeUI.interceptor.add(eventType, {
          /** XLSX 等待依赖后委托原处理器，其他格式保留同步处理路径。 */
          tableInterceptorMethod(params) {
            if (params.options.type !== 'xlsx') {
              return handler(params);
            }
            // VXE 导入忽略拦截器的 Promise，依赖内部回调结束原 importData/importByFile。
            // 在等待前捕获本次导入的拒绝回调，保证动态加载失败也能结束调用。
            const rejectImport =
              eventType === 'event.import'
                ? params.$table.internalData._importReject
                : undefined;
            const result = ensureExcelReady().then(
              () => handler(params)?.result,
            );
            return {
              // 必须同步阻止默认文件处理；拦截器本身不能直接返回 Promise。
              status: false,
              result:
                eventType === 'event.import'
                  ? result.catch((error) => {
                      rejectImport?.(error);
                    })
                  : result,
            };
          },
        });
      }
    }
  },
};
