/** 后端 Long 可能序列化为字符串，前端不做数值转换，避免精度丢失。 */
export type NotificationId = number | string;

/** 与后端投递状态一致；只有 FAILED 允许管理员重新排队。 */
export type NotificationDeliveryStatus =
  | 'ACCEPTED'
  | 'FAILED'
  | 'PENDING'
  | 'PROCESSING'
  | 'RETRY'
  | 'SKIPPED'
  | 'UNCONFIRMED';

/** 管理端任务元数据，不包含密码等模板参数。 */
export interface NotificationTask {
  id: NotificationId;
  eventId: string;
  sourceSystem: string;
  sceneCode: string;
  scope: 'PLATFORM' | 'TENANT';
  tenantId: NotificationId;
  businessType?: string;
  businessId?: string;
  occurredAt: string;
  createTime: string;
}

/** 单个接收人、单个通道的最近投递结果。 */
export interface NotificationDelivery {
  id: NotificationId;
  recipientUserId: NotificationId;
  channelId: NotificationId;
  channelCode: string;
  status: NotificationDeliveryStatus;
  attemptCount: number;
  maxAttempts: number;
  retryIntervalSeconds: number;
  nextExecuteTime?: string;
  lastErrorCode?: string;
  lastError?: string;
  providerRequestId?: string;
  messageId?: NotificationId;
  updateTime?: string;
}

/** 已按服务端权限和归属校验的任务详情。 */
export interface NotificationTaskDetail extends NotificationTask {
  deliveries: NotificationDelivery[];
}
