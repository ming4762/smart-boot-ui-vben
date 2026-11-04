import type {
  BpmId,
  BpmModel,
  BpmModelSummary,
  BpmModelVersion,
  BpmPage,
  BpmPageQuery,
} from '../../types/bpm';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/**
 * 模型摘要分页。
 * @param query 分页筛选
 * @returns 当前页和总数。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const pageBpmModelsApi = (query: BpmPageQuery = {}) =>
  requestClient.post<BpmPage<BpmModelSummary>>('/smart/bpm/model/page', query, {
    service: ApiServiceEnum.SMART_BPM,
  });

/**
 * 发布草稿。
 * @param id 模型 ID
 * @returns 新版本；校验或权限错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const publishBpmModelApi = (id: BpmId) =>
  requestClient.post<BpmModelVersion>('/smart/bpm/model/publish', id, {
    service: ApiServiceEnum.SMART_BPM,
  });

/**
 * 查询版本。
 * @param id 模型 ID
 * @returns 不可变版本列表；请求错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const listBpmModelVersionsApi = (id: BpmId) =>
  requestClient.post<BpmModelVersion[]>('/smart/bpm/model/listVersions', id, {
    service: ApiServiceEnum.SMART_BPM,
  });

/**
 * 挂起定义。
 * @param id 模型 ID
 * @returns 挂起后模型；状态或权限错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const suspendBpmDefinitionApi = (id: BpmId) =>
  requestClient.post<BpmModel>('/smart/bpm/definition/suspend', id, {
    service: ApiServiceEnum.SMART_BPM,
  });

/**
 * 激活定义。
 * @param id 模型 ID
 * @returns 激活后模型；状态或权限错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const activateBpmDefinitionApi = (id: BpmId) =>
  requestClient.post<BpmModel>('/smart/bpm/definition/activate', id, {
    service: ApiServiceEnum.SMART_BPM,
  });
