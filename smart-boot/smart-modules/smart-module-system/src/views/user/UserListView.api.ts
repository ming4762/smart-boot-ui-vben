import type { Recordable } from '@vben/types';

import { listToTree } from '@vben/utils';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

import { createUserApi, deleteUserByIdApi, updateUserApi } from '#/api/UserApi';

enum Api {
  deptTreeList = 'sys/dept/list',
  getById = 'sys/user/getDetailById',
  getUserByIdWithDept = 'sys/user/getUserByIdWithDept',
  list = 'sys/user/listWithAccount',
  listTenant = '/sys/tenant/manager/list',
  resetPassword = 'sys/user/resetPassword',
  saveAccountSetting = 'sys/user/saveAccountSetting',
  setUserRole = 'sys/user/setRole',
  setUseYn = 'sys/user/setUseYn',
  unlockUserAccount = 'sys/user/unlockUserAccount',
}

export const listApi = (ajaxParameter: any) => {
  return requestClient.post(Api.list, ajaxParameter, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};

export const deleteApi = (params: any) => {
  return deleteUserByIdApi(
    null,
    params.body.removeRecords.map((item: any) => item.userId),
  );
};

/** 根据表格的新增或修改记录调用对应接口。 */
export const saveUserApi = async ({ body }: any) => {
  if (body.insertRecords.length > 0) {
    return createUserApi({ ...body.insertRecords[0], createAccount: false });
  }
  if (body.updateRecords.length > 0) {
    return updateUserApi(body.updateRecords[0]);
  }
  return false;
};

export const getUserByIdWithDeptApi = async (params: any) => {
  return await requestClient.post(Api.getUserByIdWithDept, params.userId, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};

export const setUseYnApi = (
  userList: any[],
  useYn: boolean,
  params?: Recordable<any>,
) => {
  return requestClient.post(
    Api.setUseYn,
    {
      idList: userList.map((item) => item.userId),
      useYn,
      ...params,
    },
    {
      service: ApiServiceEnum.SMART_SYSTEM,
    },
  );
};

export const saveAccountSettingApi = (data: any) => {
  return requestClient.post(Api.saveAccountSetting, data, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};

export const getByIdApi = (id: null | string) => {
  return requestClient.post(Api.getById, id, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};

export const getDeptTreeListApi = async () => {
  const data = await requestClient.post(
    Api.deptTreeList,
    {
      sortName: 'seq',
      propertyList: ['deptId', 'deptName', 'parentId'],
    },
    {
      service: ApiServiceEnum.SMART_SYSTEM,
    },
  );
  return (
    listToTree(
      data,
      (item) => item.deptId as number | string,
      (item) => item.parentId as number | string,
      0,
    ) || []
  );
};

export const unlockUserAccountApi = (id: number) => {
  return requestClient.post(
    Api.unlockUserAccount,
    { id },
    {
      service: ApiServiceEnum.SMART_SYSTEM,
    },
  );
};

export const resetPassword = (id: number) => {
  return requestClient.post(
    Api.resetPassword,
    {
      id,
    },
    {
      service: ApiServiceEnum.SMART_SYSTEM,
    },
  );
};

export const setUserRoleApi = (data: Recordable<any>) => {
  return requestClient.post(Api.setUserRole, data, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};

export const listTenantApi = (params: any) => {
  return requestClient.post(Api.listTenant, params, {
    service: ApiServiceEnum.SMART_SYSTEM,
  });
};
