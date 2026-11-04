import type {
  BpmApprovalDetail,
  BpmDecision,
  BpmId,
  BpmInstance,
  BpmPage,
  BpmPageQuery,
  BpmTask,
} from '../../types/bpm';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/**
 * 我的待办分页。
 * @param query 分页筛选
 * @returns 当前页和总数；请求错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const pageBpmTodoApi = (query: BpmPageQuery = {}) =>
  requestClient.post<BpmPage<BpmTask>>('/smart/bpm/workbench/todoPage', query, {
    service: ApiServiceEnum.SMART_BPM,
  });

/**
 * 我的已办分页。
 * @param query 分页筛选
 * @returns 当前页和总数；请求错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const pageBpmDoneApi = (query: BpmPageQuery = {}) =>
  requestClient.post<BpmPage<BpmTask>>('/smart/bpm/workbench/donePage', query, {
    service: ApiServiceEnum.SMART_BPM,
  });

/**
 * 我的发起分页。
 * @param query 分页筛选
 * @returns 当前页和总数；请求错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const pageBpmInitiatedApi = (query: BpmPageQuery = {}) =>
  requestClient.post<BpmPage<BpmInstance>>(
    '/smart/bpm/workbench/initiatedPage',
    query,
    {
      service: ApiServiceEnum.SMART_BPM,
    },
  );

/**
 * 查询实例绑定图及当前用户能力。
 * @param processInstanceId 平台实例 ID
 * @returns 版本、轨迹、证据与动作快照。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const getBpmApprovalDetailApi = (processInstanceId: BpmId) =>
  requestClient.post<BpmApprovalDetail>(
    '/smart/bpm/workbench/detail',
    { processInstanceId },
    {
      service: ApiServiceEnum.SMART_BPM,
    },
  );

/**
 * 同意任务。
 * @param body 任务、意见、变量
 * @returns 更新后详情；资格、节点和功能权限错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const approveBpmTaskApi = (body: BpmDecision) =>
  requestClient.post<BpmApprovalDetail>('/smart/bpm/workbench/approve', body, {
    service: ApiServiceEnum.SMART_BPM,
  });

/**
 * 拒绝流程。
 * @param body 任务和必填意见
 * @returns 更新后详情；资格、节点和功能权限错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const rejectBpmTaskApi = (body: BpmDecision & { opinion: string }) =>
  requestClient.post<BpmApprovalDetail>('/smart/bpm/workbench/reject', body, {
    service: ApiServiceEnum.SMART_BPM,
  });
