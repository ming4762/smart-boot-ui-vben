import type { VxeGridPropTypes } from 'vxe-table';

import type { Ref } from 'vue';

import type { SmartTableAction } from './types/SmartTableActionType';
import type { SmartTableFetchParams } from './types/SmartTableAjaxType';
import type { SmartTableProps } from './types/SmartTablePropsType';

import { Store, useStore } from '@vben-core/shared/store';
import {
  bindMethods,
  isFunction,
  mergeWithArrayOverride,
} from '@vben-core/shared/utils';

/** 表格配置与稳定操作入口；行类型 T 贯穿配置、操作和 Grid 实例。 */
class SmartTableApi<T = any> implements SmartTableAction<T> {
  /** 是否已连接表格组件，供外部判断实例操作的可用性。 */
  isMounted = false;

  public state: null | SmartTableProps<T> = null;

  public store: Store<SmartTableProps<T>>;

  private smartTableAction: null | SmartTableAction<T> = null;

  /**
   * 创建表格配置 Store 并绑定公开方法，保证解构后的方法仍访问当前实例。
   * @param options 表格初始配置
   */
  constructor(options: SmartTableProps<T> = {}) {
    this.store = new Store<SmartTableProps<T>>({
      ...options,
    });

    this.store.subscribe((state) => {
      this.state = state;
    });

    this.state = this.store.state;
    bindMethods(this);
  }

  /**
   * 删除当前勾选行。
   * @returns 删除操作的结果
   * @throws 未挂载或操作失败时拒绝 Promise
   */
  public async deleteByCheckbox(): Promise<boolean> {
    return this.getMountedAction().deleteByCheckbox();
  }

  /**
   * 删除指定行。
   * @param row 单行或多行数据
   * @returns 删除操作的结果
   * @throws 未挂载或操作失败时拒绝 Promise
   */
  public async deleteByRow(row: T | T[]): Promise<boolean> {
    return this.getMountedAction().deleteByRow(row);
  }

  /**
   * 编辑当前勾选行。
   * @returns 是否通过选中行校验，或异步编辑操作的结果
   * @throws 未挂载或操作失败时抛出错误，异步操作失败时拒绝 Promise
   */
  public editByCheckbox(): boolean | Promise<boolean> {
    return this.getMountedAction().editByCheckbox();
  }

  /**
   * 打开指定行的编辑弹窗。
   * @param row 待编辑的行
   * @param formData 额外表单数据
   * @returns 编辑操作的结果
   * @throws 未挂载或操作失败时抛出错误，异步操作失败时拒绝 Promise
   */
  public editByRowModal(
    row: T,
    formData?: Record<string, any>,
  ): boolean | Promise<boolean> {
    return this.getMountedAction().editByRowModal(row, formData);
  }

  /**
   * 获取新增编辑表单 API。
   * @returns 表单 API；表单尚未创建时返回 null
   * @throws 未挂载时抛出错误
   */
  public getAddEditForm(): ReturnType<SmartTableAction<T>['getAddEditForm']> {
    return this.getMountedAction().getAddEditForm();
  }

  /**
   * 获取新增编辑弹窗 API。
   * @returns 当前弹窗 API
   * @throws 未挂载时抛出错误
   */
  public getAddEditModal(): ReturnType<SmartTableAction<T>['getAddEditModal']> {
    return this.getMountedAction().getAddEditModal();
  }

  /**
   * 获取当前 VXE 表格实例。
   * @returns 已挂载的表格实例
   * @throws 未挂载或实例不可用时抛出错误
   */
  public getGrid(): ReturnType<SmartTableAction<T>['getGrid']> {
    return this.getMountedAction().getGrid();
  }

  /**
   * 获取搜索表单 API。
   * @returns 当前搜索表单 API
   * @throws 未挂载时抛出错误
   */
  public getSearchForm(): ReturnType<SmartTableAction<T>['getSearchForm']> {
    return this.getMountedAction().getSearchForm();
  }

  /**
   * 连接已挂载的表格操作，不替换公开方法。
   * @param tableAction 当前组件提供的操作
   * @returns 无返回值
   * @throws 表格实例不可用时抛出错误
   */
  public mount(tableAction: SmartTableAction<T>): void {
    if (!this.isMounted && tableAction.getGrid()) {
      this.smartTableAction = tableAction;
      this.isMounted = true;
    }
  }

  /**
   * 查询表格数据。
   * @param params 额外查询参数
   * @returns 查询操作完成后的 Promise
   * @throws 未挂载或底层操作抛出异常时拒绝 Promise
   */
  public async query(params?: SmartTableFetchParams): Promise<void> {
    return this.getMountedAction().query(params);
  }

