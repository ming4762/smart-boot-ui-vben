import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  SmartTableToolbarConfig,
} from '@vben/common-ui';

import type { BpmInstance, BpmProcessStatus, BpmTask } from '../../types/bpm';

import { $t } from '@vben/locales';

import { BPM_PERMISSIONS } from '../../permissions';

/** 工作台三个固定入口分别对应待办、已办和本人发起的实例。 */
export type BpmWorkbenchTab = 'done' | 'initiated' | 'todo';
/** 工作台列表只读取任务或实例摘要，不包含流程 XML。 */
export type BpmWorkbenchRow = BpmInstance | BpmTask;

/** 页签顺序沿用原工作台，默认打开待办。 */
export const tabs: BpmWorkbenchTab[] = ['todo', 'done', 'initiated'];

/** 读取详情沿用实例读取或工作台读取任一权限，不要求模型管理权限。 */
export const DetailPermissions = [
  BPM_PERMISSIONS.instance.get,
  BPM_PERMISSIONS.workbench.get,
];

/** 我的发起状态选项与后端实例生命周期一致。 */
const statuses: BpmProcessStatus[] = [
  'RUNNING',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
  'CANCELLED',
];

/**
 * 创建当前入口的摘要列，实例列表不展示无关的任务字段。
 * @param tab 当前工作台入口
 * @returns 业务标识、流程、状态、时间和详情操作；任务入口包含节点及原始处理结果
 */
export function getTableColumns(
  tab: BpmWorkbenchTab,
): SmartTableColumn<BpmWorkbenchRow>[] {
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
      field: tab === 'initiated' ? 'startTime' : 'createTime',
      title: '{bpm.instancePage.startTime}',
      minWidth: 220,
    },
    ...(tab === 'initiated'
      ? []
      : [
          {
            field: 'taskName',
            title: '{bpm.instancePage.node}',
            minWidth: 160,
            slots: { default: 'task' },
          },
          {
            field: 'outcome',
            title: '{bpm.instancePage.outcome}',
            minWidth: 160,
            slots: { default: 'outcome' },
          },
        ]),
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
 * 创建关键词筛选，仅我的发起支持实例状态筛选。
 * @param tab 当前工作台入口
 * @returns 标准搜索表单配置
 */
export function getSearchFormSchemas(
  tab: BpmWorkbenchTab,
): SmartSearchFormSchema[] {
  const schema: SmartSearchFormSchema[] = [
    {
      fieldName: 'keyword',
      label: $t('bpm.instancePage.keyword'),
      component: 'Input',
      componentProps: { maxlength: 255 },
    },
  ];
  if (tab === 'initiated') {
    schema.push({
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
    });
  }
  return schema;
}

/**
 * 创建工作台标准工具栏，办理操作统一在实例详情中执行。
 * @returns 刷新、缩放、列设置和尺寸工具
 */
export function getToolbarConfig(): SmartTableToolbarConfig {
  return { refresh: true, zoom: true, custom: true, sizeSetting: true };
}
