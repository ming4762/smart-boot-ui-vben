import type { BpmCategory, BpmCategorySave, BpmId } from '../../types/bpm';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/**
 * 查询当前租户完整分类列表。
 * @returns 分类列表
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export function listBpmCategoriesApi(): Promise<BpmCategory[]> {
  return requestClient.post<BpmCategory[]>(
    '/smart/bpm/category/list',
    {},
    {
      service: ApiServiceEnum.SMART_BPM,
    },
  );
}

/**
 * 创建或更新流程分类。
 * @param body 分类保存参数，省略 id 时新增；不自行指定租户
 * @returns 保存后的分类
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export function saveBpmCategoryApi(
  body: BpmCategorySave,
): Promise<BpmCategory> {
  return requestClient.post<BpmCategory>('/smart/bpm/category/save', body, {
    service: ApiServiceEnum.SMART_BPM,
  });
}

/**
 * 根据 ID 获取当前租户分类。
 * @param id 分类 ID
 * @returns 分类或 null
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export function getBpmCategoryApi(id: BpmId): Promise<BpmCategory | null> {
  return requestClient.post<BpmCategory | null>('/smart/bpm/category/get', id, {
    service: ApiServiceEnum.SMART_BPM,
  });
}

/**
 * 删除未被子分类或流程模型引用的分类。
 * @param id 分类 ID
 * @returns 后端明确返回的删除结果
 * @throws HTTP、权限或引用约束等业务错误由统一客户端抛出
 */
export function deleteBpmCategoryApi(id: BpmId): Promise<boolean> {
  return requestClient.post<boolean>('/smart/bpm/category/delete', id, {
    service: ApiServiceEnum.SMART_BPM,
  });
}
