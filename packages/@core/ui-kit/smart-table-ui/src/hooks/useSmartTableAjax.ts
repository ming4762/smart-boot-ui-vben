import type { VxeGridPropTypes } from 'vxe-table';

import type { ComputedRef } from 'vue';

import type {
  SmartTableAjaxQueryParams,
  SmartTableFetchParams,
  SmartTableProxyAjax,
} from '../types/SmartTableAjaxType';
import type { SmartTableEmit } from '../types/SmartTableEventType';
import type { SmartTableContextHandler } from '../types/SmartTableInnerType';
import type { SmartTableRenderProps } from '../types/SmartTablePropsType';

import { computed, h, nextTick, unref } from 'vue';

import { merge } from '@vben-core/shared/utils';

import {
  confirmIcon,
  confirmModal,
  successMessage,
  warningMessage,
} from '../utils';

/**
 * 创建表格代理查询、删除及启停操作。
 * @param tableProps 响应式表格配置
 * @param getSmartTableContext 获取当前表格上下文
 * @param emit 表格事件分发函数
 * @param t 国际化函数
 * @returns 代理配置及异步操作方法
 * @throws 返回的操作在配置缺失或请求失败时拒绝 Promise
 */
const useSmartTableAjax = (
  tableProps: ComputedRef<SmartTableRenderProps>,
  getSmartTableContext: SmartTableContextHandler,
  emit: SmartTableEmit,
  t: (args: string) => string,
) => {
  let initQuery = false;
  // 是否自动加载，这么做的目的
  const computedProxyConfig = computed(() => {
    const { proxyConfig, sortConfig, useSearchForm } = unref(tableProps);
    if (!proxyConfig) {
      return undefined;
    }
    const ajax: SmartTableProxyAjax = proxyConfig.ajax || {};
    let queryAjax: SmartTableProxyAjax = {};

    if (ajax.query) {
      queryAjax = {
        query: async (params: SmartTableAjaxQueryParams, ...args: any[]) => {
          const { $grid, filters, form, page, sort, sorts } =
            params as VxeGridPropTypes.ProxyAjaxQueryParams;
          let fetchParams: SmartTableFetchParams = {};
          if (args && args.length > 0) {
            fetchParams = args[0];
          }
          const searchParameter: SmartTableAjaxQueryParams = merge(
            {
              $grid,
              filters,
              form,
              page,
              sort,
              sorts,
            },
            fetchParams,
          ) as SmartTableAjaxQueryParams;
          let ajaxParameter: Record<string, any> = {
            ...form,
            ...page,
          };
          // 处理排序
          if (sorts.length > 0 && sortConfig?.remote === true) {
            const sortNameList: string[] = [];
            const sortOrderList: string[] = [];
            for (const item of sorts) {
              sortNameList.push(item.field);
              sortOrderList.push(item.order);
            }
            ajaxParameter.sortName = sortNameList.join(',');
            ajaxParameter.sortOrder = sortOrderList.join(',');
          }
          const getSearchFormParameter =
            getSmartTableContext().tableInnerAction.getSearchFormParameter;
          const {
            noSymbolForm,
            searchForm,
            searchSymbolForm,
            searchWithSymbol,
          } = (await getSearchFormParameter()) || {};
          if (useSearchForm) {
            if (searchWithSymbol) {
              // 处理搜索符号
              searchParameter.searchFormSymbol = searchSymbolForm;
              Object.assign(
                ajaxParameter,
                {
                  parameter: searchSymbolForm,
                },
                noSymbolForm,
              );
            } else {
              Object.assign(ajaxParameter, searchForm);
            }
            searchParameter.searchForm = searchForm;
          }
          delete ajaxParameter.total;
          ajaxParameter = merge(ajaxParameter, searchParameter.searchInfo);
          // 添加额外的查询条件
          searchParameter.ajaxParameter = ajaxParameter;
          const result = await ajax.query?.(searchParameter);
          // 标记已经初始化
          if (!initQuery) {
            initQuery = true;
          }
          return result;
        },
        querySuccess(params) {
          if (ajax.querySuccess) {
            ajax.querySuccess(params);
          }
          // 查询成功通知安排在视图更新后执行，不阻塞 VXE 的同步生命周期回调。
          void nextTick(() => {
            emit('proxy-query', params);
          });
        },
      };
    }
    const sort = sortConfig?.remote === true;
    return {
      response: {
        result: 'rows',
        total: 'total',
      },
      // autoLoad: false,
      sort,
      ...proxyConfig,
      ajax: {
        ...ajax,
        ...queryAjax,
      },
    };
  });

  /**
   * 等待代理查询结束，并将 VXE 返回的失败状态转换为异常。
   * @param params 额外查询参数
   * @returns 查询完成后结束
   * @throws 代理查询抛出异常或返回失败状态时拒绝 Promise
   */
  const query = async (params?: SmartTableFetchParams) => {
    const { getGrid, setLoading } = getSmartTableContext();
    try {
      setLoading(true);
      const code = initQuery ? 'query' : 'initial';
      const result = await getGrid().commitProxy(code, params);
      // VXE 会捕获请求异常并返回失败状态，必须显式检查，避免刷新失败仍报告操作成功。
      if (result?.status === false) {
        throw new Error('SmartTable 查询失败');
      }
    } finally {
      setLoading(false);
    }
  };

  /**
   * 确认后执行一次操作，将弹窗关闭和异步操作结果统一返回给调用方。
   * @param options 确认弹窗的展示配置
   * @param operation 请求及后续刷新流程
   * @returns 未确认就取消或关闭时返回 false，操作全部完成时返回 true
   * @throws 创建弹窗、请求或后续处理失败时拒绝 Promise
   */
  const confirmOperation = (
    options: Record<string, any>,
    operation: () => Promise<void>,
  ): Promise<boolean> => {
    return new Promise<boolean>((resolve, reject) => {
      let handled = false;
      /** 未确认时结束操作；确认后保留请求及刷新流程的最终结果。 */
      const cancel = () => {
        if (!handled) {
          handled = true;
          resolve(false);
        }
      };
      confirmModal({
        ...options,
        afterClose: cancel,
        onCancel: cancel,
        onOk: async () => {
          // 确认后关闭弹窗不能取消已发出的请求，重复确认也不能重复执行操作。
          if (handled) {
            return;
          }
          handled = true;
          try {
            await operation();
            resolve(true);
          } catch (error) {
            // 错误通过 API Promise 传播；结束弹窗回调以关闭弹窗，避免重试已结束的调用。
            reject(error);
          }
        },
      });
    });
  };

  /**
   * 执行删除操作
   * @param rows 需要删除的行
   * @returns 取消或无数据时返回 false，请求及后续处理完成时返回 true
   * @throws 删除配置缺失、请求或后续处理失败时拒绝 Promise
   */
  const doDelete = async (rows: any[]): Promise<boolean> => {
    const proxyConfig = unref(tableProps).proxyConfig;
    const deleteMethod = proxyConfig?.ajax?.delete;
    if (!deleteMethod) {
      throw new Error('proxyConfig.ajax.delete未配置，无法删除');
    }
    if (rows.length === 0) {
      return false;
    }
    const { getGrid } = getSmartTableContext();
    return confirmOperation(
      {
        content: t('smartTable.message.deleteConfirm'),
        icon: h(confirmIcon, { class: ['anticon'] }),
        title: t('smartTable.message.confirm'),
      },
      async () => {
        const result = await deleteMethod({
          $table: getGrid() as any,
          $grid: getGrid(),
          $gantt: null,
          body: {
            removeRecords: rows,
          },
        });
        successMessage(t('smartTable.message.deleteSuccess'));
        emit('proxyDelete', { status: true });
        // 删除响应属于回调数据，不能作为 query 的额外查询参数传入。
        await (proxyConfig?.afterDelete
          ? proxyConfig.afterDelete(result)
          : query());
      },
    );
  };

  /**
   * 根据checkbox选中删除
   */
  const deleteByCheckbox = async (): Promise<boolean> => {
    const { getGrid } = getSmartTableContext();
    const tableInstance = getGrid();
    if (!tableInstance) {
      return false;
    }
    const rows = tableInstance.getCheckboxRecords(false);
    if (rows.length === 0) {
      warningMessage(t('smartTable.message.deleteChoose'));
      return false;
    }
    return doDelete(rows);
  };

  /**
   * 删除单行或多行数据。
   * @param row 待删除的单行或行数组
   * @returns 是否完成删除及后续处理
   * @throws 删除配置缺失、请求或后续处理失败时拒绝 Promise
   */
  const deleteByRow = (row: any): Promise<boolean> => {
    if (Array.isArray(row)) {
      return doDelete(row);
    }
    return doDelete([row]);
  };

  /**
   * 确认后更新启用状态，并等待自定义回调或默认刷新。
   * @param rows 待更新的行
   * @param useYn 是否启用
   * @param params 额外操作参数
   * @returns 取消或无数据时返回 false，全部完成时返回 true
   * @throws 配置缺失、请求或后续处理失败时拒绝 Promise
   */
  const doSetUseYn = async (
    rows: any[],
    useYn: boolean,
    params?: Record<string, any>,
  ): Promise<boolean> => {
    const proxyConfig = unref(tableProps).proxyConfig;
    // 操作会延迟到确认后执行，绑定原配置对象以保留业务方法中的 this。
    const useYnMethod = proxyConfig?.ajax?.useYn?.bind(proxyConfig.ajax);
    if (!useYnMethod) {
      throw new Error('proxyConfig.ajax.useYn未配置，无法执行启用停用操作');
    }
    if (rows.length === 0) {
      return false;
    }
    return confirmOperation(
      {
        content: useYn
          ? t('smartTable.message.useYnTrueConfirm')
          : t('smartTable.message.useYnFalseConfirm'),
        iconType: 'warning',
      },
      async () => {
        const result = await useYnMethod(rows, useYn, params);
        successMessage(t('smartTable.message.OperationSucceeded'));
        await (proxyConfig?.afterUserYn
          ? proxyConfig.afterUserYn(result)
          : query());
      },
    );
  };

  const setUseYnByCheckbox = async (
    useYn: boolean,
    params?: Record<string, any>,
  ): Promise<boolean> => {
    const { getGrid } = getSmartTableContext();
    const selectRows = getGrid().getCheckboxRecords(false);
    if (selectRows.length === 0) {
      warningMessage(t('smartTable.message.needSelect'));
      return false;
    }
    return doSetUseYn(selectRows, useYn, params);
  };

  /**
   * 更新单行或多行的启用状态，两种调用均透传额外参数。
   * @param row 待更新的单行或行数组
   * @param useYn 是否启用
   * @param params 额外操作参数
   * @returns 取消或无数据时返回 false，操作及后续处理完成时返回 true
   * @throws 配置缺失、请求或后续处理失败时拒绝 Promise
   */
  const setUseYnByRow = (
    row: any,
    useYn: boolean,
    params?: Record<string, any>,
  ) => {
    if (Array.isArray(row)) {
      return doSetUseYn(row, useYn, params);
    }
    return doSetUseYn([row], useYn, params);
  };

  return {
    computedProxyConfig,
    deleteByCheckbox,
    deleteByRow,
    query,
    setUseYnByCheckbox,
    setUseYnByRow,
  };
};

export { useSmartTableAjax };
