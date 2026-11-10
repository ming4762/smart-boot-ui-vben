import type { VxeGridDefines, VxeGridInstance } from 'vxe-table';

import type { ComputedRef } from 'vue';

import type { SmartTableEmit } from '../types/SmartTableEventType';
import type { SmartTableRenderProps } from '../types/SmartTablePropsType';

import { computed, unref } from 'vue';

import { isBoolean } from '@vben-core/shared/utils';

import { defaultCheckboxConfig } from '../defaultConfig';

/**
 * 创建表格复选框配置，支持 Ctrl 切换和 Shift 范围选择。
 * @param tableProps 响应式表格配置
 * @param emit 表格事件分发函数
 * @param getTableInstance 获取当前 VXE 表格实例
 * @returns 响应式复选框配置及点击事件
 * @throws 点击处理在 VXE 选择操作失败时拒绝 Promise
 */
export const useSmartTableCheckbox = (
  tableProps: ComputedRef<SmartTableRenderProps>,
  emit: SmartTableEmit,
  getTableInstance: () => null | undefined | VxeGridInstance,
) => {
  let lastRowIndex: null | number = null;

  /**
   * 处理单元格点击，按顺序完成清空、切换或范围选择。
   * @param params VXE 单元格点击参数
   * @param rowShift 是否支持 Shift 范围选择
   * @param rowCtrl 是否支持 Ctrl 切换选择
   * @returns 选择状态更新完成后结束
   * @throws VXE 选择操作失败时拒绝 Promise
   */
  const handleCellClick = async (
    params: VxeGridDefines.CellClickEventParams,
    rowShift: boolean | undefined,
    rowCtrl: boolean | undefined,
  ) => {
    emit('cellClick', params);

    const gridInstance = getTableInstance();
    if (!gridInstance) {
      return;
    }
    const { $event, row, rowIndex } = params;
    const { ctrlKey, shiftKey } = $event as PointerEvent;
    if (rowCtrl && ctrlKey) {
      // 点击了ctrl
      await gridInstance.toggleCheckboxRow(row);
    } else {
      await gridInstance.clearCheckboxRow();
      await gridInstance.setCheckboxRow(row, true);
    }
    if (rowShift && shiftKey) {
      if (lastRowIndex === null) {
        lastRowIndex = rowIndex;
      } else {
        // 第二次shift点击
        const tableData = gridInstance.getData();
        const indexList = [lastRowIndex, rowIndex];
        indexList.sort((a, b) => a - b);
        const checkboxList: any[] = [];
        for (const [i, tableDatum] of tableData.entries()) {
          if (i >= (indexList[0] as number) && i <= (indexList[1] as number)) {
            checkboxList.push(tableDatum);
          }
        }
        await gridInstance.clearCheckboxRow();
        await gridInstance.setCheckboxRow(checkboxList, true);
      }
    } else {
      lastRowIndex = null;
    }
  };

  const computeCheckboxTableProps = computed(() => {
    const propCheckboxConfig = unref(tableProps).checkboxConfig;
    if (!propCheckboxConfig) {
      return {
        checkboxConfig: undefined,
      };
    }
    const checkboxConfig = isBoolean(propCheckboxConfig)
      ? defaultCheckboxConfig
      : propCheckboxConfig;
    const { rowCtrl, rowShift, rowTrigger } = checkboxConfig;
    if (!rowTrigger) {
      return {
        onCellClick: (params: VxeGridDefines.CellClickEventParams) =>
          emit('cellClick', params),
      };
    }
    if (rowTrigger === 'multiple') {
      return {
        checkboxConfig: {
          ...checkboxConfig,
          trigger: 'row',
        },
        onCellClick: (params: VxeGridDefines.CellClickEventParams) =>
          emit('cellClick', params),
      };
    }
    return {
      checkboxConfig: {
        ...checkboxConfig,
      },
      onCellClick: (params: VxeGridDefines.CellClickEventParams) =>
        handleCellClick(params, rowShift, rowCtrl),
    };
  });

  return {
    computeCheckboxTableProps,
  };
};
