<script setup lang="ts" generic="T extends Record<string, any> = any">
import type { VxeGridInstance, VxeGridProps } from 'vxe-table';

import type { Slots } from 'vue';

import type { SmartAuthType } from '@vben-core/typings';

import type { SmartTableApi } from './smart-table-api';
import type { SmartTableAction } from './types/SmartTableActionType';
import type { SmartTableRenderListeners } from './types/SmartTableEventType';
import type {
  SmartTableContext,
  SmartTableContextHandler,
  SmartTableInnerActionType,
  SmartTableInnerContext,
} from './types/SmartTableInnerType';
import type { SmartTableRenderProps } from './types/SmartTablePropsType';

import {
  computed,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  toRaw,
  unref,
  useAttrs,
  useSlots,
  useTemplateRef,
} from 'vue';

import { useForwardPriorityValues } from '@vben-core/composables';
import {
  buildUUID,
  cn,
  isFunction,
  mergeWithArrayOverride,
  omit,
} from '@vben-core/shared/utils';

import { VxeGrid, VxeUI } from 'vxe-table';

import { useSmartTableAjax } from './hooks/useSmartTableAjax';
import { useSmartTableCheckbox } from './hooks/useSmartTableCheckbox';
import { useSmartTableColumn } from './hooks/useSmartTableColumn';
import { createSmartTableContext } from './hooks/useSmartTableContext';
import { useSmartTableDynamicClassStyle } from './hooks/useSmartTableDynamicClassStyle';
import { useSmartTableLoading } from './hooks/useSmartTableLoading';
import { useSmartTableModalAddEditEdit } from './hooks/useSmartTableModalAddEdit';
import { useSmartTablePagerConfig } from './hooks/useSmartTablePager';
import { useSmartTableRow } from './hooks/useSmartTableRow';
import { useSmartTableSearchForm } from './hooks/useSmartTableSearchForm';
import { useSmartTableToolbar } from './hooks/useSmartTableToolbar';
import { DEFAULT_SETUP_HANDLER } from './init';
import { hasPermission } from './utils';

/** 表格渲染与配置入口；行类型 T 贯穿 props、事件、实例操作，不传 api 时支持直接使用。 */
interface Props extends SmartTableRenderProps<T> {
  api?: SmartTableApi<T>;
}

defineOptions({
  name: 'SmartTable',
});

const props = withDefaults(defineProps<Props>(), {
  api: undefined,
  id: () => buildUUID(),
  size: () => 'small',
  useSearchForm: () => true,
});
const emit = defineEmits<SmartTableRenderListeners<T>>();
const slots = useSlots();
const attrs = useAttrs();
const state = props.api?.useStore();
const forward = useForwardPriorityValues(props, state);

const smartTableContext: SmartTableContext = {} as never;
const getSmartTableContext: SmartTableContextHandler = (): SmartTableContext =>
  smartTableContext;

const t = VxeUI.getI18n;

// table 外层 ref
const wrapRef = useTemplateRef<HTMLElement>('wrapRef');

/**
 * vxe-grid对象实例
 */
const vxeTableInstance = useTemplateRef<VxeGridInstance<T>>('gridRef');
const getVxeTableInstance = () => unref(vxeTableInstance);

// 内部配置通过合并后整体替换，保留泛型配置类型，避免深层 UnwrapRef 改写行类型。
const innerPropsRef = shallowRef<Partial<SmartTableRenderProps<T>>>();
/** 外部传入值优先于 Store，组件默认值兜底，内部交互配置保持最高优先级。 */
const computedTableProps = computed<SmartTableRenderProps<T>>(() => {
  const resolvedProps = mergeWithArrayOverride(
    {},
    omit(toRaw(unref(forward)), ['api']),
    // 仅补齐显式默认值，避免未传入的 Boolean props 被 Vue 转为 false 后覆盖 VXE 默认配置。
    { id: props.id, size: props.size, useSearchForm: props.useSearchForm },
  );
  const tableProps = {
    ...resolvedProps,
    ...unref(innerPropsRef),
  };
  // 默认权限处理器在最终合并后补齐，避免遮蔽 options 中的权限配置。
  if (props.api) {
    tableProps.authConfig = {
      authHandler: hasPermission,
      ...tableProps.authConfig,
    };
  }
  return tableProps;
});
/** 更新尺寸等组件内部交互产生的配置。 */
const setSmartTableProps = (setProps: Partial<SmartTableRenderProps<T>>) => {
  innerPropsRef.value = { ...unref(innerPropsRef), ...setProps };
};

