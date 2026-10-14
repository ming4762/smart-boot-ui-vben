<script setup lang="ts">
import type { ExtendedFormApi } from '@vben-core/form-ui';

import type {
  SmartAddEditModalCallbackData,
  SmartTableAddEditModalProps,
} from '../types/SmartTableInnerType';

import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  unref,
  useAttrs,
  useSlots,
} from 'vue';

import { useVbenForm } from '@vben-core/form-ui';
import { useVbenModal } from '@vben-core/popup-ui';
import {
  isBoolean,
  isFunction,
  isPromise,
  pick,
} from '@vben-core/shared/utils';

import { errorMessage, successMessage } from '../utils';

interface Props extends SmartTableAddEditModalProps {}

const props = withDefaults(defineProps<Props>(), {});
const emit = defineEmits<{
  afterSaveUpdate: [boolean];
  register: [{ formApi: ExtendedFormApi }];
}>();
const slots = useSlots();

const attrs = useAttrs();

const isAddRef = ref(true);
const isReadyRef = ref(false);
const isSavingRef = ref(false);
// 关闭、重开或卸载都会使旧加载失效，防止旧结果覆盖当前行或清除新请求的 loading。
let openVersion = 0;
let activeData: SmartAddEditModalCallbackData | undefined;

const [From, formApi] = useVbenForm({});

/**
 * 提示尚未由请求层展示的异常，兼容本地 Error 和请求错误对象。
 * @param error 保存或初始化过程中捕获的异常
 * @returns 展示错误提示，已处理的异常不再提示
 */
const showUnprocessedError = (error: unknown): void => {
  const requestError = error as
    | null
    | undefined
    | {
        data?: { message?: unknown };
        isProcessed?: boolean;
        message?: unknown;
        response?: { data?: { message?: unknown } };
      };
  // 请求层提示后仍会拒绝 Promise，弹窗只负责未提示的异常。
  if (requestError?.isProcessed) {
    return;
  }
  const message =
    typeof error === 'string'
      ? error
      : (requestError?.data?.message ??
        requestError?.response?.data?.message ??
        requestError?.message);
  // 未提供有效消息时使用通用提示，避免普通对象被转成 [object Object]。
  errorMessage(
    typeof message === 'string' && message ? message : '操作失败，请稍后再试',
  );
};

/**
 * 获取所有on开头的函数
 */
const computedOnFunction = computed(() => {
  return pick(attrs, (key) => key.startsWith('on'));
});

/**
 * 加载编辑数据，校验后将额外表单值展开到顶层。
 * @param data 弹窗初始化数据
 * @param isCurrent 当前打开是否仍有效
 * @returns 校验和赋值完成返回 true，校验失败或打开已失效返回 false
 * @throws 加载、校验或赋值失败时拒绝 Promise
 */
const loadEditData = async (
  data: SmartAddEditModalCallbackData,
  isCurrent: () => boolean,
) => {
  const { formData, getFunction, isAdd, selectData, validateFunction } = data;
  if (!isFunction(getFunction)) {
    throw new Error('proxyConfig.ajax.getById未定义');
  }
  const editData = await getFunction(selectData);
  if (!isCurrent()) {
    return false;
  }
  if (isFunction(validateFunction)) {
    const result = await validateFunction(editData, selectData);
    if (!isCurrent() || result === false) {
      return false;
    }
  }
  await formApi.setValues({
    ...editData,
    ...formData,
    isAdd,
  });
  return isCurrent();
};