  /**
   * 更新当前表格的加载状态。
   * @param loading 是否处于加载中
   * @returns 无返回值
   * @throws 未挂载时抛出错误
   */
  public setLoading(loading: boolean): void {
    this.getMountedAction().setLoading(loading);
  }

  /**
   * 更新当前表格的分页配置。
   * @param pagerConfig 分页配置补丁
   * @returns 无返回值
   * @throws 未挂载时抛出错误
   */
  public setPagerConfig(
    pagerConfig: Partial<VxeGridPropTypes.PagerConfig>,
  ): void {
    this.getMountedAction().setPagerConfig(pagerConfig);
  }

  /**
   * 合并表格配置，允许在组件挂载前调用。
   * @param stateOrFn 配置补丁或根据当前配置生成补丁的函数
   * @returns 无返回值
   * @throws 补丁函数抛出异常时向调用方传播
   */
  public setState(
    stateOrFn:
      | ((prev: SmartTableProps<T>) => Partial<SmartTableProps<T>>)
      | Partial<SmartTableProps<T>>,
  ): void {
    if (isFunction(stateOrFn)) {
      this.store.setState((prev) => {
        return mergeWithArrayOverride(stateOrFn(prev), prev);
      });
    } else {
      this.store.setState((prev) => mergeWithArrayOverride(stateOrFn, prev));
    }
  }

  /**
   * 更新勾选行的启用状态。
   * @param useYn 是否启用
   * @param params 额外操作参数
   * @returns 操作结果
   * @throws 未挂载或操作失败时拒绝 Promise
   */
  public async setUseYnByCheckbox(
    useYn: boolean,
    params?: Record<string, any>,
  ): Promise<boolean> {
    return this.getMountedAction().setUseYnByCheckbox(useYn, params);
  }

  /**
   * 更新指定行的启用状态。
   * @param row 单行或多行数据
   * @param useYn 是否启用
   * @param params 额外操作参数
   * @returns 操作结果
   * @throws 未挂载或操作失败时拒绝 Promise
   */
  public async setUseYnByRow(
    row: T | T[],
    useYn: boolean,
    params?: Record<string, any>,
  ): Promise<boolean> {
    return this.getMountedAction().setUseYnByRow(row, useYn, params);
  }

  /**
   * 打开新增弹窗并等待表单初始化。
   * @param selectData 关联的选中数据
   * @param formData 初始表单数据
   * @returns 初始化完成返回 true，取消或校验失败返回 false
   * @throws 未挂载、配置无效或初始化失败时拒绝 Promise
   */
  public async showAddModal(
    selectData?: T,
    formData?: Record<string, any>,
  ): Promise<boolean> {
    return this.getMountedAction().showAddModal(selectData, formData);
  }

  /**
   * 设置搜索表单可见性，未传参数时切换当前状态。
   * @param visible 目标可见性
   * @returns 无返回值
   * @throws 未挂载时抛出错误
   */
  public switchSearchFormVisible(visible?: boolean): void {
    this.getMountedAction().switchSearchFormVisible(visible);
  }

  /**
   * 断开组件操作引用，避免公开方法继续访问已卸载的组件。
   * @returns 无返回值
   */
  public unmounted(): void {
    this.isMounted = false;
    this.smartTableAction = null;
  }

  /**
   * 从后台刷新指定 ID 的行数据。
   * @param id 单个或多个行 ID
   * @returns 单行结果或各行 ID 对应的更新结果
   * @throws 未挂载、配置无效或操作失败时拒绝 Promise
   */
  public async updateRowByIdProxy(
    id: Array<number | string> | number | string,
  ): Promise<boolean | Record<number | string, boolean>> {
    return this.getMountedAction().updateRowByIdProxy(id);
  }

  /**
   * 在组件作用域中订阅配置 Store，可选择需要的状态片段。
   * @param selector 状态选择函数，省略时订阅完整配置
   * @returns 所选状态的只读响应式引用
   * @throws 状态选择函数抛出异常时向调用方传播
   */
  public useStore<S = NoInfer<SmartTableProps<T>>>(
    selector?: (state: NoInfer<SmartTableProps<T>>) => S,
  ): Readonly<Ref<S>> {
    return useStore(this.store, selector);
  }

  /** 实例操作必须显式检查生命周期，不能沿用上一次挂载的闭包。 */
  private getMountedAction(): SmartTableAction<T> {
    if (!this.isMounted || !this.smartTableAction) {
      throw new Error('SmartTable 尚未挂载或已卸载');
    }
    return this.smartTableAction;
  }
}

export { SmartTableApi };
