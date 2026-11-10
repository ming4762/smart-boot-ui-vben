import type { Recordable } from '@vben/types';

import type {
  NotificationId,
  NotificationTaskDetail,
} from './SmartNotificationTaskListView.types';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/** 通知管理接口统一路由至消息服务。 */
const prefix = '/smart/message/notification';
const options = { service: ApiServiceEnum.SMART_MESSAGE };

/** 查询当前管理范围内任务；params 支持场景、时间、归属和 deliveryStatus 扩展参数。失败时拒绝 Promise。 */
export function listTasksApi(params: Recordable<any>) {
  const { deliveryStatus, ...query } = params;
  return requestClient.post(
    `${prefix}/task/list`,
    {
      ...query,
      parameter: { ...query.parameter, deliveryStatus },
    },
    options,
  );
}

/** 获取任务元数据和投递结果；无权访问或请求失败时拒绝 Promise。 */
export function getTaskDetailApi(id: NotificationId) {
  return requestClient.post<NotificationTaskDetail>(
    `${prefix}/task/getDetail`,
    id,
    options,
  );
}

/** 重试指定 FAILED 明细，沿用原始快照并重新计次；返回排队结果，状态或权限不符时拒绝 Promise。 */
export function retryDeliveryApi(id: NotificationId) {
  return requestClient.post<boolean>(
    `${prefix}/delivery/retryFailed`,
    id,
    options,
  );
}
