import type BpmnAutoPlace from 'bpmn-js/lib/features/auto-place/BpmnAutoPlace';
import type Modeling from 'bpmn-js/lib/features/modeling/Modeling';
import type BpmnRules from 'bpmn-js/lib/features/rules/BpmnRules';
import type { Connection, Element } from 'bpmn-js/lib/model/Types';

// 与后端 BpmBpmnXmlValidator.FLOW_NODES 对齐；顺序流不是节点。
const bpmNodeTypes = new Set([
  'bpmn:EndEvent',
  'bpmn:ExclusiveGateway',
  'bpmn:ParallelGateway',
  'bpmn:StartEvent',
  'bpmn:UserTask',
]);

/** 只接受普通事件和用户任务，避免从其他画布粘贴带执行语义的变体。 */
function supportedNode(element: Element): boolean {
  const bo = element.businessObject;
  const allowed = ['id', 'name', 'documentation', 'incoming', 'outgoing'];
  // renderer 会为普通事件读取并补出空数组；只允许这个空占位，非空事件定义仍拒绝。
  if (['bpmn:EndEvent', 'bpmn:StartEvent'].includes(element.type)) {
    allowed.push('eventDefinitions');
  }
  if (element.type === 'bpmn:UserTask') {
    allowed.push(
      'extensionElements',
      'formEditable',
      'task:formEditable',
      'assignee',
      'candidateUsers',
      'flowable:assignee',
      'flowable:candidateUsers',
    );
  }
  if (element.type.endsWith('Gateway')) {
    allowed.push('gatewayDirection');
  }
  if (element.type === 'bpmn:ExclusiveGateway') {
    allowed.push('default');
  }
  return (
    bpmNodeTypes.has(element.type) &&
    Object.keys(bo).every(
      (key) => key.startsWith('$') || allowed.includes(key),
    ) &&
    Object.keys(bo.$attrs ?? {}).every(
      (key) => key === 'xmlns' || key.startsWith('xmlns:'),
    ) &&
    !bo.eventDefinitions?.length &&
    !bo.loopCharacteristics &&
    !bo.isForCompensation &&
    !bo.triggeredByEvent
  );
}

/** 检查新增边后的度数与有向无环约束；不要求编辑中的草稿已完整连通。 */
function supportedGraph(
  nodes: Element[],
  flows: Pick<Connection, 'businessObject' | 'source' | 'target'>[],
): boolean {
  const nodeSet = new Set<Connection['source']>(nodes);
  const incoming = new Map<Connection['source'], number>();
  const outgoing = new Map<Connection['source'], Connection['target'][]>();
  for (const flow of flows) {
    const { source, target } = flow;
    if (
      !source ||
      !target ||
      source === target ||
      !nodeSet.has(source) ||
      !nodeSet.has(target) ||
      source.type === 'bpmn:EndEvent' ||
      target.type === 'bpmn:StartEvent' ||
      (flow.businessObject?.conditionExpression &&
        source.type !== 'bpmn:ExclusiveGateway')
    ) {
      return false;
    }
    incoming.set(target, (incoming.get(target) ?? 0) + 1);
    const next = outgoing.get(source) ?? [];
    next.push(target);
    outgoing.set(source, next);
  }
  const degrees = new Map<Connection['source'], number>(
    nodes.map((node) => [node, incoming.get(node) ?? 0]),
  );
  for (const node of nodes) {
    const out = outgoing.get(node)?.length ?? 0;
    const count = incoming.get(node) ?? 0;
    if (
      (['bpmn:StartEvent', 'bpmn:UserTask'].includes(node.type) && out > 1) ||
      (node.type.endsWith('Gateway') && out > 1 && count > 1)
    ) {
      return false;
    }
  }
  // 拓扑遍历避免递归栈溢出；重连时调用方先移除原边，再加入候选边。
  const queue: Connection['source'][] = nodes.filter(
    (node) => degrees.get(node) === 0,
  );
  for (const node of queue) {
    for (const next of outgoing.get(node) ?? []) {
      const degree = (degrees.get(next) ?? 0) - 1;
      degrees.set(next, degree);
      if (degree === 0) {
        queue.push(next);
      }
    }
  }
  return queue.length === nodes.length;
}

