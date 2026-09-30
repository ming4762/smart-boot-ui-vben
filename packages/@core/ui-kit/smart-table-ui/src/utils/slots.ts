import type { Slot, Slots } from 'vue';

import type { SmartTableBasicFormConfig } from '../types/SmartTableCommonType';

import { getFormFieldSchemas } from '@vben-core/form-ui';
import { isString } from '@vben-core/shared/utils';

/**
 * 获取表单的 slots
 * @param formConfig
 * @param slots
 */
const getFormSlots = (
  slots: Slots,
  formConfig?: SmartTableBasicFormConfig,
): Record<string, Slot | undefined> => {
  if (!formConfig) {
    return {};
  }
  const configFormSlots = formConfig?.slots;
  const formSlots: Record<string, Slot | undefined> = {};

  if (configFormSlots) {
    if (Array.isArray(configFormSlots)) {
      configFormSlots.forEach((item) => {
        formSlots[item] = slots[item];
      });
    } else {
      for (const key of Object.keys(configFormSlots)) {
        const value = configFormSlots[key];
        if (!value) {
          continue;
        }
        formSlots[key] = isString(value) ? slots[key] : (value as never);
      }
    }
  }

  // 处理 column slots
  const columnSlots: Record<string, Slot | undefined> = {};
  // 分组本身没有 slot，需要展开 children 后再收集字段插槽。
  const fieldSchemaList = getFormFieldSchemas(formConfig.schema ?? []);
  fieldSchemaList
    .map((item) => item.slot)
    .filter((item): item is string => item !== undefined)
    .forEach((item) => {
      columnSlots[item] = slots[item];
    });
  const result = {
    ...formSlots,
    ...columnSlots,
  };
  if (
    Object.keys(formSlots).length + Object.keys(columnSlots).length >
    Object.keys(result).length
  ) {
    throw new Error('表单插槽命名重复');
  }
  return result;
};

export { getFormSlots };
