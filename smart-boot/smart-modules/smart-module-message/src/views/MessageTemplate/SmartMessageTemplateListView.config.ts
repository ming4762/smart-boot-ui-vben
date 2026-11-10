import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  VbenFormSchema,
} from '@vben/common-ui';

import { getTableBooleanColumnClass, z } from '@vben/common-ui';
import { $t as t } from '@vben/locales';
import { isJsonString } from '@vben/utils';

import { getUseYnSelectOptions } from '@smart/common/utils';

import MessageTemplateContentEditor from './components/MessageTemplateContentEditor.vue';

/** 消息模板正文格式，与后端 SmartMessageContentTypeEnum 保持一致。 */
const contentTypeOptions = [
  { label: '纯文本', value: 'TEXT' },
  { label: 'Markdown', value: 'MARKDOWN' },
  { label: 'HTML（富文本）', value: 'HTML' },
];

export enum Permissions {
  delete = 'smart:message:template:delete',
  save = 'smart:message:template:save',
  update = 'smart:message:template:update',
}

/**
 * 配置消息模板列表，展示标题模板原文。
 * @returns 消息模板表格列配置
 */
export const getTableColumns = (): SmartTableColumn[] => {
  return [
    {
      type: 'checkbox',
      width: 60,
      align: 'center',
      fixed: 'left',
    },
    {
      field: 'templateCode',
      title: '{smart.message.template.title.templateCode}',
      fixed: 'left',
      width: 120,
    },
    {
      field: 'templateName',
      title: '{smart.message.template.title.templateName}',
      fixed: 'left',
      width: 120,
    },
    {
      field: 'templateTitle',
      title: '{message.template.title}',
      width: 240,
    },
    {
      field: 'contentType',
      title: '内容格式',
      width: 140,
      formatter: ({ cellValue }) =>
        contentTypeOptions.find((option) => option.value === cellValue)
          ?.label ?? cellValue,
    },
    {
      field: 'useYn',
      ...getTableBooleanColumnClass('useYn'),
      title: '{common.title.useYn}',
      width: 120,
    },
    {
      field: 'createTime',
      title: '{common.table.createTime}',
      width: 165,
      formatter: 'datetime',
      sortable: true,
    },
    {
      field: 'createBy',
      title: '{common.table.createUser}',
      width: 120,
    },
    {
      field: 'updateTime',
      title: '{common.table.updateTime}',
      width: 165,
      formatter: 'datetime',
      sortable: true,
    },
    {
      field: 'updateBy',
      title: '{common.table.updateUser}',
      width: 120,
    },
    {
      title: '{common.table.operation}',
      field: 'operation',
      width: 120,
      fixed: 'right',
      slots: {
        default: 'table-operation',
      },
    },
  ];
};

/**
 * 配置消息模板表单，正文按内容格式选择编辑器，标题保持纯文本。
 * @returns 消息模板表单配置
 */
export const getFormSchemas = (): VbenFormSchema[] => {
  return [
    {
      fieldName: 'id',
      label: '',
      component: 'Input',
      componentProps: {},
      dependencies: {
        triggerFields: ['id'],
        resolve() {
          return {
            show: false,
          };
        },
      },
    },
    {
      fieldName: 'templateCode',
      label: t('smart.message.template.title.templateCode'),
      component: 'Input',
      componentProps: {},
      rules: 'required',
    },
    {
      fieldName: 'templateName',
      label: t('smart.message.template.title.templateName'),
      component: 'Input',
      componentProps: {},
      rules: 'required',
    },
    {
      // 标题保留纯文本和模板占位符，不经过富文本编辑器生成 HTML。
      fieldName: 'templateTitle',
      label: '标题模板',
      component: 'Input',
      componentProps: {
        placeholder: '可选，与正文共用 FreeMarker 模板参数',
      },
      defaultValue: '',
    },
    {
      fieldName: 'contentType',
      label: '内容格式',
      component: 'Select',
      componentProps: {
        options: contentTypeOptions,
        class: 'w-full',
      },
      defaultValue: 'TEXT',
      rules: 'required',
    },
    {
      fieldName: 'templateContent',
      label: t('smart.message.template.title.templateContent'),
      component: MessageTemplateContentEditor,
      modelPropName: 'value',
      dependencies: {
        triggerFields: ['contentType'],
        resolve: ({ values }) => ({
          componentProps: { contentType: values.contentType },
        }),
      },
    },
    {
      fieldName: 'extraData',
      label: t('Extra'),
      component: 'SmartCodeEditor',
      componentProps: {
        language: 'json',
        // class: 'h-[100px]',
        isLint: true,
      },
      rules: z
        .string()
        // 扩展数据可不填写，兼容接口回显的 null 和表单未赋值的 undefined。
        .nullish()
        .refine(
          (value) => {
            if (!value) {
              return true;
            }
            return isJsonString(value);
          },
          {
            message: '必须为json字符串',
          },
        ),
    },
  ];
};

export const getSearchFormSchemas = (): SmartSearchFormSchema[] => {
  return [
    {
      fieldName: 'templateCode',
      label: t('smart.message.template.title.templateCode'),
      component: 'Input',
      searchSymbol: 'like',
    },
    {
      fieldName: 'templateName',
      label: t('smart.message.template.title.templateName'),
      component: 'Input',
      searchSymbol: 'like',
    },
    {
      fieldName: 'useYn',
      label: t('common.title.useYn'),
      component: 'Select',
      componentProps: {
        options: getUseYnSelectOptions(),
        class: 'w-[100px]',
      },
      defaultValue: 1,
      searchSymbol: '=',
    },
  ];
};
