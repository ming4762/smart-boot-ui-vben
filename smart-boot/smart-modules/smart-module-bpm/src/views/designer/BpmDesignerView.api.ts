import type {
  BpmAssigneeRuleType,
  BpmId,
  BpmModel,
  BpmModelDraftSave,
  BpmValidationResult,
} from '../../types/bpm';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/**
 * 获取完整草稿。
 * @param id 模型 ID
 * @returns 模型或 null；请求错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const getBpmModelApi = (id: BpmId) =>
  requestClient.post<BpmModel | null>('/smart/bpm/model/get', id, {
    service: ApiServiceEnum.SMART_BPM,
  });

/**
 * 保存完整草稿。
 * @param body 模型参数
 * @returns 保存后模型；创建/更新权限分别校验。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const saveBpmModelDraftApi = (body: BpmModelDraftSave) =>
  requestClient.post<BpmModel>('/smart/bpm/model/saveDraft', body, {
    service: ApiServiceEnum.SMART_BPM,
  });

/**
 * 校验 XML。
 * @param body 模型标识及 XML
 * @returns 文本错误列表；请求错误抛出。
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export const validateBpmModelApi = (body: {
  modelKey: string;
  bpmnXml: string;
}) =>
  requestClient.post<BpmValidationResult>('/smart/bpm/model/validate', body, {
    service: ApiServiceEnum.SMART_BPM,
  });

/** 有目标的四种规则共用实际系统列表接口，不依赖系统页面或改变租户参数。 */
export type BpmDirectoryType = Extract<
  BpmAssigneeRuleType,
  'DEPARTMENT_LEADER' | 'ROLE' | 'USER' | 'USER_GROUP'
>;
/** 选择器只持有无损 ID 和展示名称，名称缺失时仍显示 ID。 */
export interface BpmDirectoryOption {
  id: string;
  label: string;
}

// 字段来自现有系统实体；查询权限、租户及数据范围由系统服务检查。
const directories = {
  USER: { path: 'sys/user/list', id: 'userId', name: 'fullName' },
  ROLE: { path: 'sys/role/list', id: 'roleId', name: 'roleName' },
  USER_GROUP: { path: 'sys/userGroup/list', id: 'groupId', name: 'groupName' },
  DEPARTMENT_LEADER: { path: 'sys/dept/list', id: 'deptId', name: 'deptName' },
} as const;

/**
 * 查询启用目录或回显指定 ID；ID 查询不加启用过滤，以保留停用对象。
 * @param type 目录种类
 * @param query 名称搜索、从 1 开始的页码，或需要回显的 ID
 * @returns 本页选项及是否存在下一页
 * @throws HTTP、权限、业务或 JSON 解析错误向调用方抛出
 */
export async function listBpmAssigneeTargets(
  type: BpmDirectoryType,
  query: { keyword?: string; page?: number; ids?: string[] } = {},
): Promise<{ options: BpmDirectoryOption[]; hasNext: boolean }> {
  const directory = directories[type];
  const parameter: Record<string, unknown> = {};
  if (query.ids) {
    if (query.ids.length === 0) {
      return { options: [], hasNext: false };
    }
    parameter[`${directory.id}@in`] = query.ids;
  } else {
    parameter['useYn@='] = true;
    if (query.keyword?.trim()) {
      parameter[`${directory.name}@like`] = query.keyword.trim();
    }
  }
  const page = query.page ?? 1;
  const data = await requestClient.post<
    | Record<string, unknown>[]
    | { rows: Record<string, unknown>[]; total: number }
  >(
    directory.path,
    {
      parameter,
      // 回显不分页；列表按 ID 稳定排序，每页 20 条。
      ...(query.ids ? {} : { currentPage: page, pageSize: 20 }),
      sortName: directory.id,
      sortOrder: 'asc',
      propertyList: [directory.id, directory.name],
    },
    {
      service: ApiServiceEnum.SMART_SYSTEM,
    },
  );
  const rows = Array.isArray(data) ? data : data?.rows;
  const options = rows.map((row) => {
    const id = String(row[directory.id]);
    return {
      id,
      label:
        typeof row[directory.name] === 'string'
          ? (row[directory.name] as string)
          : id,
    };
  });
  const total = Array.isArray(data) ? data.length : data.total;
  const hasNext = !query.ids && page * 20 < total;
  return { options, hasNext };
}