/** 为原生建模规则增加否决项，并在命令执行前保护绕过交互规则的自动追加和直接粘贴。 */
class BpmModelingRules {
  static $inject = ['bpmnRules', 'elementRegistry', 'eventBus', 'modeling'];

  constructor(
    bpmnRules: BpmnRules,
    registry: ConstructorParameters<typeof BpmnAutoPlace>[1],
    eventBus: ConstructorParameters<typeof BpmnAutoPlace>[0],
    modeling: Modeling,
  ) {
    // 当前 Modeler 的注册表仅包含 BPMN 元素；上游 ElementRegistry 的类型未携带 BPMN 字段。
    const currentElements = (): Element[] => registry.getAll() as Element[];
    /** 合并批量粘贴的候选图，不能只逐个检查而漏掉第二个开始事件或批内循环。 */
    const canCreate = (
      elements: Element[],
      target: Element | undefined,
      source?: Element,
    ): boolean => {
      if (target?.type !== 'bpmn:Process') {
        return false;
      }
      const nodes = currentElements().filter((element) =>
        bpmNodeTypes.has(element.type),
      );
      const flows: Pick<Connection, 'businessObject' | 'source' | 'target'>[] =
        currentElements().filter(
          (element) => element.type === 'bpmn:SequenceFlow',
        ) as Connection[];
      for (const element of elements) {
        if (element.type === 'label') {
          continue;
        }
        if (element.parent && element.parent !== target) {
          return false;
        }
        if (element.type === 'bpmn:SequenceFlow') {
          flows.push(element as Connection);
        } else if (supportedNode(element)) {
          nodes.push(element);
        } else {
          return false;
        }
      }
      if (nodes.filter((node) => node.type === 'bpmn:StartEvent').length > 1) {
        return false;
      }
      if (source) {
        const shape = elements[0];
        if (!shape || source.parent !== target) {
          return false;
        }
        flows.push({ source, target: shape, businessObject: {} });
      }
      return supportedGraph(nodes, flows);
    };
    /** 重连只替换被拖动的边，保留其余边参与循环和分流判断。 */
    const canConnect = (
      source: Element,
      target: Element,
      connection?: Connection,
      parent?: Element,
    ): boolean => {
      if (
        !source ||
        !target ||
        !supportedNode(source) ||
        !supportedNode(target) ||
        source.parent?.type !== 'bpmn:Process' ||
        source.parent !== (parent ?? target.parent) ||
        (connection && connection.type !== 'bpmn:SequenceFlow')
      ) {
        return false;
      }
      const nodes = currentElements().filter((element) =>
        bpmNodeTypes.has(element.type),
      );
      if (!nodes.includes(target)) {
        nodes.push(target);
      }
      const flows: Pick<Connection, 'businessObject' | 'source' | 'target'>[] =
        currentElements().filter(
          (element) =>
            element.type === 'bpmn:SequenceFlow' && element !== connection,
        ) as Connection[];
      flows.push({
        businessObject: connection?.businessObject,
        source,
        target,
      });
      return supportedGraph(nodes, flows);
    };
    /** 仅在两种网关间替换；已有条件或默认出口时禁止转成并行网关，避免静默丢失语义。 */
    const canReplace = (oldShape: Element, newData: Element): boolean => {
      return (
        ['bpmn:ExclusiveGateway', 'bpmn:ParallelGateway'].includes(
          oldShape.type,
        ) &&
        ['bpmn:ExclusiveGateway', 'bpmn:ParallelGateway'].includes(
          newData.type,
        ) &&
        !(
          newData.type === 'bpmn:ParallelGateway' &&
          (oldShape.businessObject.default ||
            oldShape.outgoing?.some(
              (flow) => flow.businessObject.conditionExpression,
            ))
        )
      );
    };

    bpmnRules.addRule('shape.create', 1500, ({ shape, target, source }) =>
      canCreate([shape], target, source) ? undefined : false,
    );
    bpmnRules.addRule('elements.create', 1500, ({ elements, target }) =>
      canCreate(elements, target) ? undefined : false,
    );
    bpmnRules.addRule(
      ['connection.create', 'connection.reconnect'],
      1500,
      ({ source, target, connection, hints }) =>
        canConnect(source, target, connection, hints?.targetParent)
          ? undefined
          : false,
    );
    bpmnRules.addRule('connection.start', 1500, ({ source }) =>
      source && supportedNode(source) && source.type !== 'bpmn:EndEvent'
        ? undefined
        : false,
    );
    bpmnRules.addRule('shape.replace', 1500, ({ element }) =>
      ['bpmn:ExclusiveGateway', 'bpmn:ParallelGateway'].includes(element.type)
        ? undefined
        : false,
    );
    // 禁止拖入连线、泳池或节点内部；用显式连线完成编辑，避免原生插入行为隐式重接图。
    bpmnRules.addRule('elements.move', 1500, ({ target }) =>
      target?.type === 'bpmn:Process' ? undefined : false,
    );
    bpmnRules.addRule('shape.attach', 1500, () => false);
    bpmnRules.addRule('element.copy', 1500, ({ element }) =>
      element.type === 'label' ||
      element.type === 'bpmn:SequenceFlow' ||
      supportedNode(element)
        ? undefined
        : false,
    );

    // 原生仅在删除默认边时清理引用；删除其他边使分流退化、或重连起点离开原网关时也需清理。
    // 放在原命令 preExecute 内，清理与删线/重连属于同一次撤销；不自动生成其他分支的条件。
    eventBus.on<{
      type: string;
      context: { connection: Connection; newSource?: Element };
    }>(
      [
        'commandStack.connection.delete.preExecute',
        'commandStack.connection.reconnect.preExecute',
      ],
      1000,
      (event) => {
        const { connection, newSource } = event.context;
        const source = connection.source as Element;
        if (
          event.type === 'commandStack.connection.reconnect.preExecute' &&
          (!newSource || newSource === source)
        ) {
          return;
        }
        if (
          source.type === 'bpmn:ExclusiveGateway' &&
          source.businessObject.default &&
          (source.businessObject.default === connection.businessObject ||
            source.outgoing.length <= 2)
        ) {
          modeling.updateProperties(source, { default: undefined });
        }
      },
    );

    // 原生自动追加和直接 paste API 不调用 rules.allowed；在任何子命令修改图前整批拒绝。
    eventBus.on<{ context: { elements: Element[]; parent: Element } }>(
      'commandStack.elements.create.preExecute',
      2000,
      ({ context }) => {
        if (!canCreate(context.elements, context.parent)) {
          throw new Error('Unsupported BPMN paste');
        }
      },
    );
    eventBus.on<{
      context: { shape: Element; target?: Element; source: Element };
    }>('commandStack.shape.append.preExecute', 2000, ({ context }) => {
      if (
        !canCreate(
          [context.shape],
          context.target ?? (context.source.parent as Element),
          context.source,
        )
      ) {
        throw new Error('Unsupported BPMN append');
      }
    });
    eventBus.on<{ context: { shape: Element; parent: Element } }>(
      'commandStack.shape.create.preExecute',
      2000,
      ({ context }) => {
        if (!canCreate([context.shape], context.parent)) {
          throw new Error('Unsupported BPMN shape');
        }
      },
    );
    eventBus.on<{
      context: {
        source?: Element;
        target?: Element;
        newSource?: Element;
        newTarget?: Element;
        connection: Connection;
      };
    }>(
      [
        'commandStack.connection.create.preExecute',
        'commandStack.connection.reconnect.preExecute',
      ],
      2000,
      ({ context }) => {
        if (
          !canConnect(
            context.source ??
              context.newSource ??
              (context.connection.source as Element),
            context.target ??
              context.newTarget ??
              (context.connection.target as Element),
            context.connection,
          )
        ) {
          throw new Error('Unsupported BPMN connection');
        }
      },
    );
    eventBus.on<{ context: { oldShape: Element; newData: Element } }>(
      'commandStack.shape.replace.preExecute',
      2000,
      ({ context }) => {
        if (!canReplace(context.oldShape, context.newData)) {
          throw new Error('Unsupported BPMN replacement');
        }
      },
    );
  }
}

/** 在 Modeler 内初始化约束，复用现有规则和命令栈，不另建状态管理。 */
export const bpmRulesModule = {
  __init__: ['bpmModelingRules'],
  bpmModelingRules: ['type', BpmModelingRules],
};
