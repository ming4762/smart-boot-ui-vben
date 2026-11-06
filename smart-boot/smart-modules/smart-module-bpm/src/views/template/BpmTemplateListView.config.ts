import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  SmartTableToolbarConfig,
} from '@vben/common-ui';

import type { BpmTemplateSummary, BpmTemplateType } from '../../types/bpm';

import { $t } from '@vben/locales';

import { BPM_PERMISSIONS } from '../../permissions';

/** 模板权限与 TF-02 后端共用同一套权限码。 */
export const Permission = BPM_PERMISSIONS.template;

/**
 * 创建两类模板共用的摘要列。
 * @returns 名称、类型、分类、备注和操作列
 */
export function getTableColumns(): SmartTableColumn<BpmTemplateSummary>[] {
  return [
    { field: 'templateName', title: '{bpm.templatePage.name}', minWidth: 180 },
    {
      field: 'templateType',
      title: '{bpm.templatePage.type}',
      width: 120,
      slots: { default: 'type' },
    },
    {
      field: 'categoryId',
      title: '{bpm.templatePage.category}',
      minWidth: 160,
      slots: { default: 'category' },
    },
    { field: 'remark', title: '{bpm.categoryPage.remark}', minWidth: 180 },
    {
      field: 'id',
      title: '{bpm.categoryPage.actions}',
      width: 220,
      fixed: 'right',
      slots: { default: 'table-option' },
    },
  ];
}

/**
 * 创建名称和模板类型筛选。
 * @returns 标准 SmartTable 搜索配置
 */
export function getSearchFormSchemas(): SmartSearchFormSchema[] {
  return [
    {
      fieldName: 'keyword',
      label: $t('bpm.templatePage.name'),
      component: 'Input',
      componentProps: { maxlength: 255 },
    },
    {
      fieldName: 'templateType',
      label: $t('bpm.templatePage.type'),
      component: 'Select',
      componentProps: {
        style: { width: '180px' },
        allowClear: true,
        options: ['FORM', 'PROCESS'].map((value) => ({
          value,
          label: $t(`bpm.templatePage.types.${value}`),
        })),
      },
    },
  ];
}

/**
 * 从同一工具栏分别创建表单和流程模板。
 * @param onCreate 根据类型打开设计器
 * @returns 新增按钮及标准表格工具
 */
export function getToolbarConfig(
  onCreate: (type: BpmTemplateType) => void,
): SmartTableToolbarConfig {
  return {
    zoom: true,
    refresh: true,
    custom: true,
    sizeSetting: true,
    buttons: (['FORM', 'PROCESS'] as const).map((type) => ({
      name: $t(`bpm.templatePage.create.${type}`),
      auth: Permission.save,
      customRender: 'ant',
      props: { onClick: () => onCreate(type) },
    })),
  };
}