/**
 * 表格插槽
 */
const computedSlots = computed<Slots>(() => {
  const defaultSlotsHandler = DEFAULT_SETUP_HANDLER.defaultSlots;
  if (!defaultSlotsHandler) {
    return slots;
  }
  const defaultSlots = defaultSlotsHandler();
  if (!defaultSlots || Object.keys(defaultSlots).length === 0) {
    return slots;
  }
  return {
    ...defaultSlots,
    ...slots,
  };
});

/**
 * 列动态class style支持
 */
const { computedTableClassStyle } =
  useSmartTableDynamicClassStyle(computedTableProps);

/**
 * 表格加载状态
 */
const { getLoading, setLoading } = useSmartTableLoading(computedTableProps);

// 列调整
const { computedEditRules, computedTableColumns } = useSmartTableColumn(
  computedTableProps,
  t,
);
const { updateRowByIdProxy } = useSmartTableRow(
  computedTableProps,
  getSmartTableContext,
);
// 分页
const { computedPagerConfig, setPagerConfig } =
  useSmartTablePagerConfig(computedTableProps);
// 复选框
const { computeCheckboxTableProps } = useSmartTableCheckbox(
  computedTableProps,
  emit,
  getVxeTableInstance,
);
// 搜索表单
const {
  computedHasSeparator,
  computedSearchFormVisible,
  computedSeparatorBackground,
  computedSeparatorTop,
  getEnableSearchForm,
  getSearchFormParameter,
  SearchForm,
  searchFormApi,
  switchSearchFormVisible,
} = useSmartTableSearchForm(
  computedTableProps,
  getSmartTableContext,
  emit,
  t,
  computedSlots,
);

/**
 * ajax增强
 */
const {
  computedProxyConfig,
  deleteByCheckbox,
  deleteByRow,
  query,
  setUseYnByCheckbox,
  setUseYnByRow,
} = useSmartTableAjax(computedTableProps, getSmartTableContext, emit, t);

const {
  AddEditModal,
  computedHasAddEdit,
  editByCheckbox,
  editByRowModal,
  getAddEditForm,
  getAddEditModal,
  showAddModal,
} = useSmartTableModalAddEditEdit(
  computedTableProps,
  getSmartTableContext,
  emit,
  t,
  computedSlots,
);

const { computedToolbarConfig, getToolbarEvents } = useSmartTableToolbar(
  computedTableProps,
  computedSlots,
  getSmartTableContext,
  emit,
);

/**
 * 表格计算属性
 */
const getSmartTableBindValues = computed<VxeGridProps<T>>(() => {
  return {
    ...omit(attrs, ['class', 'style']),
    ...omit(unref(computedTableProps), ['columns', 'class']),
    editRules: unref(computedEditRules),
    pagerConfig: unref(computedPagerConfig),
    ...unref(computeCheckboxTableProps),
    loading: unref(getLoading),
    proxyConfig: unref(computedProxyConfig),
    toolbarConfig: unref(computedToolbarConfig),
    ...unref(computedTableClassStyle),
    ...unref(getToolbarEvents),
  } as VxeGridProps<T>;
});

const computedTableSlots = computed(() => {
  return {
    ...unref(computedSlots),
  };
});

