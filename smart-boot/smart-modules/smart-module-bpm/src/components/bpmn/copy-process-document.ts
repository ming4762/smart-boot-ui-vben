import type { BpmDesignerDocument } from '../../types/designer';

/**
 * 将流程图复制给目标定义，仅替换流程 ID 及图形对流程的引用，保留节点 ID 和审批规则。
 * @param xml 模板或空白流程 XML
 * @param targetKey 当前流程定义自己的 Key
 * @returns 可独立导入的目标文档
 * @throws XML 格式错误或缺少唯一流程时抛出错误；其余规则由画布既有预检负责
 */
export function copyProcessDocument(
  xml: string,
  targetKey: string,
): BpmDesignerDocument {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const processes = document.getElementsByTagNameNS(
    'http://www.omg.org/spec/BPMN/20100524/MODEL',
    'process',
  );
  const process = processes[0];
  if (
    document.querySelector('parsererror') ||
    processes.length !== 1 ||
    !process
  ) {
    throw new Error('Invalid BPMN process');
  }
  const originalKey = process.getAttribute('id');
  process.setAttribute('id', targetKey);
  // BPMNPlane 指向 process；不能对整段 XML 做字符串替换，以免误改名称、规则或其他 ID。
  for (const plane of document.getElementsByTagNameNS(
    'http://www.omg.org/spec/BPMN/20100524/DI',
    'BPMNPlane',
  )) {
    if (plane.getAttribute('bpmnElement') === originalKey)
      plane.setAttribute('bpmnElement', targetKey);
  }
  return {
    key: targetKey,
    xml: new XMLSerializer().serializeToString(document),
  };
}
