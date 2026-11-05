import type { Api, Options, Rule } from '@form-create/antdv-next';

/** 设计器和渲染器共用的表单定义，不包含用户填写数据。 */
export interface SmartFormDefinition {
  rule: Rule[];
  option: Options;
}

/** 表单填写数据；明细数据使用对象数组。 */
export type SmartFormData = Record<string, any>;

/** 通用表单渲染器属性。 */
export interface SmartFormRendererProps {
  definition: SmartFormDefinition;
  readonly?: boolean;
}

/** 渲染器初始化后可调用的公开方法。 */
export interface SmartFormRendererApi {
  /** 获取当前填写数据。 */
  getData: () => SmartFormData;
  /** 校验表单；不通过时拒绝 Promise，返回原始校验错误。 */
  validate: () => Promise<void>;
}

/** 渲染器事件；ready 之后可调用组件实例方法。 */
export interface SmartFormRendererEvents {
  ready: [api: SmartFormRendererApi];
  change: [data: SmartFormData];
}

export type { Api as FormCreateApi, Options as FormOptions, Rule as FormRule };
