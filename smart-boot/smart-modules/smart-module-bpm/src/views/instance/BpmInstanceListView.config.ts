import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  SmartTableToolbarConfig,
} from '@vben/common-ui';

import type { BpmInstance, BpmProcessStatus } from '../../types/bpm';

import { $t } from '@vben/locales';

import { BPM_PERMISSIONS } from '../../permissions';

/** 详情允许实例读取或工作台读取权限，沿用共享详情和后端的任一权限规则。 */
export const DetailPermissions = [
  BPM_PERMISSIONS.instance.get,
  BPM_PERMISSIONS.workbench.get,
];

/** 实例状态与后端流程生命周期一致。 */
const statuses: BpmProcessStatus[] = [
  'RUNNING',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
  'CANCELLED',
];

/**
 * 创建实例摘要列，流程图和历史记录在打开详情后才加载。
 * @returns 业务标识、流程 Key、实例 ID、状态、起止时间及操作列
 */
export function getTableColumns(): SmartTableColumn<BpmInstance>[] {
  return [
    {
      field: 'businessKey',
      title: '{bpm.instancePage.businessKey}',
      minWidth: 180,
    },
    {
      field: 'processDefinitionKey',
      title: '{bpm.instancePage.key}',
      minWidth: 160,
    },
    {
      field: 'processInstanceId',
      title: '{bpm.instancePage.id}',
      minWidth: 190,
    },
    {
      field: 'status',
      title: '{bpm.modelPage.status}',
      width: 110,
      slots: { default: 'status' },
    },
    {
      field: 'startTime',
      title: '{bpm.instancePage.startTime}',
      minWidth: 220,
    },
    { field: 'endTime', title: '{bpm.instancePage.endTime}', minWidth: 220 },
    {
      title: '{bpm.modelPage.actions}',
      width: 120,
      fixed: 'right',
      slots: { default: 'table-option' },
    },
  ];
}

/**
 * 创建关键词和实例状态搜索配置。
 * @returns 标准搜索表单配置，关键词同时查询业务标识和流程 Key
 */
export function getSearchFormSchemas(): SmartSearchFormSchema[] {
  return [
    {
      fieldName: 'keyword',
      label: $t('bpm.instancePage.keyword'),
      component: 'Input',
      componentProps: { maxlength: 255 },
    },
    {
      fieldName: 'status',
      label: $t('bpm.modelPage.status'),
      component: 'Select',
      componentProps: {
        style: { width: '180px' },
        allowClear: true,
        options: statuses.map((value) => ({
          label: $t(`bpm.instancePage.statuses.${value}`),
          value,
        })),
      },
    },
  ];
}

/**
 * 创建实例列表标准工具栏，不提供模型设计或审批写操作。
 * @returns 刷新、缩放、列设置及尺寸工具
 */
export function getToolbarConfig(): SmartTableToolbarConfig {
  return { refresh: true, zoom: true, custom: true, sizeSetting: true };
}
