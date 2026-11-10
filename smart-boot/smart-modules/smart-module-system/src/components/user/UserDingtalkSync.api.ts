import type { UserId } from './UserManagementPanel.types';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/** 同步仅提交管理员确认的钉钉字段，本地身份和部门关系由服务端决定。 */
export interface DingtalkUser {
  dingtalkUserId: string;
  unionId: string;
  fullName: string;
  mobile?: null | string;
  email?: null | string;
  /** 在当前部门完整查询结果中的位置，从1开始。 */
  seq: number;
}

/** 当前页匹配结果；冲突记录不允许同步。 */
export interface DingtalkUserPreview {
  user: DingtalkUser;
  localName?: null | string;
  action: 'CONFLICT' | 'LINK' | 'NEW' | 'UPDATE';
  reason: string;
}

/** 两个用户管理入口固定同一组目标租户和本地部门。 */
export interface DingtalkUserScope {
  tenantId: UserId;
  deptId: UserId;
}

/**
 * 按游标获取部门直属人员，单次只加载一页。
 * @param scope 已选择的目标租户和部门
 * @param cursor 首次为0，后续使用接口返回的游标
 * @param offset 当前页之前的人数，用于生成跨页序号
 * @returns 当前页人员和下一页游标，不提供虚构的总人数
 * @throws 权限、配置或接口错误由请求层提示并抛出
 */
export const previewDingtalkUsersApi = (
  scope: DingtalkUserScope,
  cursor: number,
  offset: number,
): Promise<{
  hasMore: boolean;
  nextCursor: number;
  records: DingtalkUserPreview[];
}> =>
  requestClient.post(
    'sys/user/dingtalk/preview',
    { ...scope, cursor, size: 50, offset },
    { service: ApiServiceEnum.SMART_SYSTEM },
  );

/**
 * 增量同步当前页勾选人员，确认阶段不再次调用钉钉。
 * @param scope 打开弹窗时固定的租户及当前选择部门
 * @param users 勾选人员的预览字段白名单
 * @returns 新增、首次关联和资料实际更新数量
 * @throws 校验或写入失败时整批回滚，由请求层提示并抛出
 */
export const syncDingtalkUsersApi = (
  scope: DingtalkUserScope,
  users: DingtalkUser[],
): Promise<{
  createdCount: number;
  linkedCount: number;
  updatedCount: number;
}> =>
  requestClient.post(
    'sys/user/dingtalk/sync',
    { ...scope, users },
    { service: ApiServiceEnum.SMART_SYSTEM },
  );
