import type { BpmAssigneeRule } from '../components/bpmn/extensions/assignee-rule-codec';
import type { BpmTaskAction } from '../components/bpmn/extensions/task-action-codec';

/** BPMN 元素 ID 是 XML 标识符，不使用业务 Long ID 校验。 */
export type BpmnElementId = string;

/** 输入文档；key 必须等于 process.id，xml 是流程与图形信息的唯一来源。 */
export interface BpmDesignerDocument {
  key: string;
  xml: string;
}

/** 选中元素的只读数据快照，不向页面暴露可变的 businessObject。 */
export interface BpmDesignerSelection {
  id: BpmnElementId;
  type: string;
  name?: string;
}

/** 最小画布接口；后续步骤按实际使用点增加能力。 */
export interface BpmDesignerHandle {
  /**
   * 导入新文档；覆盖未保存内容前，由页面确认。
   * @param document 文档上下文和完整 XML
   * @returns 是否成功替换画布；被较新导入取代或卸载时返回 false
   * @throws XML/Key 非法、不匹配、包含未支持的内容或导入失败；保留原图并触发 error 事件
   */
  importXml(document: BpmDesignerDocument): Promise<boolean>;
  /**
   * 导出当前画布，不标记为已保存。
   * @returns 当前完整 XML
   * @throws 未就绪、忙碌、已卸载或导出失败；触发 error 事件
   */
  exportXml(): Promise<string>;
}

/** 后端仅允许变量自身或与标量比较；数值始终保留字符串，避免大整数舍入。 */
export interface BpmFlowCondition {
  variable: string;
  operator: '!=' | '' | '<' | '<=' | '==' | '>' | '>=';
  valueType: 'boolean' | 'number' | 'string';
  value: string;
}

/** 属性面板使用的只读快照；空选区显示流程，多选不提供编辑。 */
export interface BpmBasicProperties extends BpmDesignerSelection {
  name: string;
  canCondition: boolean;
  canDefault: boolean;
  isDefault: boolean;
  condition?: BpmFlowCondition;
  assignees?: BpmTaskAssignees;
  actions?: BpmTaskActions;
  /** 未配置时为只读；不提供字段级授权。 */
  formEditable?: boolean;
}

/** 用户任务分配快照；原生属性仅展示，读取不会将旧模型重写为自定义规则。 */
export interface BpmTaskAssignees {
  rules: BpmAssigneeRule[];
  native?: { assignee: string; candidateUsers: string };
}

/** 用户任务动作快照；implicit 区分旧模型缺省与明确配置，读取不产生写操作。 */
export interface BpmTaskActions {
  values: BpmTaskAction[];
  implicit: boolean;
}

/** 具体面板操作，各自对应原生建模命令，不暴露可变模型对象。 */
export type BpmPropertyChange =
  | { kind: 'actions'; actions: BpmTaskAction[] }
  | { kind: 'assignees'; rules: BpmAssigneeRule[]; replaceNative: boolean }
  | { kind: 'basic'; id: string; name: string }
  | { kind: 'condition'; condition?: BpmFlowCondition }
  | { kind: 'default' }
  | { kind: 'formEditable'; value: boolean };
