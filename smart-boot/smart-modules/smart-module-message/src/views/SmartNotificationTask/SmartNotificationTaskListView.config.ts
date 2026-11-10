import type { SmartSearchFormSchema, SmartTableColumn } from '@vben/common-ui';

/** 通知任务管理权限，与后端及菜单脚本保持一致。 */
export const NotificationPermission = {
  taskQuery: 'smart:message:notification:task:query',
  taskRetry: 'smart:message:notification:task:retry',
};

/** 后端投递状态选项；受理成功不代表送达或已读。 */
export const deliveryStatusOptions = [
  { value: 'PENDING', label: '待发送' },
  { value: 'PROCESSING', label: '执行中' },
  { value: 'ACCEPTED', label: '渠道已受理' },
  { value: 'RETRY', label: '待重试' },
  { value: 'FAILED', label: '失败' },
  { value: 'UNCONFIRMED', label: '待核验' },
  { value: 'SKIPPED', label: '已跳过' },
];

/** 任务作用域选项，避免将平台管理租户 ID 1 误作平台任务归属 0。 */
const scopeOptions = [
  { value: 'PLATFORM', label: '平台' },
  { value: 'TENANT', label: '租户' },
];
/** 构造任务列表列，不展示原始参数和正文。@returns 任务元数据与详情入口 */
export function getTaskColumns(): SmartTableColumn[] {
  return [
    { field: 'id', title: '任务 ID', width: 200 },
    { field: 'sourceSystem', title: '来源应用', width: 200 },
    { field: 'sceneCode', title: '场景编码', minWidth: 260 },
    { field: 'scope', title: '作用域', width: 100 },
    { field: 'tenantId', title: '归属 ID', width: 190 },
    { field: 'eventId', title: '事件 ID', width: 300 },
    { field: 'businessType', title: '业务类型', width: 160 },
    { field: 'businessId', title: '业务 ID', width: 190 },
    {
      field: 'occurredAt',
      title: '事件时间',
      width: 180,
      formatter: 'datetime',
      sortable: true,
    },
    {
      field: 'createTime',
      title: '受理时间',
      width: 180,
      formatter: 'datetime',
      sortable: true,
    },
    {
      field: 'operation',
      title: '操作',
      width: 90,
      fixed: 'right',
      slots: { default: 'table-operation' },
    },
  ];
}

/** 构造任务筛选项。状态为任务任一明细匹配，归属仍由后端权限限制。@returns 查询表单 */
export function getTaskSearchSchemas(): SmartSearchFormSchema[] {
  return [
    {
      fieldName: 'sourceSystem',
      label: '来源应用',
      component: 'Input',
      searchSymbol: '=',
    },
    {
      fieldName: 'sceneCode',
      label: '场景编码',
      component: 'Input',
      searchSymbol: 'like',
    },
    {
      fieldName: 'scope',
      label: '作用域',
      component: 'Select',
      searchSymbol: '=',
      componentProps: { options: scopeOptions, allowClear: true },
    },
    {
      fieldName: 'tenantId',
      label: '归属 ID',
      component: 'Input',
      searchSymbol: '=',
    },
    // 不加 @ 操作符，交给服务端作为明细状态扩展筛选，避免当作任务表字段。
    {
      fieldName: 'deliveryStatus',
      label: '投递状态',
      component: 'Select',
      componentProps: { options: deliveryStatusOptions, allowClear: true },
    },
    {
      fieldName: 'createTime',
      label: '受理时间',
      component: 'RangePicker',
      searchSymbol: 'between',
      componentProps: {
        showTime: true,
        valueFormat: 'YYYY-MM-DDTHH:mm:ssZ',
        style: { width: '350px' },
      },
    },
  ];
}

/** 构造任务详情中的投递结果列。@returns 最近结果和明确失败的重试入口 */
export function getDeliveryColumns(): SmartTableColumn[] {
  return [
    { field: 'recipientUserId', title: '接收人 ID', width: 190 },
    { field: 'channelCode', title: '通道编码', width: 170 },
    { field: 'channelId', title: '通道 ID', width: 190 },
    {
      field: 'status',
      title: '状态',
      width: 120,
      slots: { default: 'table-status' },
    },
    { field: 'attemptCount', title: '本轮尝试', width: 100 },
    { field: 'maxAttempts', title: '最大尝试', width: 100 },
    { field: 'lastErrorCode', title: '错误码', width: 180 },
    { field: 'lastError', title: '最近错误', minWidth: 300 },
    { field: 'providerRequestId', title: '供应商请求 ID', width: 220 },
    { field: 'messageId', title: '站内消息 ID', width: 190 },
    {
      field: 'nextExecuteTime',
      title: '下次可执行',
      width: 180,
      formatter: 'datetime',
    },
    {
      field: 'updateTime',
      title: '更新时间',
      width: 180,
      formatter: 'datetime',
    },
    {
      field: 'operation',
      title: '操作',
      width: 100,
      fixed: 'right',
      slots: { default: 'table-operation' },
    },
  ];
}
