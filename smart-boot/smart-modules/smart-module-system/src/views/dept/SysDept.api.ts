import { ApiServiceEnum, requestClient } from '@smart/common/api';

enum Api {
  bindUser = 'sys/dept/bindUser',
  delete = 'sys/dept/batchDeleteById',
  getById = 'sys/dept/getById',
  listUser = 'sys/user/list',
  saveUpdateBatch = 'sys/dept/saveUpdateBatch',
  unbindUser = 'sys/dept/unbindUser',
}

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
