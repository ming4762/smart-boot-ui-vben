import type { ComputedRef, Ref, Slot, Slots } from 'vue';

import type { ExtendedFormApi, VbenFormProps } from '@vben-core/form-ui';

import type { SmartTableEmit } from '../types/SmartTableEventType';
import type {
  SmartAddEditModalCallbackData,
  SmartTableAddEditModalProps,
  SmartTableContextHandler,
} from '../types/SmartTableInnerType';
import type { SmartTableRenderProps } from '../types/SmartTablePropsType';

import { computed, h, unref } from 'vue';

import { useVbenModal } from '@vben-core/popup-ui';
import { isFunction, isString } from '@vben-core/shared/utils';

import SmartTableAddEditModal from '../components/SmartTableAddEditModal.vue';
import { ADD_EDIT_MODAL_DEFAULT_PROPS } from '../const/default-props';
import { warningMessage } from '../utils';
import { getFormSlots } from '../utils/slots';

const SizeMap: { [index: string]: 'default' | 'large' | 'small' } = {
  midum: 'default',
  mini: 'small',
  small: 'small',
  tiny: 'small',
};

const getDefaultFormConfig = (): Partial<VbenFormProps> => {
  return {
    showDefaultActions: false,
  };
};

/**
 * 创建新增、编辑弹窗及操作，协调打开校验、表单初始化和保存后刷新。
 * @param tableProps 最终表格配置
 * @param getSmartTableContext 获取当前表格操作
 * @param emit 表格事件处理器
 * @param t 国际化函数
 * @param slotsRef 表格插槽
 * @returns 弹窗组件、配置状态及新增编辑操作
 * @throws 返回的操作在配置缺失、加载、校验或刷新失败时拒绝 Promise
 */
