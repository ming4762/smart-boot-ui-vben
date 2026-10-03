import type { Recordable } from '@vben/types';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/** 保存实际产生的配置版本，ID 可能按后端大整数策略序列化为字符串。 */
export interface FileStorageSaveResult {
  historyYn: boolean;
  id: number | string;
  previousId: null | number | string;
  versionCreated: boolean;
  versionNo: number;
}

enum Api {
  batchSaveUpdate = '/smart/fileStorage/saveUpdateBatch',
  delete = '/smart/fileStorage/batchDeleteById',
  getById = '/smart/fileStorage/getById',
  list = '/smart/fileStorage/list',
  setDefault = '/smart/fileStorage/setDefault',
  setEncrypt = '/smart/fileStorage/setEncrypt',
}

export const listApi = (params: any) => {
  return requestClient.post(Api.list, params, {
    service: ApiServiceEnum.SMART_FILE,
  });
};

/**
 * 批量保存配置并返回实际版本；位置或解密变更可能产生新的配置 ID。
 * @param modelList 新增或编辑数据
 * @returns 与输入顺序一致的版本结果
 * @throws 请求失败或配置已被并发修改时由请求客户端抛出异常
 */
export const batchSaveUpdateApi = (modelList: any[]) => {
  return requestClient.post<FileStorageSaveResult[]>(
    Api.batchSaveUpdate,
    modelList,
    {
      service: ApiServiceEnum.SMART_FILE,
    },
  );
};

export const deleteApi = (removeRecords: Recordable<any>[]) => {
  return requestClient.post(
    Api.delete,
    removeRecords.map((item) => item.id),
    {
      service: ApiServiceEnum.SMART_FILE,
    },
  );
};

export const getByIdApi = (model: Recordable<any>) => {
  return requestClient.post(Api.getById, model.id, {
    service: ApiServiceEnum.SMART_FILE,
  });
};

export const setDefaultApi = (id: number) => {
  return requestClient.post(
    Api.setDefault,
    { id },
    {
      service: ApiServiceEnum.SMART_FILE,
    },
  );
};

/**
 * 设置为加密存储器
 * @param fileStorageIdList 当前版本存储器 ID 列表
 * @returns 加密后的配置版本结果
 * @throws 请求失败、历史版本或并发配置修改时由请求客户端抛出异常
 */
export const setEncryptApi = (fileStorageIdList: number[]) => {
  return requestClient.post<FileStorageSaveResult[]>(
    Api.setEncrypt,
    fileStorageIdList,
    {
      service: ApiServiceEnum.SMART_FILE,
    },
  );
};