const tableAction: SmartTableAction<T> = {
  deleteByCheckbox: () => deleteByCheckbox(),
  deleteByRow: (row) => deleteByRow(row),
  editByCheckbox: () => editByCheckbox(),
  editByRowModal: (row, formData) => editByRowModal(row, formData),
  getAddEditForm: () => getAddEditForm(),
  getAddEditModal: () => getAddEditModal(),
  getGrid: () => {
    const instance = getVxeTableInstance();
    if (!instance) {
      throw new Error('Table instance is not found');
    }
    return instance;
  },
  getSearchForm: () => searchFormApi,
  query: (params) => query(params),
  setLoading: (loading: boolean) => setLoading(loading),
  setPagerConfig,
  setUseYnByCheckbox,
  setUseYnByRow,
  showAddModal: (selectData, formData) => showAddModal(selectData, formData),
  switchSearchFormVisible,
  updateRowByIdProxy,
};

const defaultAuthHandler = (code?: SmartAuthType) => {
  if (isFunction(code)) {
    return code();
  }
  return !code;
};

const tableInnerAction: SmartTableInnerActionType = {
  getSearchFormParameter,
  // 每次读取最终权限配置，使 Store 和外部 props 的权限更新保持一致。
  hasPermission: (code) =>
    (unref(computedTableProps).authConfig?.authHandler ?? defaultAuthHandler)(
      code,
    ),
  setSmartTableProps,
};

const tableInnerContext: SmartTableInnerContext = {
  computedSearchFormVisible,
  tableLoading: getLoading,
};

/**
 * 搜索栏显示隐藏，表格高度不会自动计算，不确定是什么原因
 * 动态调整表格容器高度，让表格再次计算高度
 */
const computedStyle = computed(() => {
  if (
    unref(computedSearchFormVisible) ||
    !unref(computedTableProps).useSearchForm
  ) {
    return {};
  }
  return {
    height: 'calc(100% - 1px)',
  };
});

Object.assign(smartTableContext, {
  ...tableAction,
  getBindValues: computedTableProps,
  id: unref(computedTableProps).id as string,
  t,
  tableInnerAction,
  tableInnerContext,
  wrapRef,
});

createSmartTableContext(smartTableContext);

onMounted(() => {
  // 先连接 API，再通知外部，确保初始化回调可以立即调用实例操作。
  props.api?.mount(tableAction);
  emit('register', tableAction);
  emit('initialized');
});

onBeforeUnmount(() => {
  props.api?.unmounted();
});

defineExpose({
  ...tableAction,
});
</script>

<template>
  <div
    :style="computedStyle"
    :class="cn('smart-table bg-background h-full', computedTableProps.class)"
  >
    <VxeGrid
      ref="gridRef"
      v-bind="getSmartTableBindValues"
      :columns="computedTableColumns"
    >
      <template
        v-for="(slotFunction, slotName) in computedTableSlots"
        :key="slotName"
        #[slotName]="slotProps"
      >
        <component :is="slotFunction" v-bind="slotProps" />
      </template>
      <template #form>
        <div
          v-if="getEnableSearchForm"
          v-show="computedSearchFormVisible"
          class="overflow-hidden"
        >
          <div
            v-if="computedHasSeparator && !computedSeparatorTop"
            :style="{
              ...(computedSeparatorBackground
                ? { backgroundColor: computedSeparatorBackground }
                : undefined),
            }"
            class="bg-background-deep h-[5px]"
          ></div>
          <slot name="form">
            <SearchForm class="px-[5px] pt-2" />
          </slot>
          <div
            v-if="computedHasSeparator && computedSeparatorTop"
            :style="{
              ...(computedSeparatorBackground
                ? { backgroundColor: computedSeparatorBackground }
                : undefined),
            }"
            class="bg-background-deep h-[5px]"
          ></div>
        </div>
      </template>
    </VxeGrid>
    <!--  添加修改表单  -->
    <AddEditModal v-if="computedHasAddEdit" />
  </div>
</template>

<style lang="less" scoped></style>
