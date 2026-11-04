import { parseCondition } from './condition';

// 与后端发布边界对齐，仅预检本步的节点、连线和条件；审批配置、完整连通性仍由后端校验。
const bpmn = 'http://www.omg.org/spec/BPMN/20100524/MODEL';
const nodeNames = new Set([
  'endEvent',
  'exclusiveGateway',
  'parallelGateway',
  'startEvent',
  'userTask',
]);
const attributes: Record<string, string[]> = {
  definitions: ['id', 'name', 'targetNamespace', 'exporter', 'exporterVersion'],
  process: ['id', 'name', 'isExecutable'],
  startEvent: ['id', 'name'],
  endEvent: ['id', 'name'],
  userTask: ['id', 'name'],
  exclusiveGateway: ['id', 'name', 'default', 'gatewayDirection'],
  parallelGateway: ['id', 'name', 'gatewayDirection'],
  sequenceFlow: ['id', 'name', 'sourceRef', 'targetRef'],
  conditionExpression: [],
  extensionElements: [],
  incoming: [],
  outgoing: [],
  documentation: ['id', 'textFormat'],
};

/** 只读直接子元素，防止嵌套流程或伪装的引用混入当前流程。 */
function children(element: Element, name: string): Element[] {
  return [...element.children].filter(
    (child) => child.namespaceURI === bpmn && child.localName === name,
  );
}

/** 按直接父元素限制位置；不接受子流程、事件定义或任务内部的执行配置。 */
function supportedParent(
  element: Element,
  root: Element,
  process: Element,
): boolean {
  const name = element.localName;
  const parent = element.parentElement;
  if (name === 'definitions') {
    return !parent;
  }
  if (name === 'process') {
    return parent === root;
  }
  if (nodeNames.has(name) || name === 'sequenceFlow') {
    return parent === process;
  }
  if (parent?.namespaceURI !== bpmn) {
    return false;
  }
  if (name === 'extensionElements') {
    return parent.localName === 'userTask';
  }
  if (name === 'conditionExpression') {
    return parent.localName === 'sequenceFlow';
  }
  if (['incoming', 'outgoing'].includes(name)) {
    return nodeNames.has(parent.localName);
  }
  return (
    name === 'documentation' &&
    ['definitions', 'process', ...nodeNames, 'sequenceFlow'].includes(
      parent.localName,
    )
  );
}

/**
 * 检查导入和导出的结构，不能仅靠菜单隐藏来限制不支持的执行功能。
 * @param document 已安全解析并经过扩展检查的 XML DOM；不修改文档
 * @returns 无返回值
 * @throws Error：节点/属性不受支持、流程或连线结构非法、循环或分支配置不合法
 */
