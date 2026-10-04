import type { VxeGridPropTypes, VxeTableDefines } from 'vxe-table';

/**
 * 搜索参数类型
 */
interface SmartTableAjaxQueryParams<
  D = any,
> extends VxeGridPropTypes.ProxyAjaxQueryParams<D> {
  ajaxParameter?: Record<string, any>;
  searchForm?: Record<string, any>;
  searchFormSymbol?: Record<string, any>;
  searchInfo?: Record<string, any>;
}

interface SmartTableFetchParams {
  filters?: Partial<VxeTableDefines.FilterCheckedParams>[];
  page?: Partial<VxeGridPropTypes.ProxyAjaxQueryPageParams>;
  searchInfo?: Record<string, any>;
  sorts?: Partial<VxeGridPropTypes.ProxyAjaxQuerySortCheckedParams>[];
}

/** 复用完整的 VXE Ajax 生命周期，仅覆盖查询参数并扩展按行加载、启停操作。 */
interface SmartTableProxyAjax<D = any> extends Omit<
  NonNullable<VxeGridPropTypes.ProxyConfig<D>['ajax']>,
  'query'
> {
  /** 加载指定行的完整数据，参数沿用选中行，加载失败时拒绝 Promise。 */
  getById?(params: D): Promise<D>;
  /** 查询数据；接收 SmartTable 整理后的搜索参数，失败时拒绝 Promise。 */
  query?(params: SmartTableAjaxQueryParams<D>, ...args: any[]): Promise<any>;
  /** 更新指定行的启用状态，返回后台结果，失败时拒绝 Promise。 */
  useYn?(rows: D[], useYn: boolean, params?: Record<string, any>): Promise<any>;
}

interface SmartTableProxyConfig<T = any> extends Omit<
  VxeGridPropTypes.ProxyConfig<T>,
  'ajax'
> {
  /** 删除成功后的处理；替代默认查询，返回值忽略，返回 Promise 时等待完成并传播异常。 */
  afterDelete?: (result?: any) => unknown;
  /** 启停成功后的处理；替代默认查询，返回值忽略，返回 Promise 时等待完成并传播异常。 */
  afterUserYn?: (result: any) => unknown;
  ajax?: SmartTableProxyAjax<T>;
}

export type {
  SmartTableAjaxQueryParams,
  SmartTableFetchParams,
  SmartTableProxyAjax,
  SmartTableProxyConfig,
};
