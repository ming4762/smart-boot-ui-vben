<script
  setup
  lang="ts"
  generic="T extends Record<string, any> = Record<string, any>"
>
import type { VxePulldownInstance } from 'vxe-pc-ui';
import type { VxeGridInstance } from 'vxe-table';

import type { Ref } from 'vue';

import type { Recordable } from '@vben-core/typings';

import type {
  SmartPulldownTableEvent,
  SmartPulldownTableProps,
} from '../../types/SmartPulldownTable';
import type { SmartTableRenderProps } from '../../types/SmartTableCommonType';

import {
  computed,
  h,
  nextTick,
  onMounted,
  ref,
  unref,
  useAttrs,
  useTemplateRef,
  watch,
} from 'vue';

import { createIconifyIcon } from '@vben-core/icons';

import { VxePulldown } from 'vxe-pc-ui';

import { useSmartTable } from '../../use-smart-table';
import { getComponent } from '../../utils';

/** value 由 defineModel 管理，其余配置沿用下拉表格契约。 */
interface Props extends Omit<SmartPulldownTableProps<T>, 'value'> {}

defineOptions({
  name: 'SmartPulldownTable',
  inheritAttrs: false,
});

const props = withDefaults(defineProps<Props>(), {
  allowClear: true,
  alwaysLoad: false,
  dropdownWidth: 600,
  immediate: true,
  searchIgnoreCase: true,
  showSearch: true,
});
const emit = defineEmits<Omit<SmartPulldownTableEvent<T>, 'update:value'>>();
const modelValue = defineModel<SmartPulldownTableProps<T>['value']>('value');

watch(
  () => props.alwaysLoad,
  (value) => {
    if (!value) {
      return;
    }
    const keyField = props.tableProps?.rowConfig?.keyField;
    if (!keyField) {
      console.error(
        'alwaysLoad为true时，tableProps.rowConfig.keyField不能为空',
      );
    }
  },
  {
    immediate: true,
  },
);

const attrs = useAttrs();

const pulldownRef = useTemplateRef<VxePulldownInstance>('pulldownRef');

const dataLoadingRef = ref<boolean>(false);
// 保留行数据的深层响应性；Vue 无法将泛型 UnwrapRef 还原为业务行类型，在此声明数组契约。
const tableDataRef = ref<T[]>([]) as Ref<T[]>;
const searchValueRef = ref<string>('');
// 是否初始化加载
const initLoad = ref<boolean>(false);
// 初始化与展开可能同时发生，共用进行中的请求，避免重复加载和结果覆盖。
let loadPromise: Promise<void> | undefined;
/**
 * 下拉框是否显示
 */
const isVisibleRef = ref(false);
// 选中的行
const selectRowRef = ref<null | T>(null) as Ref<null | T>;

const [SmartTable, tableApi] = useSmartTable<T>({});

const filterOptionFunction =
  props.filterOption ??
  ((searchValue: string, row: T) => {
    if (!searchValue || searchValue.trim().length === 0) {
      return true;
    }
    const searchValueTrim = searchValue.trim();
    let showValue = '';
    if (props.showFunction) {
      showValue = props.showFunction(row);
    } else if (props.showField) {
      showValue = row[props.showField];
    }
    if (
      (props.searchIgnoreCase ? showValue.toUpperCase() : showValue).includes(
        searchValueTrim,
      )
    ) {
      return true;
    }
    const fieldValue: string = row[props.valueField].toString();
    return (
      props.searchIgnoreCase ? fieldValue.toUpperCase() : fieldValue
    ).includes(searchValueTrim);
  });

const computeTableData = computed(() => {
  const tableData = unref(tableDataRef);
  if (tableData.length === 0) {
    return tableData;
  }
  const searchValue = unref(searchValueRef);
  if (!searchValue) {
    return tableData;
  }
  return tableData.filter((item) =>
    filterOptionFunction(
      props.searchIgnoreCase ? searchValue.toUpperCase() : searchValue,
      item,
    ),
  );
});

const computedSelectRowValue = computed(() => {
  const showFieldValue = props.showField;
  if (!props.showFunction && !showFieldValue) {
    throw new Error('未设置showField或showFunction');
  }
  const selectRow = unref(selectRowRef);
  if (!selectRow) {
    return null;
  }
  if (props.showFunction) {
    return props.showFunction(selectRow);
  }
  return selectRow[showFieldValue as never];
});

/**
 * 加载完整候选数据；成功后标记已加载，失败时保留下一次展开重试的机会。
 * @returns 数据加载完成的 Promise；并发调用等待同一次请求
 * @throws api 加载失败时拒绝 Promise，由 Vue 生命周期或事件错误处理接收
 */
const loadTableData = async () => {
  const api = props.api;
  if (!api) {
    return;
  }
  if (!loadPromise) {
    dataLoadingRef.value = true;
    // 延后执行 api，使同步抛错也进入统一的 Promise 清理流程。
    loadPromise = Promise.resolve()
      .then(() => api())
      .then((data) => {
        // 外部 JavaScript 配置可能绕过类型检查，错误响应不能进入数组筛选和选中流程。
        if (!Array.isArray(data)) {
          throw new TypeError('SmartPulldownTable api 必须返回数组');
        }
        tableDataRef.value = data;
        initLoad.value = true;
      })
      .finally(() => {
        dataLoadingRef.value = false;
        loadPromise = undefined;
      });
  }
  await loadPromise;
};

onMounted(async () => {
  if (props.immediate) {
    await loadTableData();
  }
});

/**
 * 下拉容器样式
 */
