import type FcDesigner from '@form-create/antd-designer';
import type { Config } from '@form-create/antd-designer';

import type { SmartFormDefinition } from '../smart-form-renderer/types';

/** 通用表单设计器属性；业务方通过 config 控制组件和功能范围。 */
export interface SmartFormDesignerProps {
  definition?: SmartFormDefinition;
  config?: Config;
  height?: number | string;
}

/** 设计器初始化后可调用的公开方法。 */
export interface SmartFormDesignerApi {
  /** 导出当前表单定义；初始化前调用会抛出错误。 */
  getDefinition: () => SmartFormDefinition;
  /** 导出包含 rule、option 的 JSON 文本，保留 FormCreate 特殊规则；初始化前抛错。 */
  getJson: () => string;
  /** 加载一份表单定义；初始化前调用会抛出错误。 */
  setDefinition: (definition: SmartFormDefinition) => void;
  /** 恢复 getJson 导出的 JSON；未初始化、JSON 格式或定义结构错误时抛错。 */
  setJson: (json: string) => void;
}

/** 设计器事件，保存由宿主页面负责持久化。 */
export interface SmartFormDesignerEvents {
  ready: [api: SmartFormDesignerApi];
  save: [definition: SmartFormDefinition];
}

/** 第三方设计器实例，仅供封装内部使用。 */
export type FcDesignerInstance = InstanceType<typeof FcDesigner>;

export type { Config as FormDesignerConfig } from '@form-create/antd-designer';
