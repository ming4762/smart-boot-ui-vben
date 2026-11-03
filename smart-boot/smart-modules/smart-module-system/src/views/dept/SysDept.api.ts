import { ApiServiceEnum, requestClient } from '@smart/common/api';

enum Api {
  bindUser = 'sys/dept/bindUser',
  delete = 'sys/dept/batchDeleteById',
  getById = 'sys/dept/getById',
  listUser = 'sys/user/list',
  previewDingtalk = 'sys/dept/previewDingtalk',
  saveUpdateBatch = 'sys/dept/saveUpdateBatch',
  syncDingtalk = 'sys/dept/syncDingtalk',
  unbindUser = 'sys/dept/unbindUser',
}

/** 同步实际新增、更新的部门数量。 */
export interface DeptDingtalkSyncResult {
  createdCount: number;
  updatedCount: number;
}

/** 同步使用的预览数据，ID均为钉钉外部ID；不传租户、本地ID或其他本地字段。 */
export interface DeptDingtalkDepartment {
  deptId: number | string;
  deptName: string;
  parentId?: null | number | string;
}

/** 完整同级预览列表中的排序，不会据此创建未勾选的部门。 */
export interface DeptDingtalkOrder {
  deptId: number | string;
  parentId: number | string;
  seq: number;
}

/** 钉钉预览节点附带本地关联状态，不代表名称、层级与本地完全一致。 */
export interface DeptDingtalkNode extends DeptDingtalkDepartment {
  /** 完整同级列表中的位置，从1开始；范围根节点为空，不代表钉钉真实排序值。 */
  order?: null | number | string;
  /** 当前租户已存在对应的有效本地部门；仍可勾选以更新组织信息。 */
  synced: boolean;
}

/**
 * 按层读取钉钉组织供勾选，不递归请求整个组织。
 * @param deptId 本地已同步部门ID，省略时以钉钉根组织为范围
 * @param dingtalkDeptId 展开的钉钉部门ID，省略时只读取范围根节点
 * @returns 范围根节点或展开部门的直属下级
 * @throws 租户未配置、部门无效或钉钉请求失败时由请求层抛出错误
 */
export const previewDingtalkApi = (
  deptId?: number | string,
  dingtalkDeptId?: number | string,
): Promise<DeptDingtalkNode[]> => {
  return requestClient.post(
    Api.previewDingtalk,
    { deptId, dingtalkDeptId },
    {
      service: ApiServiceEnum.SMART_SYSTEM,
      timeout: 300_000,
    },
  );
};

/**
 * 提交勾选部门及必要祖先，并刷新涉及的已有同级部门排序，不再请求钉钉。
 * @param deptId 本地部门ID，省略时以钉钉根组织为范围
 * @param departments 勾选部门及必要祖先，不包含其他已加载或未展开下级
 * @param orders 涉及的完整同级顺序，未勾选部门只调整排序，不创建或修改其他字段
 * @returns 本次新增、更新数量
 * @throws 部门无效、层级不完整或保存失败时由请求层抛出错误
 */
export const syncDingtalkApi = (
  deptId?: number | string,
  departments: DeptDingtalkDepartment[] = [],
  orders: DeptDingtalkOrder[] = [],
): Promise<DeptDingtalkSyncResult> => {
  return requestClient.post(
    Api.syncDingtalk,
    { deptId, departments, orders },
    {
      service: ApiServiceEnum.SMART_SYSTEM,
      // 批量写入较多部门时允许更长等待时间。
      timeout: 300_000,
    },
  );
};

/**
 * 为当前租户的部门增量绑定用户，保留其他部门关系。
 * @param deptId 部门ID
 * @param userIdList 用户ID集合
 * @returns 是否绑定成功
 * @throws 权限不足或部门、用户不属于当前租户时由请求层抛出错误
 */
export const bindUserApi = (
  deptId: number,
  userIdList: Array<number | string>,
): Promise<boolean> => {
  return requestClient.post(
    Api.bindUser,
    { deptId, userIdList },
    {
      service: ApiServiceEnum.SMART_SYSTEM,
    },
  );
};

/**
 * 仅解除用户与指定部门的关系。
 * @param deptId 部门ID
 * @param userIdList 用户ID集合
 * @returns 是否解绑成功
 * @throws 权限不足或部门、用户不属于当前租户时由请求层抛出错误
 */
export const unbindUserApi = (
  deptId: number,
  userIdList: Array<number | string>,
): Promise<boolean> => {
  return requestClient.post(
    Api.unbindUser,
    { deptId, userIdList },
    {
      service: ApiServiceEnum.SMART_SYSTEM,
    },
  );
};

export const getByIdApi = (params: any) => {
  return requestClient.post(Api.getById, params, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};

export const saveUpdateBatchApi = (modelList: any[]) => {
  return requestClient.post(Api.saveUpdateBatch, modelList, {
    service: ApiServiceEnum.SMART_SYSTEM,
    errorMessageMode: 'modal',
  });
};

export const deleteApi = (ids: number[]) => {
  return requestClient.post(Api.delete, ids, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};

export const listUserApi = (params: any) => {
  return requestClient.post(Api.listUser, params, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};
