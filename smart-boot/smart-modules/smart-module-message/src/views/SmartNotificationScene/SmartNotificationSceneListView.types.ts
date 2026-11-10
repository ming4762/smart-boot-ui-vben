/** 后端 Long 可能序列化为字符串，前端不做数值转换，避免精度丢失。 */
export type NotificationId = number | string;

/** 平台统一管理的通知场景。 */
export interface NotificationScene {
  id: NotificationId;
  sourceSystem: string;
  sceneCode: string;
  sceneName: string;
  useYn: boolean;
  remark?: string;
}

/** 现有通道的安全选项，只包含名称与 ID。 */
export interface NotificationChannelOption {
  label: string;
  value: NotificationId;
}

/** 消息模板下拉选项，仅展示名称和编码。 */
export interface NotificationTemplateOption {
  label: string;
  value: NotificationId;
}

/** 场景绑定的消息模板与重试策略。 */
export interface NotificationSceneChannel {
  id: NotificationId;
  sceneId: NotificationId;
  channelId: NotificationId;
  templateId: NotificationId;
  useYn: boolean;
  maxAttempts: number;
  retryIntervalSeconds: number;
}
