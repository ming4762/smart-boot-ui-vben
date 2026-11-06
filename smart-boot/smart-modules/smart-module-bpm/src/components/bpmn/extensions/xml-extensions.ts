import { decodeAssigneeRules } from './assignee-rule-codec';
import assignee from './moddle/assignee.json';
import flowable from './moddle/flowable.json';
import task from './moddle/task.json';
import { decodeTaskActions } from './task-action-codec';
import { assertBpmnStructure } from './xml-structure';

/** 只注册后端当前支持的扩展；两个业务命名空间需要各自的 moddle package。 */
export const bpmModdleExtensions = { flowable, rule: assignee, task };

// 与 BpmBpmnSupport 的 URI 对齐；按 URI 判定，不依赖用户文件使用的前缀。
const bpmn = 'http://www.omg.org/spec/BPMN/20100524/MODEL';
const xmlns = 'http://www.w3.org/2000/xmlns/';
const xsi = 'http://www.w3.org/2001/XMLSchema-instance';
const standardNamespaces = new Set([
  bpmn,
  'http://www.omg.org/spec/BPMN/20100524/DI',
  'http://www.omg.org/spec/DD/20100524/DC',
  'http://www.omg.org/spec/DD/20100524/DI',
]);

/** xsi:type 只能标记后端支持的条件/坐标类型，不能将白名单节点伪装成其他执行类型。 */
function supportedFormalType(element: Element, value: string): boolean {
  const parts = value.split(':');
  if (parts.length > 2) {
    return false;
  }
  const namespace = element.lookupNamespaceURI(
    parts.length === 1 ? null : (parts[0] ?? null),
  );
  const type = parts[parts.length - 1];
  return (
    (element.namespaceURI === bpmn &&
      element.localName === 'conditionExpression' &&
      namespace === bpmn &&
      type === 'tFormalExpression') ||
    (element.namespaceURI === 'http://www.omg.org/spec/DD/20100524/DI' &&
      element.localName === 'waypoint' &&
      namespace === 'http://www.omg.org/spec/DD/20100524/DC' &&
      type === 'Point')
  );
}

/**
 * 在 moddle 解析前、导出后检查扩展，防止未知扩展被规范化或静默丢弃。
 * 同一 DOM 继续检查节点与连线；不替代后端完整发布校验。
 * @param xml 原始或待导出的 XML；调用方负责字符数限制
 * @returns 无返回值
 * @throws Error：XML 无效、未知扩展、版本、扩展或流程结构不受支持
 */
export function assertBpmnExtensions(xml: string): void {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (document.doctype || document.querySelector('parsererror')) {
    throw new Error('Invalid BPMN XML');
  }
  for (const element of document.querySelectorAll('*')) {
    const isTask =
      element.namespaceURI === bpmn && element.localName === 'userTask';
    const isRule =
      element.namespaceURI === assignee.uri &&
      element.localName === 'assigneeRules';
    const isAction =
      element.namespaceURI === task.uri && element.localName === 'actions';
    if (
      (!standardNamespaces.has(element.namespaceURI ?? '') ||
        (element.parentElement?.namespaceURI === bpmn &&
          element.parentElement.localName === 'extensionElements')) &&
      !isRule &&
      !isAction
    ) {
      throw new Error('Unsupported extension element');
    }
    for (const attribute of element.attributes) {
      if (attribute.namespaceURI === xmlns) {
        continue;
      }
      if (isRule || isAction) {
        if (attribute.namespaceURI || attribute.name !== 'version') {
          throw new Error('Unsupported task extension attribute');
        }
      } else if (attribute.namespaceURI) {
        const assignment =
          isTask &&
          attribute.namespaceURI === flowable.uri &&
          ['assignee', 'candidateUsers'].includes(attribute.localName);
        const formEditable =
          isTask &&
          attribute.namespaceURI === task.uri &&
          attribute.localName === 'formEditable' &&
          ['false', 'true'].includes(attribute.value);
        if (
          !assignment &&
          !formEditable &&
          !(
            attribute.namespaceURI === xsi &&
            attribute.localName === 'type' &&
            supportedFormalType(element, attribute.value)
          )
        ) {
          throw new Error('Unsupported namespaced attribute');
        }
      }
    }
    if (isRule || isAction) {
      const parent = element.parentElement;
      if (
        parent?.namespaceURI !== bpmn ||
        parent.localName !== 'extensionElements' ||
        parent.parentElement?.namespaceURI !== bpmn ||
        parent.parentElement.localName !== 'userTask' ||
        element.children.length > 0 ||
        element.getAttribute('version') !== '1'
      ) {
        throw new Error('Invalid task extension position or version');
      }
      if (isRule) {
        decodeAssigneeRules(element.textContent ?? '');
      } else {
        decodeTaskActions(element.textContent ?? '');
      }
    }
    if (isTask) {
      const rules = element.getElementsByTagNameNS(
        assignee.uri,
        'assigneeRules',
      );
      const actions = element.getElementsByTagNameNS(task.uri, 'actions');
      if (
        rules.length > 1 ||
        actions.length > 1 ||
        (rules.length > 0 &&
          (element.getAttributeNS(flowable.uri, 'assignee') ||
            element.getAttributeNS(flowable.uri, 'candidateUsers')))
      ) {
        throw new Error('Duplicate or mixed task assignment extensions');
      }
    }
  }
  assertBpmnStructure(document);
}
