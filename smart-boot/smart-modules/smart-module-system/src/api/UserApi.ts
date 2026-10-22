import { ApiServiceEnum, requestClient } from '@smart/common/api';

enum Api {
  createAccount = '/sys/user/createAccount',
  createUser = '/sys/user/createUser',
  deleteUserById = '/sys/user/batchDeleteByIdWithTenant',
  updateUser = '/sys/user/updateUser',
}

/** 用户新增和修改共用的字段；部门为空数组时，修改操作会清空部门。 */
export interface UserFields {
  deptIdList?: Array<number | string>;
  email?: string;
  fullName: string;
  mobile?: string;
  seq?: number;
  snCode?: string;
  /** 用户共享时区偏好。 */
  timezone?: string;
  /** 平台租户管理指定租户时传入。 */
  tenantId?: number | string;
  username: string;
}

/** 新增用户参数；仅创建账号时返回一次性初始密码。 */
export interface CreateUserParams extends UserFields {
  createAccount: boolean;
}

/** 修改用户参数。 */
export interface UpdateUserParams extends UserFields {
  userId: number | string;
}

/** 新增用户结果。 */
export interface CreateUserResult {
  initialPassword: null | string;
  userId: number | string;
}

/** 批量创建账户的参数；平台指定租户时传入 tenantId。 */
export interface CreateUserAccountParams {
  tenantId?: number | string;
  userIdList: Array<number | string>;
}

/**
 * 为指定租户的用户批量创建账户。
 *
 * @param data 目标租户及待创建账户的用户ID
 * @returns 用户ID和本次创建的初始密码
 * @throws 权限不足或用户不属于目标租户时由请求层抛出错误
 */
export const createUserAccountApi = (
  data: CreateUserAccountParams,
): Promise<Record<string, string>> => {
  return requestClient.post(Api.createAccount, data, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};

/**
 * 统一新增当前租户或平台指定租户的用户。
 *
 * @param data 用户资料和创建账号选项
 * @returns 用户ID和本次创建的初始密码
 * @throws 权限不足、租户或部门不匹配时由请求层抛出错误
 */
export const createUserApi = (
  data: CreateUserParams,
): Promise<CreateUserResult> => {
  return requestClient.post(Api.createUser, data, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};

/**
 * 统一修改当前租户或平台指定租户已绑定的用户。
 *
 * @param data 用户资料及必填的用户ID
 * @returns 是否修改成功
 * @throws 用户不属于目标租户或请求无权限时由请求层抛出错误
 */
export const updateUserApi = (data: UpdateUserParams): Promise<boolean> => {
  return requestClient.post(Api.updateUser, data, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};

/**
 * 通过用户ID批量删除用户
 * @param tenantId
 * @param userIds
 */
export const deleteUserByIdApi = (
  tenantId: null | number | string | undefined,
  userIds: Array<number | string>,
) => {
  return requestClient.post(
    Api.deleteUserById,
    {
      tenantId,
      userIdList: userIds,
    },
    {
      service: ApiServiceEnum.SMART_SYSTEM,
    },
  );
};