// console.log(unref(computedOnFunction))
const [Modal, modalApi] = useVbenModal<SmartAddEditModalCallbackData>({
  ...unref(computedOnFunction),
  onConfirm: async () => {
    // 加载完成前不可保存，防止快速点击提交空表单或上一条记录。
    if (!unref(isReadyRef) || unref(isSavingRef)) {
      return false;
    }
    const version = openVersion;
    isSavingRef.value = true;
    modalApi.setState({ confirmLoading: true });
    try {
      const { valid } = await formApi.validate();
      if (!valid || version !== openVersion) {
        return false;
      }
      let data = await formApi.getValues();
      if (version !== openVersion) {
        return false;
      }
      // 保存前对参数进行处理
      const beforeSave = props.beforeSave;
      if (beforeSave) {
        if (!isFunction(beforeSave)) {
          throw new Error('参数错误，beforeSave必须是Function');
        }
        const result = beforeSave(data);
        data = isPromise(result) ? await result : result;
      }
      if (version !== openVersion) {
        return false;
      }
      const saveFunction = props.saveFunction;
      if (!saveFunction) {
        throw new Error('proxyConfig.ajax.save未定义，无法执行保存操作');
      }
      const requestData = {
        body: {
          insertRecords: unref(isAddRef) ? [data] : [],
          updateRecords: unref(isAddRef) ? [] : [data],
        },
      };
      const saveResult = await saveFunction(requestData);
      if (version !== openVersion) {
        return false;
      }
      if (props.afterSave) {
        let afterSaveResult = props.afterSave({
          isAdd: unref(isAddRef),
          saveResult,
          ...requestData.body,
        });
        if (isPromise(afterSaveResult)) {
          afterSaveResult = await afterSaveResult;
        }
        if (isBoolean(afterSaveResult) && !afterSaveResult) {
          // 返回结果验证错误，停止执行
          return false;
        }
      }
      if (version !== openVersion) {
        return false;
      }
      emit('afterSaveUpdate', unref(isAddRef));
      successMessage(
        unref(isAddRef)
          ? props.t('smartTable.message.saveSuccess')
          : props.t('smartTable.message.editSuccess'),
      );
      // 关闭弹窗
      await modalApi.close();
    } catch (error) {
      // ModalApi 不等待 onConfirm 的返回值，在此处理未提示的错误并保留表单。
      if (version === openVersion) {
        showUnprocessedError(error);
      }
      return false;
    } finally {
      if (version === openVersion) {
        isSavingRef.value = false;
        modalApi.setState({ confirmLoading: false });
      }
    }
  },
  onOpenChange: async (isOpen) => {
    const version = ++openVersion;
    isReadyRef.value = false;
    isSavingRef.value = false;
    if (!isOpen) {
      activeData?.onInitialized?.(false);
      activeData = undefined;
      modalApi.setState({ confirmLoading: false, loading: false });
      if (attrs.onOpenChange) {
        await (attrs as any).onOpenChange(isOpen);
      }
      return false;
    }
    const data = modalApi.getData();
    activeData = data;
    /** 只允许当前打开流程更新表单和弹窗状态。 */
    const isCurrent = () => version === openVersion;
    modalApi.setState({ loading: true });
    try {
      await nextTick();
      if (!isCurrent()) {
        return false;
      }
      if (!data) {
        throw new Error('系统发生未知错误，弹窗数据不存在');
      }
      const { formData, isAdd } = data;
      await formApi.reset();
      if (!isCurrent()) {
        return false;
      }
      isAddRef.value = isAdd;
      if (isAdd) {
        await formApi.setValues({
          ...formData,
          isAdd,
        });
      } else {
        const ready = await loadEditData(data, isCurrent);
        if (!isCurrent()) {
          return false;
        }
        if (!ready) {
          data.onInitialized?.(false);
          await modalApi.close();
          return false;
        }
      }
      if (!isCurrent()) {
        return false;
      }
      if (attrs.onOpenChange) {
        await (attrs as any).onOpenChange(isOpen);
      }
      if (isCurrent()) {
        isReadyRef.value = true;
        data.onInitialized?.(true);
      }
    } catch (error) {
      if (isCurrent()) {
        if (data?.onInitializeError) {
          data.onInitializeError(error);
        } else {
          showUnprocessedError(error);
        }
        await modalApi.close();
      }
    } finally {
      if (isCurrent()) {
        modalApi.setState({ loading: false });
      }
    }
  },
});

onBeforeUnmount(() => {
  openVersion++;
  activeData?.onInitialized?.(false);
});

const formSlots: string[] = [];
const modalSlots: Record<string, string> = {};
Object.keys(slots).forEach((key) => {
  const value = slots[key];
  if (value) {
    if (key.startsWith('modelSlot_')) {
      modalSlots[key.replace('modelSlot_', '')] = key;
    } else {
      formSlots.push(key);
    }
  }
});

emit('register', {
  formApi,
});
</script>

<template>
  <Modal v-bind="attrs">
    <From v-bind="props.formConfig">
      <template
        v-for="formSlotName in formSlots"
        :key="formSlotName"
        #[formSlotName]="formSlotProps"
      >
        <slot :name="formSlotName" v-bind="formSlotProps"></slot>
      </template>
    </From>
    <template
      v-for="(value, key) in modalSlots"
      :key="key"
      #[key]="modalSlotProps"
    >
      <slot :name="value" v-bind="modalSlotProps" :is-add="isAddRef"></slot>
    </template>
  </Modal>
</template>

<style scoped></style>
