import type {
  VxeColumnSlotTypes,
  VxeGridPropTypes,
  VxeTablePropTypes,
} from 'vxe-table';

import type { Component, ComputedRef, VNode } from 'vue';

import type { SmartTableColumn } from '../types/SmartTableColumnType';
import type {
  SmartTableRenderProps,
  SmartTableSize,
} from '../types/SmartTablePropsType';

import { computed, h, unref } from 'vue';

import { isBoolean, isFunction } from '@vben-core/shared/utils';

import { getComponent, getFormSize } from '../utils';

const getComponentProps = (
  params: VxeColumnSlotTypes.DefaultSlotParams,
  column: SmartTableColumn,
): Record<string, any> => {
  const componentProps = column.componentProps;
  return isFunction(componentProps)
    ? componentProps(params)
    : componentProps || {};
};

/**
 * 内置列组件映射；default 仅在 null/undefined 时回退到行值，保留显式假值。
 */
const componentMap: {
  [index: string]: (
    column: SmartTableColumn,
    t: (args: string) => string,
  ) => (params: VxeColumnSlotTypes.DefaultSlotParams) => string | VNode;
} = {
  booleanTag: (column, t) => {
    return (params) => {
      const componentProps = getComponentProps(params, column);
      const defaultValue =
        componentProps?.default ?? params.row[params.column.field];
      if (!isBoolean(defaultValue)) {
        return '';
      }
      const props: Record<string, any> = {
        ...componentProps,
        color: defaultValue ? '#108ee9' : '#f50',
      };
      return h(getComponent('Tag') as Component, props, {
        default: () =>
          defaultValue ? t('smartTable.common.yes') : t('smartTable.common.no'),
      });
    };
  },
  button: (column) => {
    return (params: VxeColumnSlotTypes.DefaultSlotParams) => {
      const ButtonComponent = getComponent('Button');
      if (!ButtonComponent) {
        console.warn('component Button not register');
        return '';
      }
      const props: Record<string, any> = {
        size: params.$table.props.size,
        ...getComponentProps(params, column),
      };
      const defaultValue = props?.default ?? params.row[params.column.field];
      return h(ButtonComponent, props, { default: () => defaultValue });
    };
  },
  switch: (column) => {
    return (params: VxeColumnSlotTypes.DefaultSlotParams) => {
      const props = {
        checked: params.row[params.column.field],
        ...getComponentProps(params, column),
      };
      return h(getComponent('Switch') as Component, props);
    };
  },
  tag: (column) => {
    return (params: VxeColumnSlotTypes.DefaultSlotParams) => {
      const props = getComponentProps(params, column);
      const defaultValue = props?.default ?? params.row[params.column.field];
      return h(getComponent('Tag') as Component, props, {
        default: () => defaultValue,
      });
    };
  },
  useYnTag: (column, t) => {
    return (params) => {
      const componentProps = getComponentProps(params, column);
      const defaultValue =
        componentProps?.default ?? params.row[params.column.field];
      if (!isBoolean(defaultValue)) {
        return '';
      }
      const props: Record<string, any> = {
        ...componentProps,
        color: defaultValue ? '#108ee9' : '#f50',
      };
      return h(getComponent('Tag') as Component, props, {
        default: () =>
          defaultValue
            ? t('smartTable.common.use')
            : t('smartTable.common.noUse'),
      });
    };
  },
  copyText: (column) => {
    return (params) => {
      const value = params.row[params.column.field];
      const props = {
        ...getComponentProps(params, column),
        text: value,
      };

      return h(getComponent('SmartCopyText') as Component, props);
    };
  },
};

/**
 * 转换可编辑列
 * @param columns 待转换的表格列
 * @param tableSize 当前表格尺寸
 * @returns 合并默认尺寸和键盘行为的编辑列配置
 */
const convertEditRender = (
  columns: SmartTableColumn[],
  tableSize?: SmartTableSize,
): SmartTableColumn[] => {
  return columns.map((column) => {
    const { editRender } = column;
    if (!editRender) {
      return column;
    }
    const convertProps: Record<string, any> = { size: getFormSize(tableSize) };
    // 处理尺寸
    const editRenderConvert: Record<string, any> = {};
    // 处理自动聚焦
    const { autofocus, name, props } = editRender;
    if (isBoolean(autofocus) && autofocus) {
      if (name === 'ASelect') {
        editRenderConvert.autofocus = '.ant-select-selection-search-input';
      } else if (name === 'ADatePicker') {
        editRenderConvert.autofocus = '.ant-picker-input input';
      } else {
        editRenderConvert.autofocus = undefined;
      }
    }
    // 处理事件冒泡
    if (editRender.stopEnterBubbling !== false) {
      convertProps.onKeydown = (event: KeyboardEvent) => {
        if (event.key === 'Enter') {
          event.stopPropagation();
        }
      };
    }

    editRenderConvert.props = isFunction(props)
      ? (row: any) => {
          return {
            ...convertProps,
            ...props(row),
          };
        }
      : {
          ...convertProps,
          ...props,
        };
    return {
      ...column,
      editRender: {
        ...editRender,
        ...editRenderConvert,
      },
    };
  });
};

const convertComponent = (
  columns: SmartTableColumn[],
  t: (args: string) => string,
): SmartTableColumn[] => {
  return columns.map((column) => {
    const { component, slots } = column;
    if (!component || slots) {
      return column;
    }
    const defaultSlot = componentMap[component];
    if (!defaultSlot) {
      return column;
    }
    return {
      ...column,
      slots: {
        default: defaultSlot(column, t),
      },
    };
  });
};

/**
 * 转换表格列并合并编辑校验规则。
 * @param tableProps 最终表格配置
 * @param t 国际化函数
 * @returns 响应式列及规则；同字段表格级规则覆盖列级规则
 */
const useSmartTableColumn = (
  tableProps: ComputedRef<SmartTableRenderProps>,
  t: (args: string) => string,
) => {
  const computedTableColumns = computed<VxeGridPropTypes.Column[]>(
    (): VxeGridPropTypes.Column[] => {
      let columns = unref(tableProps).columns || [];
      const tableSize = unref(tableProps).size;
      // 转换组件
      columns = convertComponent(columns, t);
      return convertEditRender(columns, tableSize) as VxeGridPropTypes.Column[];
    },
  );

  /**
   * 收集列级编辑规则；表格级同字段配置优先，显式空数组可关闭该字段的列级规则。
   */
  const computedEditRules = computed<undefined | VxeTablePropTypes.EditRules>(
    () => {
      const rules: VxeTablePropTypes.EditRules = {};
      /** 遍历分组列，保留显式 rules 优先于 required 自动生成规则的行为。 */
      const collectRules = (columns: SmartTableColumn[]) => {
        for (const { children, editRender, field } of columns) {
          if (field && editRender) {
            if (editRender.rules) {
              rules[field] = editRender.rules;
            } else if (editRender.required) {
              rules[field] = [{ content: '请输入', required: true }];
            }
          }
          if (children) {
            collectRules(children);
          }
        }
      };
      const { columns, editRules } = unref(tableProps);
      collectRules(columns || []);
      const mergedRules = { ...rules, ...editRules };
      return Object.keys(mergedRules).length > 0 ? mergedRules : editRules;
    },
  );
  return {
    computedEditRules,
    computedTableColumns,
  };
};

export { useSmartTableColumn };
