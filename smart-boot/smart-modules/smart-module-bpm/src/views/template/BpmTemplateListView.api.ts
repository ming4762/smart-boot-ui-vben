import type {
  BpmId,
  BpmPage,
  BpmTemplate,
  BpmTemplateQuery,
  BpmTemplateSave,
  BpmTemplateSummary,
} from '../../types/bpm';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/**
 * 查询两类模板摘要分页，不读取设计大字段。
 * @param body 名称、分类、类型及分页筛选
 * @returns 当前页模板摘要与总数
 * @throws HTTP、权限或业务错误由统一请求客户端抛出
 */
export function pageBpmTemplatesApi(
  body: BpmTemplateQuery,
): Promise<BpmPage<BpmTemplateSummary>> {
  return requestClient.post('/smart/bpm/template/page', body, {
    service: ApiServiceEnum.SMART_BPM,
  });
}

/**
 * 读取模板详情，用于编辑或预览。
 * @param id 模板ID
 * @returns 当前租户模板，不存在时为空
 * @throws HTTP、权限或业务错误由统一请求客户端抛出
 */
export function getBpmTemplateApi(id: BpmId): Promise<BpmTemplate | null> {
  return requestClient.post('/smart/bpm/template/get', id, {
    service: ApiServiceEnum.SMART_BPM,
  });
}

/**
 * 保存表单 JSON 或 BPMN 模板，不调用流程模型保存或发布接口。
 * @param body 新增时省略ID，修改时携带ID和原模板类型
 * @returns 已保存的完整模板
 * @throws HTTP、权限或业务错误由统一请求客户端抛出
 */
export function saveBpmTemplateApi(
  body: BpmTemplateSave,
): Promise<BpmTemplate> {
  return requestClient.post('/smart/bpm/template/save', body, {
    service: ApiServiceEnum.SMART_BPM,
  });
}

/**
 * 删除模板，不影响已复制的内容。
 * @param id 模板ID
 * @returns 后端返回的删除结果
 * @throws HTTP、权限或业务错误由统一请求客户端抛出
 */
export function deleteBpmTemplateApi(id: BpmId): Promise<boolean> {
  return requestClient.post('/smart/bpm/template/delete', id, {
    service: ApiServiceEnum.SMART_BPM,
  });
}
