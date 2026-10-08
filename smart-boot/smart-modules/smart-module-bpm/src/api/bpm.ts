import type {
  BpmApprovalDetail,
  BpmCategory,
  BpmCategorySave,
  BpmDecision,
  BpmId,
  BpmInstance,
  BpmModel,
  BpmModelDraftSave,
  BpmModelSummary,
  BpmModelVersion,
  BpmPage,
  BpmPageQuery,
  BpmProgress,
  BpmTask,
  BpmTerminate,
  BpmTerminateResult,
  BpmValidationResult,
} from '../types/bpm';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

import { assertBpmId } from '../ids';

/**
 * 发送用户管理请求，复用统一认证、错误提示及服务路由。
 * @param path 管理接口相对路径
 * @param body 与后端 DTO 一致的入参
 * @returns 解包后的业务结果
 * @throws HTTP、权限或业务错误由统一 requestClient 抛出；不吞掉失败
 */
function postBpm<T>(path: string, body: unknown = {}) {
  checkIds(body);
  return requestClient.post<T>(
    `/smart/bpm/${path}`,
    typeof body === 'string' ? JSON.stringify(body) : body,
    { service: ApiServiceEnum.SMART_BPM },
  );
}

/** 请求发送前检查所有定位 ID；流程变量为业务数据，由业务契约处理。 */
function checkIds(body: unknown): void {
  if (typeof body === 'string') {
    assertBpmId(body);
    return;
  }
  if (body && typeof body === 'object') {
    for (const [key, value] of Object.entries(body)) {
      if (value === undefined || value === null || key === 'variables')
        continue;
      if (key === 'id' || key.endsWith('Id')) assertBpmId(value);
    }
  }
}

/** 查询当前租户分类。@returns 分类列表；请求错误向调用方抛出。 */
export const listBpmCategoriesApi = () =>
  postBpm<BpmCategory[]>('category/list');
/** 保存分类。@param body 创建或更新参数 @returns 保存后分类；权限错误抛出。 */
export const saveBpmCategoryApi = (body: BpmCategorySave) =>
  postBpm<BpmCategory>('category/save', body);
/** 获取分类。@param id 分类 ID @returns 分类或 null；请求错误抛出。 */
export const getBpmCategoryApi = (id: BpmId) =>
  postBpm<BpmCategory | null>('category/get', id);
/** 删除未引用分类。@param id 分类 ID @returns 成功标志；引用或权限错误抛出。 */
export const deleteBpmCategoryApi = (id: BpmId) =>
  postBpm<boolean>('category/delete', id);
/** 模型摘要分页。@param query 分页筛选 @returns 当前页和总数；非法筛选抛出。 */
export const pageBpmModelsApi = (query: BpmPageQuery = {}) =>
  postBpm<BpmPage<BpmModelSummary>>('model/page', query);
/** 获取完整草稿。@param id 模型 ID @returns 模型或 null；请求错误抛出。 */
export const getBpmModelApi = (id: BpmId) =>
  postBpm<BpmModel | null>('model/get', id);
/** 保存完整草稿。@param body 模型参数 @returns 保存后模型；创建/更新权限分别校验。 */
export const saveBpmModelDraftApi = (body: BpmModelDraftSave) =>
  postBpm<BpmModel>('model/saveDraft', body);
/** 校验 XML。@param body 模型标识及 XML @returns 节点错误列表；请求错误抛出。 */
export const validateBpmModelApi = (body: {
  modelKey: string;
  bpmnXml: string;
}) => postBpm<BpmValidationResult>('model/validate', body);
/** 发布草稿。@param id 模型 ID @returns 新版本；校验或权限错误抛出。 */
export const publishBpmModelApi = (id: BpmId) =>
  postBpm<BpmModelVersion>('model/publish', id);
/** 查询版本。@param id 模型 ID @returns 不可变版本列表；请求错误抛出。 */
export const listBpmModelVersionsApi = (id: BpmId) =>
  postBpm<BpmModelVersion[]>('model/listVersions', id);
/** 挂起定义。@param id 模型 ID @returns 挂起后模型；状态或权限错误抛出。 */
export const suspendBpmDefinitionApi = (id: BpmId) =>
  postBpm<BpmModel>('definition/suspend', id);
/** 激活定义。@param id 模型 ID @returns 激活后模型；状态或权限错误抛出。 */
export const activateBpmDefinitionApi = (id: BpmId) =>
  postBpm<BpmModel>('definition/activate', id);
/** 管理实例分页。@param query 分页筛选 @returns 当前页和总数；需要 manage 与 list。 */
export const pageBpmInstancesApi = (query: BpmPageQuery = {}) =>
  postBpm<BpmPage<BpmInstance>>('instance/page', query);
/** 查询关联实例状态。@param processInstanceId 平台实例 ID @returns 实例摘要；无关用户请求抛出。 */
export const getBpmInstanceStatusApi = (processInstanceId: BpmId) =>
  postBpm<BpmInstance>('instance/status', { processInstanceId });
/** 查询关联实例进度。@param processInstanceId 平台实例 ID @returns 节点进度；无关用户请求抛出。 */
export const getBpmInstanceProgressApi = (processInstanceId: BpmId) =>
  postBpm<BpmProgress>('instance/progress', { processInstanceId });
/** 管理员取消实例。@param body 实例与原因 @returns 终止结果；权限错误抛出。 */
export const cancelBpmInstanceApi = (body: BpmTerminate) =>
  postBpm<BpmTerminateResult>('instance/cancel', body);
/** 发起人撤回未处理申请。@param body 实例与原因 @returns 终止结果；资格或状态错误抛出。 */
export const withdrawBpmInstanceApi = (body: BpmTerminate) =>
  postBpm<BpmTerminateResult>('instance/withdraw', body);
/** 我的待办分页。@param query 分页筛选 @returns 当前页和总数；请求错误抛出。 */
export const pageBpmTodoApi = (query: BpmPageQuery = {}) =>
  postBpm<BpmPage<BpmTask>>('workbench/todoPage', query);
/** 我的已办分页。@param query 分页筛选 @returns 当前页和总数；请求错误抛出。 */
export const pageBpmDoneApi = (query: BpmPageQuery = {}) =>
  postBpm<BpmPage<BpmTask>>('workbench/donePage', query);
/** 我的发起分页。@param query 分页筛选 @returns 当前页和总数；请求错误抛出。 */
export const pageBpmInitiatedApi = (query: BpmPageQuery = {}) =>
  postBpm<BpmPage<BpmInstance>>('workbench/initiatedPage', query);
/** 查询只读详情。@param processInstanceId 平台实例 ID @returns 轨迹、意见和证据；越权抛出。 */
export const getBpmApprovalDetailApi = (processInstanceId: BpmId) =>
  postBpm<BpmApprovalDetail>('workbench/detail', { processInstanceId });
/** 同意任务。@param body 任务、意见、变量 @returns 更新后详情；资格、节点和功能权限错误抛出。 */
export const approveBpmTaskApi = (body: BpmDecision) =>
  postBpm<BpmApprovalDetail>('workbench/approve', body);
/** 拒绝流程。@param body 任务和必填意见 @returns 更新后详情；资格、节点和功能权限错误抛出。 */
export const rejectBpmTaskApi = (body: BpmDecision & { opinion: string }) =>
  postBpm<BpmApprovalDetail>('workbench/reject', body);
