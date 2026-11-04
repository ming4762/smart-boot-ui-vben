/** 只读文档标识应包含实际版本/实例上下文；更换版本时更换 key，不要求等于 process.id。 */
export interface BpmViewerDocument {
  key: string;
  xml: string;
}

/** 仅展示调用方明确提供的状态；未提供或未知的状态不推断为已完成。 */
export type BpmViewerState =
  | 'active'
  | 'cancelled'
  | 'completed'
  | 'rejected'
  | 'unknown';

/** 高亮与图例作为同一文档的快照传入，防止异步返回的旧实例状态污染新图。 */
export interface BpmViewerHighlights {
  documentKey: string;
  elements: { id: string; state: BpmViewerState }[];
  /** 未传时采用对应状态的国际化图例；自定义标签仅按文本渲染。 */
  legend?: { state: BpmViewerState; label: string }[];
}

/** 只暴露定位能力，不暴露 Viewer、businessObject 或 XML 修改/导出接口。 */
export interface BpmViewerHandle {
  /**
   * 滚动到已有图形并显示定位光晕，不改变流程内容。
   * @param id BPMN 元素 ID，不是业务 Long ID
   * @returns 是否定位成功；忙碌、未就绪、卸载或找不到图形时返回 false 并显示提示
   * @throws 无业务异常
   */
  focusElement(id: string): boolean;
}