const computedDropdownContainerStyle = computed(() => {
  const style: Recordable<any> = {
    width: `${props.dropdownWidth}px`,
  };
  const dropdownHeight = props.dropdownHeight;
  if (dropdownHeight) {
    style.height = `${dropdownHeight}px`;
  }
  return style;
});

/**
 * 数据更新后同步当前行；下拉内容尚未挂载时由 initialized 事件补齐。
 * @returns 无返回值
 */
const setCurrentRow = () => {
  nextTick(() => {
    // 下拉表格可能延迟挂载或销毁，稳定 API 在这些阶段不允许访问实例。
    if (!tableApi.isMounted) {
      return;
    }
    const tableInstance: VxeGridInstance<T> = tableApi.getGrid();
    const row = unref(selectRowRef);
    if (row) {
      tableInstance.setCurrentRow(row);
    } else {
      tableInstance.clearCurrentRow();
    }
  });
};

watch(
  [modelValue, tableDataRef, () => props.valueField],
  ([value, data, valueField]) => {
    // 0 和空字符串是合法值；未匹配时清空显示，但不修改业务绑定值。
    selectRowRef.value =
      value === null || value === undefined
        ? null
        : (data.find((item) => {
            const rowValue = item[valueField];
            return (
              rowValue !== null &&
              rowValue !== undefined &&
              rowValue.toString() === value.toString()
            );
          }) ?? null);
    setCurrentRow();
  },
  { immediate: true },
);

/**
 * 展开下拉；首次未加载时请求数据，alwaysLoad 为 true 时每次展开刷新。
 * @returns 数据加载及当前行同步安排完成的 Promise
 * @throws api 加载失败时拒绝 Promise，由 Vue 事件错误处理接收
 */
const handleShow = async () => {
  isVisibleRef.value = true;
  unref(pulldownRef)?.showPanel();
  if (props.alwaysLoad || !unref(initLoad)) {
    await loadTableData();
  }
  emit('visibleChange', true);
  setCurrentRow();
};

const handleHide = () => {
  isVisibleRef.value = false;
  searchValueRef.value = '';
  emit('visibleChange', false);
};

const changeValue = (row?: T) => {
  emit('select', row);
  const value = row?.[props.valueField];
  if (Object.is(value, modelValue.value)) {
    return;
  }
  modelValue.value = value;
  emit('change', value);
};

const dropdownTableProps: SmartTableRenderProps<T> = {
  size: 'mini',
  ...props.tableProps,
  onCellClick: ({ row }) => {
    changeValue(row);
    unref(pulldownRef)?.hidePanel();
    handleHide();
  },
  rowConfig: {
    ...props.tableProps?.rowConfig,
    isCurrent: true,
  },
};

/**
 * 搜索框变化触发
 * @param value
 */
const handleSearchChange = (value: string) => {
  searchValueRef.value = value;
  setCurrentRow();
};

const handleUpdateValue = () => {
  changeValue();
  return handleShow();
};

const computedPulldownProps = computed(() => {
  return {
    showPopupShadow: true,
    destroyOnClose: false,
    ...props.pulldownProps,
    transfer: true,
  };
});

const RenderSelect = () => {
  const SelectComponent = getComponent('Select');
  if (!SelectComponent) {
    return null;
  }
  return h(SelectComponent, {
    ...attrs,
    allowClear: props.allowClear,
    class: 'smart-pulldown-select',
    onFocus: handleShow,
    onSearch: handleSearchChange,
    'onUpdate:value': handleUpdateValue,
    open: false,
    searchValue: unref(searchValueRef),
    showSearch: props.showSearch,
    value: unref(computedSelectRowValue),
  });
};

const RenderIcon = createIconifyIcon('ant-design:table-outlined');
</script>

<template>
  <VxePulldown
    ref="pulldownRef"
    v-bind="computedPulldownProps"
    class-name="smart-pullown-container"
    popup-class-name="smart-pullown-table"
    @hide-panel="handleHide"
  >
    <div
      :class="isVisibleRef ? 'smart-pulldown-open' : ''"
      class="smart-pulldown-select-container"
    >
      <div class="select">
        <RenderSelect />
      </div>
      <div class="suffix-icon">
        <span class="anticon" @click="handleShow">
          <RenderIcon />
        </span>
      </div>
    </div>
    <template #dropdown>
      <div :style="computedDropdownContainerStyle">
        <SmartTable
          :data="computeTableData"
          v-bind="dropdownTableProps"
          :loading="dataLoadingRef || props.tableProps?.loading"
          @initialized="setCurrentRow"
        />
      </div>
    </template>
  </VxePulldown>
</template>

<style lang="less">
@suffix-icon-width: 30px;

.smart-pullown-table {
  .smart-table-container {
    padding: 0;
  }

  .ant-input-group-addon {
    cursor: pointer;
  }
}

.smart-pullown-container {
  width: 100%;

  .smart-pulldown-select-container {
    display: flex;
    .smart-pulldown-select {
      width: 100%;
    }
  }

  .select {
    width: calc(100% - @suffix-icon-width);
  }

  .suffix-icon {
    width: @suffix-icon-width;
    border: 1px solid #d9d9d9;
    border-left: 0;
    border-radius: 0 4px 4px 0;
    background-color: rgb(0 0 0 / 2%);
    text-align: center;
    cursor: pointer;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  .ant-select-selector {
    border-top-right-radius: 0 !important;
    border-bottom-right-radius: 0 !important;
  }

  .smart-pulldown-open {
    .ant-select-selection-item {
      color: rgb(0 0 0 / 25%);
    }
  }
}
</style>
