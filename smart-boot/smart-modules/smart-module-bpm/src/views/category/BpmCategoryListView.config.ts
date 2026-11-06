import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  SmartTableToolbarConfig,
  VbenFormSchema,
} from '@vben/common-ui';

import type { BpmCategory, BpmId } from '../../types/bpm';

import { $t } from '@vben/locales';

import { BPM_PERMISSIONS } from '../../permissions';

/** 父分类树节点保留原始 ID 值，供 TreeSelect 展示层级并提交父分类。 */
interface ParentCategoryNode {
  title: string;
  value: BpmId;
  children: ParentCategoryNode[];
}

/** 分类权限沿用后端权限码，避免页面另建一套权限定义。 */
export const Permission = BPM_PERMISSIONS.category;

/**
 * 创建分类树表列配置，沿用项目列表的选择列和操作插槽。
 * @returns 树节点、业务字段及固定操作列
 */
export function getTableColumns(): SmartTableColumn<BpmCategory>[] {
  return [
    { type: 'checkbox', width: 60, align: 'center', fixed: 'left' },
    {
      field: 'categoryName',
      title: '{bpm.categoryPage.name}',
      minWidth: 220,
      treeNode: true,
    },
    { field: 'categoryCode', title: '{bpm.categoryPage.code}', minWidth: 160 },
    { field: 'seq', title: '{bpm.categoryPage.seq}', width: 90 },
    { field: 'remark', title: '{bpm.categoryPage.remark}', minWidth: 160 },
    {
      field: 'id',
      title: '{bpm.categoryPage.actions}',
      fixed: 'right',
      width: 240,
      slots: { default: 'table-option' },
    },
  ];
}

/**
 * 创建标准工具栏，新增/编辑/删除由 SmartTable 执行，不另建按钮和弹窗流程。
 * @returns 带权限约束的操作按钮及刷新、列设置、缩放、尺寸工具
 */
export function getToolbarConfig(): SmartTableToolbarConfig {
  return {
    zoom: true,
    refresh: true,
    custom: true,
    sizeSetting: true,
    buttons: [
      {
        code: 'ModalAdd',
        auth: Permission.save,
      },
      {
        code: 'ModalEdit',
        auth: Permission.update,
      },
      {
        code: 'delete',
        auth: Permission.delete,
      },
    ],
  };
}

/**
 * 创建分类编辑表单配置。
 * @param parentOptions 已由页面排除自身及后代的候选父分类，保留接口 ID 类型
 * @returns 当前语言下的字段及控件配置；父级合法性仍由后端校验
 */
export function getFormSchemas(
  parentOptions: readonly BpmCategory[],
): VbenFormSchema[] {
  // 候选列表已排除当前分类及其后代；按父子关系建树，提交时保留接口 ID 类型。
  const nodes = new Map<string, ParentCategoryNode>(
    parentOptions.map((row) => [
      String(row.id),
      {
        title: `${row.categoryName} (${row.categoryCode})`,
        value: row.id,
        children: [],
      },
    ]),
  );
  const root: ParentCategoryNode = {
    title: $t('bpm.categoryPage.root'),
    value: 0,
    children: [],
  };
  for (const row of parentOptions) {
    const node = nodes.get(String(row.id));
    const parent = nodes.get(String(row.parentId)) ?? root;
    if (node) {
      parent.children.push(node);
    }
  }
  return [
    {
      fieldName: 'id',
      label: '',
      component: 'Input',
      dependencies: {
        triggerFields: ['id'],
        resolve: () => ({ show: false }),
      },
    },
    {
      fieldName: 'parentId',
      defaultValue: 0,
      label: $t('bpm.categoryPage.parent'),
      component: 'TreeSelect',
      controlClass: 'w-full',
      componentProps: {
        treeData: [root],
        treeDefaultExpandAll: true,
        showSearch: true,
        treeNodeFilterProp: 'title',
      },
      rules: 'required',
    },
    {
      fieldName: 'categoryCode',
      label: $t('bpm.categoryPage.code'),
      component: 'Input',
      componentProps: { maxlength: 50 },
      rules: 'required',
    },
    {
      fieldName: 'categoryName',
      label: $t('bpm.categoryPage.name'),
      component: 'Input',
      componentProps: { maxlength: 50 },
      rules: 'required',
    },
    {
      fieldName: 'seq',
      defaultValue: 0,
      label: $t('bpm.categoryPage.seq'),
      component: 'InputNumber',
      controlClass: 'w-full',
      componentProps: { min: -2_147_483_648, max: 2_147_483_647, precision: 0 },
      rules: 'required',
    },
    {
      fieldName: 'remark',
      label: $t('bpm.categoryPage.remark'),
      component: 'Textarea',
      componentProps: { maxlength: 255, rows: 3 },
    },
  ];
}

/**
 * 创建分类名称、编码搜索项；完整分类树在页面内进行模糊匹配。
 * @returns SmartTable 搜索表单配置
 */
export function getSearchFormSchemas(): SmartSearchFormSchema[] {
  return [
    {
      fieldName: 'categoryName',
      label: $t('bpm.categoryPage.name'),
      component: 'Input',
    },
    {
      fieldName: 'categoryCode',
      label: $t('bpm.categoryPage.code'),
      component: 'Input',
    },
  ];
}

/**
 * 获取候选父分类，编辑时排除自身及全部后代。
 * @param categories 当前用途的完整分类列表
 * @param id 正在编辑的分类 ID，新增时省略
 * @returns 保留原排序和 ID 类型的候选列表；不抛出业务异常
 */
export function getParentOptions(
  categories: readonly BpmCategory[],
  id?: BpmId,
): BpmCategory[] {
  const byId = new Map(categories.map((row) => [String(row.id), row]));
  return categories.filter((row) => {
    let category: BpmCategory | undefined = row;
    while (category) {
      if (
        id !== null &&
        id !== undefined &&
        String(category.id) === String(id)
      ) {
        return false;
      }
      category = byId.get(String(category.parentId));
    }
    return true;
  });
}
