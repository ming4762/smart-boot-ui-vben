/** BPM 摘要页面的入口类型，由后台菜单的 meta.props.area 指定。 */
export type BpmEntryArea = 'category' | 'instance' | 'model' | 'workbench';
/** 接口使用短雪花数字 ID；路由参数和选择器可使用字符串。 */
export type BpmId = number | string;
/** 平台实例生命周期，与后端 BpmProcessStatusEnum 一致。 */
export type BpmProcessStatus =
  | 'APPROVED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'RUNNING'
  | 'WITHDRAWN';
/** 模型生命周期；版本号保持 number。 */
export type BpmModelStatus = 'DRAFT' | 'PUBLISHED' | 'RETIRED' | 'SUSPENDED';
/** 任务快照生命周期。 */
export type BpmTaskStatus = 'ACTIVE' | 'CANCELLED' | 'COMPLETED';
/** 数据库分页筛选，后端固定排序，页码从1开始。 */
export interface BpmPageQuery {
  page?: number;
  size?: number;
  keyword?: string;
  status?: BpmModelStatus | BpmProcessStatus | BpmTaskStatus;
  categoryId?: BpmId;
}
/** 分页统计字段为数字，records 保留接口返回的 ID 类型。 */
export interface BpmPage<T> {
  records: T[];
  total: number;
  page: number;
  size: number;
}
/** 分类用途，与后端独立分类树对应。 */
export type BpmCategoryType = 'PROCESS_DEFINITION' | 'TEMPLATE';
/** 分类查询结果。 */
export interface BpmCategory {
  id: BpmId;
  tenantId: BpmId;
  parentId: BpmId;
  categoryType?: BpmCategoryType;
  categoryCode: string;
  categoryName: string;
  seq: number;
  remark?: null | string;
}
/** 分类保存参数；没有 id 时创建，有 id 时更新。 */
export interface BpmCategorySave {
  id?: BpmId;
  parentId?: BpmId;
  categoryType?: BpmCategoryType;
  categoryCode: string;
  categoryName: string;
  seq?: number;
  remark?: string;
}
/** 模型摘要；分页接口不加载 XML。 */
export interface BpmModelSummary {
  id: BpmId;
  tenantId: BpmId;
  categoryId: BpmId;
  modelKey: string;
  modelName: string;
  status: BpmModelStatus;
  latestVersion: number;
}
/** 模型草稿详情。 */
export interface BpmModel extends BpmModelSummary {
  bpmnXml: string;
  formDefinition?: null | string;
  designerData?: null | string;
  remark?: null | string;
}
/** 保存模型草稿的完整参数。 */
export interface BpmModelDraftSave {
  formDefinition?: string;
  id?: BpmId;
  categoryId: BpmId;
  modelKey: string;
  modelName: string;
  bpmnXml: string;
  designerData?: string;
  remark?: string;
}
/** 已发布不可变版本，Flowable 标识符也是不透明字符串。 */
export interface BpmModelVersion {
  id: BpmId;
  modelId: BpmId;
  tenantId: BpmId;
  processDefinitionKey: string;
  version: number;
  bpmnXml: string;
  flowableDeploymentId: string;
  flowableProcessDefinitionId: string;
  publishedUserId: BpmId;
  publishedTime: string;
}
/** 发布校验结果；errors 为纯文本，不包含可靠的结构化节点 ID。 */
export interface BpmValidationResult {
  valid: boolean;
  errors: string[];
}
/** 审批实例摘要；时间使用后端时间字符串。 */
export interface BpmInstance {
  tenantId: BpmId;
  processInstanceId: BpmId;
  processDefinitionKey: string;
  businessKey: string;
  status: BpmProcessStatus;
  startTime: string;
  endTime?: null | string;
  resultReason?: null | string;
}
/** 工作台当前或历史任务。 */
export interface BpmTask {
  taskId: BpmId;
  processInstanceId: BpmId;
  processDefinitionKey: string;
  businessKey: string;
  taskDefinitionKey: string;
  taskName: string;
  status: BpmTaskStatus;
  assigneeId?: BpmId | null;
  createTime: string;
  endTime?: null | string;
  outcome?: null | string;
  opinion?: null | string;
}
/** 审批操作日志；外部引擎完成不会生成虚构的 APPROVE 日志。 */
export interface BpmOperation {
  taskId?: BpmId | null;
  operationType: 'APPROVE' | 'CANCEL' | 'REJECT' | 'START' | 'WITHDRAW';
  operatorId: BpmId;
  operationTime: string;
  opinion?: null | string;
}
/** 七种审批人规则类型。 */
export type BpmAssigneeRuleType =
  | 'DEPARTMENT_LEADER'
  | 'INITIATOR'
  | 'INITIATOR_DEPARTMENT_LEADER'
  | 'PROCESS_VARIABLE'
  | 'ROLE'
  | 'USER'
  | 'USER_GROUP';
