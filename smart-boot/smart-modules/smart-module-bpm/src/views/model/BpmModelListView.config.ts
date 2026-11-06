import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  SmartTableToolbarConfig,
} from '@vben/common-ui';

import type { BpmModelStatus, BpmModelSummary } from '../../types/bpm';

import { $t } from '@vben/locales';

import { BPM_PERMISSIONS } from '../../permissions';

/** 模型与流程定义操作使用各自的后端权限码。 */
export const Permission = BPM_PERMISSIONS.model;
export const DefinitionPermission = BPM_PERMISSIONS.definition;

/** 模型状态选项与后端生命周期一致。 */
const statuses: BpmModelStatus[] = [
  'DRAFT',
  'PUBLISHED',
  'SUSPENDED',
  'RETIRED',
];

/**
 * 创建模型摘要表格列，不加载草稿 XML。
 * @returns 模型、分类、状态、版本及行操作列
 */
export function getTableColumns(): SmartTableColumn<BpmModelSummary>[] {
  return [
    { field: 'modelName', title: '{bpm.modelPage.name}', minWidth: 180 },
    { field: 'modelKey', title: '{bpm.modelPage.key}', minWidth: 180 },
    {
      field: 'categoryId',
      title: '{bpm.categoryPage.processDefinition}',
      minWidth: 160,
      slots: { default: 'category' },
    },
    {
      field: 'status',
      title: '{bpm.modelPage.status}',
      width: 120,
      slots: { default: 'status' },
    },
    {
      field: 'latestVersion',
      title: '{bpm.modelPage.latestVersion}',
      width: 100,
    },
    {
      field: 'id',
      title: '{bpm.modelPage.actions}',
      width: 400,
      fixed: 'right',
      slots: { default: 'table-option' },
    },
  ];
}

/**
 * 创建关键词及状态筛选，具体分页查询由 SmartTable 处理。
 * @returns 标准搜索表单配置
 */
export function getSearchFormSchemas(): SmartSearchFormSchema[] {
  return [
    {
      fieldName: 'keyword',
      label: $t('bpm.modelPage.keyword'),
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
          label: $t(`bpm.modelPage.statuses.${value}`),
          value,
        })),
      },
    },
  ];
}

/**
 * 创建标准工具栏；新增模型进入设计器，不使用普通增改表单。
 * @param onCreate 打开新建设计器入口的回调
 * @returns 新建设计及刷新、缩放、列设置、尺寸工具
 */
export function getToolbarConfig(
  onCreate: () => Promise<unknown>,
): SmartTableToolbarConfig {
  return {
    zoom: true,
    refresh: true,
    custom: true,
    sizeSetting: true,
    buttons: [
      {
        name: $t('bpm.modelPage.create'),
        auth: Permission.save,
        customRender: 'ant',
        clickLoading: true,
        props: { onClick: onCreate },
      },
    ],
  };
}
