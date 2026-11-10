import type { Ref } from 'vue';

import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  VbenFormSchema,
} from '@vben/common-ui';

import type {
  NotificationChannelOption,
  NotificationTemplateOption,
} from './SmartNotificationSceneListView.types';

import { getTableBooleanColumnClass } from '@vben/common-ui';

/** 通知场景管理权限，与后端及菜单脚本保持一致。 */
export const NotificationPermission = {
  sceneQuery: 'smart:message:notification:scene:query',
  sceneSave: 'smart:message:notification:scene:save',
  sceneDelete: 'smart:message:notification:scene:delete',
};

/** 场景及通道绑定的启停筛选选项。 */
const useOptions = [
  { value: true, label: '启用' },
  { value: false, label: '停用' },
];

/** 构造场景表格列。@returns 场景元数据与操作列 */
export function getSceneColumns(): SmartTableColumn[] {
  return [
    { type: 'checkbox', width: 50 },
    { field: 'sceneName', title: '场景名称', minWidth: 160 },
    { field: 'sourceSystem', title: '来源应用', minWidth: 200 },
    { field: 'sceneCode', title: '场景编码', minWidth: 260 },
    {
      ...getTableBooleanColumnClass('useYn'),
      field: 'useYn',
      title: '启用',
      width: 90,
    },
    { field: 'remark', title: '说明', minWidth: 220 },
    {
      field: 'operation',
      title: '操作',
      width: 120,
      fixed: 'right',
      slots: { default: 'table-operation' },
    },
  ];
}

/** 构造场景筛选项。@returns 不默认排除停用场景的查询表单 */
export function getSceneSearchSchemas(): SmartSearchFormSchema[] {
  return [
    {
      fieldName: 'sourceSystem',
      label: '来源应用',
      component: 'Input',
      searchSymbol: 'like',
    },
    {
      fieldName: 'sceneCode',
      label: '场景编码',
      component: 'Input',
      searchSymbol: 'like',
    },
    {
      fieldName: 'sceneName',
      label: '场景名称',
      component: 'Input',
      searchSymbol: 'like',
    },
    {
      fieldName: 'useYn',
      label: '启用',
      component: 'Select',
      componentProps: { options: useOptions, allowClear: true },
      searchSymbol: '=',
    },
  ];
}

/** 构造场景编辑表单，来源应用和场景编码允许修改。@returns 表单定义 */
export function getSceneFormSchemas(): VbenFormSchema[] {
  return [
    // 表单赋值会过滤未声明字段，隐藏主键必须保留，编辑保存才能更新原记录。
    {
      fieldName: 'id',
      component: 'Input',
      dependencies: { triggerFields: ['id'], resolve: () => ({ show: false }) },
    },
    {
      fieldName: 'sourceSystem',
      label: '来源应用',
      component: 'Input',
      rules: 'required',
      componentProps: {
        maxlength: 64,
        placeholder: '发布服务的 spring.application.name',
      },
    },
    {
      fieldName: 'sceneCode',
      label: '场景编码',
      component: 'Input',
      rules: 'required',
      componentProps: { maxlength: 128 },
    },
    {
      fieldName: 'sceneName',
      label: '场景名称',
      component: 'Input',
      rules: 'required',
      componentProps: { maxlength: 128 },
    },
    {
      fieldName: 'useYn',
      label: '启用',
      component: 'Switch',
      defaultValue: true,
    },
    {
      fieldName: 'remark',
      label: '说明',
      component: 'Textarea',
      componentProps: { maxlength: 512, rows: 3 },
    },
  ];
}

/** 构造场景绑定表格列。@returns 通道、启停、重试与操作列 */
export function getChannelColumns(): SmartTableColumn[] {
  return [
    { type: 'checkbox', width: 50 },
    {
      field: 'channelId',
      title: '通道',
      minWidth: 230,
      slots: { default: 'table-channel' },
    },
    {
      field: 'templateId',
      title: '消息模板',
      minWidth: 180,
      slots: { default: 'table-template' },
    },
    {
      ...getTableBooleanColumnClass('useYn'),
      field: 'useYn',
      title: '启用',
      width: 90,
    },
    { field: 'maxAttempts', title: '最大尝试次数', width: 120 },
    { field: 'retryIntervalSeconds', title: '重试间隔（秒）', width: 140 },
    {
      field: 'operation',
      title: '操作',
      width: 140,
      fixed: 'right',
      slots: { default: 'table-operation' },
    },
  ];
}

/** 构造通道绑定表单。@param options 通道选项 @param templates 消息模板选项 @returns 通道、模板和重试策略表单 */
export function getChannelFormSchemas(
  options: Ref<NotificationChannelOption[]>,
  templates: Ref<NotificationTemplateOption[]>,
): VbenFormSchema[] {
  return [
    // 表单赋值会过滤未声明字段，隐藏主键必须保留，编辑保存才能更新原记录。
    {
      fieldName: 'id',
      component: 'Input',
      dependencies: { triggerFields: ['id'], resolve: () => ({ show: false }) },
    },
    {
      fieldName: 'channelId',
      label: '通道',
      component: 'Select',
      rules: 'required',
      componentProps: () => ({
        options: options.value,
        style: { width: '100%' },
        showSearch: true,
        optionFilterProp: 'label',
      }),
    },
    {
      fieldName: 'templateId',
      label: '消息模板',
      component: 'Select',
      rules: 'required',
      componentProps: () => ({
        options: templates.value,
        showSearch: true,
        optionFilterProp: 'label',
        style: { width: '100%' },
      }),
    },
    {
      fieldName: 'maxAttempts',
      label: '最大尝试次数',
      component: 'InputNumber',
      defaultValue: 3,
      rules: 'required',
      componentProps: { min: 1, precision: 0 },
    },
    {
      fieldName: 'retryIntervalSeconds',
      label: '重试间隔（秒）',
      component: 'InputNumber',
      defaultValue: 60,
      rules: 'required',
      componentProps: { min: 1, precision: 0 },
    },
    {
      fieldName: 'useYn',
      label: '启用',
      component: 'Switch',
      defaultValue: true,
    },
  ];
}
