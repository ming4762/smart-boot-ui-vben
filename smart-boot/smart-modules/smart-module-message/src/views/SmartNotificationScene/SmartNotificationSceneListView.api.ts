import type { Recordable } from '@vben/types';

import type {
  NotificationChannelOption,
  NotificationId,
  NotificationScene,
  NotificationSceneChannel,
} from './SmartNotificationSceneListView.types';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

/** 通知管理接口统一路由至消息服务。 */
const prefix = '/smart/message/notification';
const options = { service: ApiServiceEnum.SMART_MESSAGE };

/** 查询场景；params 使用现有分页、实体属性筛选协议。请求失败时拒绝 Promise。 */
export function listScenesApi(params: Recordable<any>) {
  return requestClient.post(`${prefix}/scene/list`, params, options);
}

/** 按 ID 读取编辑数据，复用受平台权限限制的场景列表；不存在时拒绝 Promise。 */
export async function getSceneApi(
  id: NotificationId,
): Promise<NotificationScene> {
  const rows = await requestClient.post<NotificationScene[]>(
    `${prefix}/scene/list`,
    { parameter: { 'id@=': id } },
    options,
  );
  if (!rows[0]) {
    throw new Error('通知场景不存在，请刷新列表');
  }
  return rows[0];
}

/** 保存场景配置，model 为表单数据；返回场景 ID，校验或请求失败时拒绝 Promise。 */
export function saveSceneApi(model: Partial<NotificationScene>) {
  return requestClient.post<NotificationId>(
    `${prefix}/scene/saveScene`,
    model,
    options,
  );
}

/** 批量启停场景；rows 为选中场景，useYn 为目标状态；失败时拒绝 Promise。 */
export function setSceneUseYnApi(rows: NotificationScene[], useYn: boolean) {
  return requestClient.post<boolean>(
    `${prefix}/scene/setUseYn`,
    {
      idList: rows.map((row) => row.id),
      useYn,
    },
    options,
  );
}

/** 查询指定场景的通道配置，params 使用分页及属性筛选协议；失败时拒绝 Promise。 */
export function listSceneChannelsApi(params: Recordable<any>) {
  return requestClient.post(`${prefix}/scene-channel/list`, params, options);
}

/** 按绑定 ID 获取编辑数据；不存在或请求失败时拒绝 Promise。 */
export async function getSceneChannelApi(
  id: NotificationId,
): Promise<NotificationSceneChannel> {
  const rows = await requestClient.post<NotificationSceneChannel[]>(
    `${prefix}/scene-channel/list`,
    { parameter: { 'id@=': id } },
    options,
  );
  if (!rows[0]) {
    throw new Error('通知通道绑定不存在，请刷新列表');
  }
  return rows[0];
}

/** 获取通道安全选项，不读取通道凭证；返回选项列表，失败时拒绝 Promise。 */
export function listChannelOptionsApi() {
  return requestClient.post<NotificationChannelOption[]>(
    `${prefix}/scene-channel/listChannelOptions`,
    {},
    options,
  );
}

/** 保存通道、模板和重试策略；返回绑定 ID，校验或请求失败时拒绝 Promise。 */
export function saveSceneChannelApi(model: Partial<NotificationSceneChannel>) {
  return requestClient.post<NotificationId>(
    `${prefix}/scene-channel/saveChannel`,
    model,
    options,
  );
}

/** 删除指定绑定，保留历史任务；返回操作结果，失败时拒绝 Promise。 */
export function deleteSceneChannelApi(id: NotificationId) {
  return requestClient.post<boolean>(
    `${prefix}/scene-channel/deleteChannel`,
    id,
    options,
  );
}

/** 批量启停选中绑定；useYn 为目标状态，返回操作结果，失败时拒绝 Promise。 */
export function setChannelUseYnApi(
  rows: NotificationSceneChannel[],
  useYn: boolean,
) {
  return requestClient.post<boolean>(
    `${prefix}/scene-channel/setUseYn`,
    {
      idList: rows.map((row) => row.id),
      useYn,
    },
    options,
  );
}