export const useSmartTableModalAddEditEdit = (
  tableProps: ComputedRef<SmartTableRenderProps>,
  getSmartTableContext: SmartTableContextHandler,
  emit: SmartTableEmit,
  t: (code: string, ...args: string[]) => string,
  slotsRef: Ref<Slots>,
) => {
  let formApi: ExtendedFormApi | null = null;
  // 后发的打开请求优先，避免异步打开前校验完成顺序改变最终打开的行。
  let openRequestId = 0;

  /**
   * 是否有添加修改弹窗
   */
  const computedHasAddEdit = computed(() => {
    return unref(tableProps).addEditConfig !== undefined;
  });

  /**
   * 添加修改弹窗表单计算属性
   */
  const computedAddEditFormProps = computed(() => {
    const { addEditConfig, size: tableSize } = unref(tableProps);
    const formConfig = addEditConfig?.formConfig;
    if (!formConfig) {
      return {};
    }
    const { size } = formConfig;
    const formSize = size || SizeMap[tableSize || ''];
    const props: VbenFormProps = {
      ...getDefaultFormConfig(),
      ...formConfig,
      commonConfig: {
        ...formConfig.commonConfig,
        /** 动态 props 必须用当前表单上下文求值，不能直接展开函数对象。 */
        componentProps: (ctx) => {
          const componentProps = formConfig.commonConfig?.componentProps;
          return {
            allowClear: true,
            size: formSize,
            ...(isFunction(componentProps)
              ? componentProps(ctx)
              : componentProps),
          };
        },
      },
    };
    return props;
  });

  const computeAddEditModalProps = computed<
    SmartTableAddEditModalProps | undefined
  >(() => {
    const { addEditConfig, proxyConfig } = unref(tableProps);
    if (!addEditConfig) {
      return undefined;
    }
    const { afterSave, beforeSave, modalConfig } = addEditConfig;
    const saveFunction = proxyConfig?.ajax?.save;
    return {
      ...ADD_EDIT_MODAL_DEFAULT_PROPS,
      ...modalConfig,
      afterSave:
        afterSave ||
        (async (data) => {
          const { query, updateRowByIdProxy } = getSmartTableContext();
          const { isAdd, updateRecords } = data;
          if (isAdd) {
            await query();
            return true;
          }
          const keyField = unref(tableProps).rowConfig?.keyField;
          if (!keyField) {
            await query();
            return true;
          }
          // const grid = getGrid();
          if (updateRecords.length > 0) {
            // TODO: vxe-table setRow有缺陷，等修复后改为如下方法
            // updateRecords.forEach((item) => {
            //   grid.setRow(item, item);
            // });
            const updateResult = await updateRowByIdProxy(
              updateRecords.map((item) => item[keyField]),
            );
            return typeof updateResult === 'boolean'
              ? updateResult
              : Object.values(updateResult).every(Boolean);
          }
          return true;
        }),
      beforeSave,
      formConfig: unref(computedAddEditFormProps),
      saveFunction,
      t,
    };
  });

  /**
   * 生成弹窗初始化数据，并保留按行加载方法的配置上下文。
   * @param isAdd 是否新增
   * @param selectData 当前选中行
   * @param formData 额外表单数据
   * @returns 弹窗初始化回调数据
   * @throws 编辑时未配置 getById 则抛出异常
   */
  const getCallbackData = (
    isAdd: boolean,
    selectData?: Record<string, any>,
    formData?: Record<string, any>,
  ): SmartAddEditModalCallbackData => {
    const ajax = unref(tableProps)?.proxyConfig?.ajax;
    const getByIdFunction = ajax?.getById?.bind(ajax);
    if (!getByIdFunction && !isAdd) {
      throw new Error('proxyConfig.ajax.getById未设置');
    }
    return {
      formData,
      getFunction: getByIdFunction,
      isAdd,
      selectData,
      validateFunction: unref(tableProps)?.addEditConfig?.afterLoadData,
    };
  };

  /**
   * 添加修改插槽
   */
  const computedAddEditModalFormSlots = computed(() => {
    const slots = unref(slotsRef);

    const { formConfig, modalConfig } = unref(tableProps)?.addEditConfig || {};
    const result = getFormSlots(slots, formConfig);

    // 处理modal slots
    const modalSlots: Record<string, Slot | undefined> = {};
    const configModalSlots = modalConfig?.slots;
    if (configModalSlots) {
      for (const key of Object.keys(configModalSlots)) {
        const value = configModalSlots[key as never];
        const slot = isString(value) ? slots[value] : value;
        if (!slot) {
          console.warn(`smart-table modal slots[${String(value)}]未定义`);
          continue;
        }
        modalSlots[`modelSlot_${key}`] = slot;
      }
    }
    return {
      ...result,
      ...modalSlots,
    };
  });

  /**
   * 创建modal
   */
  const [Modal, modalApi] = useVbenModal({
    connectedComponent: SmartTableAddEditModal,
    draggable: true,
  });

  const AddEditModal = () =>
    h(
      Modal,
      {
        ...unref(computeAddEditModalProps),
        onAfterSaveUpdate: (isAdd: boolean) => {
          emit('afterSaveUpdate', isAdd);
        },
        onRegister: ({ formApi: modalFormApi }: any) => {
          formApi = modalFormApi;
        },
      },
      unref(computedAddEditModalFormSlots),
    );

  /**
   * 校验打开条件，并等待弹窗表单初始化完成。
   * @param isAdd 是否新增
   * @param selectData 原选中行
   * @param formData 额外表单值，覆盖加载数据中的同名字段
   * @returns 初始化完成返回 true，校验失败、关闭或被后续打开取代返回 false
   * @throws 配置缺失、校验或表单初始化失败时拒绝 Promise
   */
  const doOpenModal = async (
    isAdd: boolean,
    selectData?: Record<string, any>,
    formData?: Record<string, any>,
  ): Promise<boolean> => {
    const requestId = ++openRequestId;
    // 校验参数
    const saveUpdateValidate =
      unref(tableProps).addEditConfig?.saveUpdateValidate;
    if (saveUpdateValidate) {
      const realValidateResult = await saveUpdateValidate(
        isAdd,
        selectData,
        formData,
      );
      if (!realValidateResult) {
        return false;
      }
    }
    if (requestId !== openRequestId) {
      return false;
    }
    const data = getCallbackData(isAdd, selectData, formData);
    if (modalApi.store.state.isOpen) {
      await modalApi.close();
      // 尊重关闭前校验，不能在弹窗拒绝关闭时替换当前编辑数据。
      if (modalApi.store.state.isOpen || requestId !== openRequestId) {
        return false;
      }
    }
    const title = isAdd
      ? t('smartTable.title.add')
      : t('smartTable.title.edit');
    modalApi.setState({
      title,
    });
    const ready = await new Promise<boolean>((resolve, reject) => {
      modalApi.setData({
        ...data,
        onInitializeError: reject,
        onInitialized: resolve,
      });
      modalApi.open();
    });
    if (ready && requestId === openRequestId) {
      emit('addEditModalShow', { formData, isAdd, selectData });
      return true;
    }
    return false;
  };

  /**
   * 打开新增弹窗并等待表单初始化。
   * @param selectData 关联的选中数据
   * @param formData 初始表单数据
   * @returns 是否完成打开与初始化
   * @throws 配置缺失、校验或初始化失败时拒绝 Promise
   */
  const showAddModal = (
    selectData?: Record<string, any>,
    formData?: Record<string, any>,
  ) => {
    if (!unref(computedHasAddEdit)) {
      throw new Error('addEditConfig未定义');
    }
    return doOpenModal(true, selectData, formData);
  };

  /** 编辑指定行，等待自定义处理或默认弹窗初始化，并保留取消结果和异常。 */
  const doEdit = async (row: any, formData?: Record<string, any>) => {
    if (!unref(computedHasAddEdit)) {
      throw new Error('addEditConfig未定义');
    }
    const openModalHandler = unref(tableProps).addEditConfig?.openModalHandler;
    if (openModalHandler) {
      return (await openModalHandler(row, formData)) !== false;
    }
    return doOpenModal(false, row, formData);
  };

  /**
   * checkbox选中更新
   */
  const editByCheckbox = () => {
    const { getGrid } = getSmartTableContext();
    const selectRows = getGrid().getCheckboxRecords(false);
    if (selectRows.length !== 1) {
      warningMessage(t('smartTable.message.choseOne'));
      return false;
    }
    const editRow = selectRows[0];
    return doEdit(editRow);
  };

  /**
   * 根据填入的数据更新
   * @param row
   * @param formData
   */
  const editByRowModal = (row: any, formData?: Record<string, any>) => {
    return doEdit(row, formData);
  };

  const getAddEditForm = () => formApi;
  const getAddEditModal = () => modalApi;

  return {
    AddEditModal,
    computedHasAddEdit,
    editByCheckbox,
    editByRowModal,
    getAddEditForm,
    getAddEditModal,
    showAddModal,
  };
};