export function assertBpmnStructure(document: Document): void {
  const root = document.documentElement;
  if (root.namespaceURI !== bpmn || root.localName !== 'definitions') {
    throw new Error('Expected BPMN definitions');
  }
  const processes = document.getElementsByTagNameNS(bpmn, 'process');
  const process = processes[0];
  if (
    processes.length !== 1 ||
    !process ||
    process.parentElement !== root ||
    process.getAttribute('isExecutable') !== 'true'
  ) {
    throw new Error('Expected one executable process');
  }
  const ids = new Set<string>();
  for (const element of document.querySelectorAll('*')) {
    if (element.hasAttribute('id')) {
      const id = element.getAttribute('id') ?? '';
      // XML 标识符与业务 Long ID 无关；包含 DI 的全局唯一性与后端一致。
      if (
        !/^[A-Za-z_][A-Za-z0-9_.-]{0,254}$/.test(id) ||
        id.trim() !== id ||
        ids.has(id)
      ) {
        throw new Error('Invalid or duplicate BPMN id');
      }
      ids.add(id);
    }
    if (element.namespaceURI !== bpmn) {
      continue;
    }
    const name = element.localName;
    const allowed = attributes[name];
    if (!allowed) {
      throw new Error('Unsupported BPMN element');
    }
    for (const attribute of element.attributes) {
      if (!attribute.namespaceURI && !allowed.includes(attribute.name)) {
        throw new Error('Unsupported BPMN attribute');
      }
    }
    if (!supportedParent(element, root, process)) {
      throw new Error('Unsupported BPMN element position');
    }
  }
  const nodes = [...process.children].filter(
    (child) => nodeNames.has(child.localName) && child.namespaceURI === bpmn,
  );
  const byId = new Map(nodes.map((node) => [node.getAttribute('id'), node]));
  if (
    nodes.some((node) => !node.getAttribute('id')) ||
    nodes.filter((node) => node.localName === 'startEvent').length !== 1
  ) {
    throw new Error('Expected one start event and node ids');
  }
  const incoming = new Map<Element, Element[]>();
  const outgoing = new Map<Element, Element[]>();
  for (const flow of children(process, 'sequenceFlow')) {
    const source = byId.get(flow.getAttribute('sourceRef'));
    const target = byId.get(flow.getAttribute('targetRef'));
    if (
      !flow.getAttribute('id') ||
      !source ||
      !target ||
      source === target ||
      source.localName === 'endEvent' ||
      target.localName === 'startEvent'
    ) {
      throw new Error('Invalid sequence flow');
    }
    const conditions = children(flow, 'conditionExpression');
    if (
      conditions.length > 1 ||
      conditions.some(
        (condition) =>
          source.localName !== 'exclusiveGateway' ||
          !parseCondition(condition.textContent ?? ''),
      )
    ) {
      throw new Error('Unsupported flow condition');
    }
    incoming.set(target, [...(incoming.get(target) ?? []), flow]);
    outgoing.set(source, [...(outgoing.get(source) ?? []), flow]);
  }
  for (const node of nodes) {
    const inFlows = incoming.get(node) ?? [];
    const outFlows = outgoing.get(node) ?? [];
    if (
      (['startEvent', 'userTask'].includes(node.localName) &&
        outFlows.length > 1) ||
      (node.localName.endsWith('Gateway') &&
        inFlows.length > 1 &&
        outFlows.length > 1)
    ) {
      throw new Error('Branches require separate split and merge gateways');
    }
    const defaultId = node.getAttribute('default');
    if (node.localName === 'exclusiveGateway' && outFlows.length > 1) {
      if (
        !outFlows.some((flow) => flow.getAttribute('id') === defaultId) ||
        outFlows.some(
          (flow) =>
            (flow.getAttribute('id') === defaultId) ===
            children(flow, 'conditionExpression').length > 0,
        )
      ) {
        throw new Error('Invalid exclusive gateway branches');
      }
    } else if (defaultId) {
      throw new Error('Default flow requires an exclusive split');
    }
    for (const [name, flows] of [
      ['incoming', inFlows],
      ['outgoing', outFlows],
    ] as const) {
      const declared = children(node, name);
      const refs = new Set(declared.map((ref) => ref.textContent?.trim()));
      if (
        declared.length > 0 &&
        (refs.size !== flows.length ||
          declared.length !== refs.size ||
          flows.some((flow) => !refs.has(flow.getAttribute('id') ?? '')))
      ) {
        throw new Error('Invalid flow references');
      }
    }
  }
  const degrees = new Map(
    nodes.map((node) => [node, incoming.get(node)?.length ?? 0]),
  );
  const queue = nodes.filter((node) => degrees.get(node) === 0);
  for (const node of queue) {
    for (const flow of outgoing.get(node) ?? []) {
      const target = byId.get(flow.getAttribute('targetRef'));
      if (!target) {
        throw new Error('Invalid sequence flow target');
      }
      const degree = (degrees.get(target) ?? 0) - 1;
      degrees.set(target, degree);
      if (degree === 0) {
        queue.push(target);
      }
    }
  }
  if (queue.length !== nodes.length) {
    throw new Error('BPMN cycles are not supported');
  }
}
