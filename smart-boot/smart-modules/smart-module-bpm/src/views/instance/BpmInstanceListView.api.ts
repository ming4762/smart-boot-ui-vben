import type {
  BpmId,
  BpmInstance,
  BpmPage,
  BpmPageQuery,
  BpmProgress,
  BpmTerminate,
  BpmTerminateResult,
} from '../../types/bpm';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/**
 * 管理实例分页。
 * @param query 分页筛选
 * @returns 当前页和总数；需要 manage 与 list。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const pageBpmInstancesApi = (query: BpmPageQuery = {}) =>
  requestClient.post<BpmPage<BpmInstance>>('/smart/bpm/instance/page', query, {
    service: ApiServiceEnum.SMART_BPM,
  });

/**
 * 查询关联实例状态。
 * @param processInstanceId 平台实例 ID
 * @returns 实例摘要；无关用户请求抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const getBpmInstanceStatusApi = (processInstanceId: BpmId) =>
  requestClient.post<BpmInstance>(
    '/smart/bpm/instance/status',
    { processInstanceId },
    {
      service: ApiServiceEnum.SMART_BPM,
    },
  );

/**
 * 查询关联实例进度。
 * @param processInstanceId 平台实例 ID
 * @returns 节点进度；无关用户请求抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const getBpmInstanceProgressApi = (processInstanceId: BpmId) =>
  requestClient.post<BpmProgress>(
    '/smart/bpm/instance/progress',
    { processInstanceId },
    {
      service: ApiServiceEnum.SMART_BPM,
    },
  );

/**
 * 管理员取消实例。
 * @param body 实例与原因
 * @returns 终止结果；权限错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const cancelBpmInstanceApi = (body: BpmTerminate) =>
  requestClient.post<BpmTerminateResult>('/smart/bpm/instance/cancel', body, {
    service: ApiServiceEnum.SMART_BPM,
  });

/**
 * 发起人撤回未处理申请。
 * @param body 实例与原因
 * @returns 终止结果；资格或状态错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const withdrawBpmInstanceApi = (body: BpmTerminate) =>
  requestClient.post<BpmTerminateResult>('/smart/bpm/instance/withdraw', body, {
    service: ApiServiceEnum.SMART_BPM,
  });
