import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  SmartTableToolbarConfig,
} from '@vben/common-ui';

import type { BpmTemplateSummary, BpmTemplateType } from '../../types/bpm';

import { computed } from 'vue';

import { $t } from '@vben/locales';

import { BPM_PERMISSIONS } from '../../permissions';

/** 模板权限与 TF-02 后端共用同一套权限码。 */
export const Permission = BPM_PERMISSIONS.template;

/**
 * 创建两类模板共用的摘要列。
 * @param getCategoryNames 获取最新的分类名称映射，支持分类树异步加载
 * @returns 名称、类型、分类、备注和操作列
 */
export function getTableColumns(
  getCategoryNames: () => ReadonlyMap<string, string>,
): SmartTableColumn<BpmTemplateSummary>[] {
  return [
    { field: 'templateName', title: '{bpm.templatePage.name}', minWidth: 180 },
    {
      field: 'templateType',
      title: '{bpm.templatePage.type}',
      width: 120,
      formatter: ({ row }) => $t(`bpm.templatePage.types.${row.templateType}`),
    },
    {
      field: 'categoryId',
      title: '{bpm.templatePage.category}',
      minWidth: 160,
      // 分类尚未加载或已删除时保留 ID，避免丢失原始分类信息。
      formatter: ({ row }) =>
        getCategoryNames().get(String(row.categoryId)) ?? row.categoryId,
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
 * @param getButtonSize 获取全局按钮尺寸，设置变更时同步更新
 * @returns 新增按钮及标准表格工具
 */
export function getToolbarConfig(
  onCreate: (type: BpmTemplateType) => void,
  getButtonSize: () => string | undefined,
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
      props: computed(() => ({
        onClick: () => onCreate(type),
        type: 'primary',
        size: getButtonSize(),
      })),
    })),
  };
}