/** 创建任务时的不可变解析证据；旧证据 evidence 可以为空。 */
export interface BpmAssigneeEvidence {
  taskId: BpmId;
  assigneeId: BpmId;
  ruleType: BpmAssigneeRuleType;
  evidence?: null | {
    ruleType: BpmAssigneeRuleType;
    targetIds: BpmId[];
    variableName?: null | string;
    description?: null | string;
    resolvedDepartment?: null | {
      departmentId: BpmId;
      departmentName: string;
      leaderUserId?: BpmId | null;
    };
    resolvedUser: { userId: BpmId; username: string; fullName: string };
    resolvedAt: string;
  };
}
/** 实例绑定的不可变版本，不得用最新草稿或最新发布版本代替。 */
export interface BpmInstanceDefinition {
  modelVersionId: BpmId;
  processDefinitionKey: string;
  version: number;
  flowableProcessDefinitionId: string;
  bpmnXml: string;
}
/** 仅描述当前用户读取时允许的动作；管理权限不隐含任务资格。 */
export interface BpmRuntimeTaskActions {
  taskId: BpmId;
  allowedActions: ('APPROVE' | 'REJECT')[];
}
/** 审批详情；能力是读取快照，节点可操作性最终由后端再次检查。 */
export interface BpmApprovalDetail {
  process: BpmInstance;
  tasks: BpmTask[];
  operations: BpmOperation[];
  assigneeSnapshots: BpmAssigneeEvidence[];
  definition: BpmInstanceDefinition;
  taskActions: BpmRuntimeTaskActions[];
  canCancel: boolean;
  canWithdraw: boolean;
}
/** 引擎实际到达的节点进度。 */
export interface BpmProgress {
  tenantId: BpmId;
  processInstanceId: BpmId;
  processDefinitionKey: string;
  businessKey: string;
  status: BpmProcessStatus;
  nodes: {
    nodeKey: string;
    nodeName?: null | string;
    status: 'NOT_STARTED' | BpmTaskStatus;
    assigneeIds: BpmId[];
    startTime: string;
    endTime?: null | string;
  }[];
}
/** 审批操作入参；变量中的业务 ID 由业务调用方保持字符串。 */
export interface BpmDecision {
  taskId: BpmId;
  opinion?: string;
  variables?: Record<string, unknown>;
}
/** 取消/撤回入参，终止原因必填。 */
export interface BpmTerminate {
  processInstanceId: BpmId;
  reason: string;
}
/** 取消/撤回结果；stateChanged 表示本次是否发生状态变化。 */
export interface BpmTerminateResult {
  tenantId: BpmId;
  processInstanceId: BpmId;
  processDefinitionKey: string;
  businessKey: string;
  status: BpmProcessStatus;
  stateChanged: boolean;
  endTime: string;
}

/** 模板类型只决定设计器，不包含发布状态。 */
export type BpmTemplateType = 'FORM' | 'PROCESS';
/** 模板摘要，列表不加载设计大字段。 */
export interface BpmTemplateSummary {
  id: BpmId;
  categoryId: BpmId;
  templateName: string;
  templateType: BpmTemplateType;
  remark?: null | string;
}
/** 模板详情，设计内容使用编辑器原格式，复制后独立维护。 */
export interface BpmTemplate extends BpmTemplateSummary {
  formDefinition?: null | string;
  bpmnXml?: null | string;
  designerData?: null | string;
}
/** 两类模板共用的保存参数。 */
export interface BpmTemplateSave {
  id?: BpmId;
  categoryId: BpmId;
  templateName: string;
  templateType: BpmTemplateType;
  formDefinition?: string;
  bpmnXml?: string;
  designerData?: string;
  remark?: string;
}
/** 模板分页筛选，与后端 TF-02 查询参数一致。 */
export interface BpmTemplateQuery {
  page?: number;
  size?: number;
  keyword?: string;
  categoryId?: BpmId;
  templateType?: BpmTemplateType;
}
