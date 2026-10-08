import type { VNode } from 'vue';

import type { VbenFormProps } from '@vben-core/form-ui';

/** 搜索表单与新增编辑表单共享的插槽配置。 */
type SmartTableFormSlots =
  | Record<string, (data: any) => VNode | VNode[]>
  | string[];

/** 搜索表单与新增编辑表单共享的基础配置，不依赖表格聚合属性。 */
interface SmartTableBasicFormConfig extends VbenFormProps {
  class?: string;
  slots?: SmartTableFormSlots;
}

export type { SmartTableBasicFormConfig };
