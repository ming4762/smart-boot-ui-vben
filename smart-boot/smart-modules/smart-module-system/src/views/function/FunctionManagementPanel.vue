<script setup lang="ts">
import type { SmartTableActionItem } from '@vben/common-ui';
import type { Recordable } from '@vben/types';

import type { FunctionManagementAdapter } from '../../permission-management/types';

import { nextTick, onMounted, reactive, ref, unref } from 'vue';

import { useAccess } from '@vben/access';
import {
  Language,
  SmartCodeEditor,
  SmartVxeTableAction,
  useSmartTable,
  useVbenDrawer,
} from '@vben/common-ui';
import { $ct as t } from '@vben/locales';
import { listToTree, omit } from '@vben/utils';

import { Radio, RadioGroup, Tag, TreeSelect } from 'antdv-next';

import DataPermissionDrawer from './components/DataPermissionDrawer.vue';
import {
  getAddEditForm,
  getSearchSchemas,
  tableColumns,
} from './FunctionListView.config';
import { useFunctionTreeTransfer } from './hooks/useFunctionTreeTransfer';

/** 可复用管理面板；IAM 提供应用编码和取消信号，独立系统省略应用编码。 */
const props = defineProps<{
  adapter: FunctionManagementAdapter;
  applicationCode?: null | string;
  signal?: AbortSignal;
}>();
const adapter = props.adapter;
const Permission = adapter.permissions;

const { hasAccessByAuth } = useAccess();

const currentRowRef = ref<any>({});

const defaultFunctionTypes = () => {
  return {
    catalogue: {
      value: 'CATALOG',
      label: t('system.views.function.common.catalogue'),
      disabled: false,
    },
    menu: {
      value: 'MENU',
      label: t('system.views.function.common.menu'),
      disabled: false,
    },
    function: {
      value: 'FUNCTION',
      label: t('system.views.function.common.function'),
      disabled: false,
    },
  };
};
const functionTypes: any = reactive(defaultFunctionTypes());
/**
 * 设置不可用类型
 * @param keys
 */
const setTypeDisabled = (keys: Array<string>) => {
  Object.keys(functionTypes).forEach((key) => {
    functionTypes[key].disabled = keys.includes(key);
  });
};

const functionTreeData = ref<Recordable<any>[]>([]);
const loadFunctionTreeData = async () => {
  const functions = await adapter.list({
    parameter: {
      'functionType@in': ['10', '20'],
    },
  });
  functionTreeData.value = functions.filter(
    (item: any) => item.functionType !== 'FUNCTION',
  );
};
onMounted(() => loadFunctionTreeData());

const {
  ExportModal,
  ImportModal,
  exportJson,
  importJson,
  handleExport,
  handleImport,
} = useFunctionTreeTransfer({
  applicationCode: props.applicationCode,
  getSelectedRows: () => tableApi.getGrid()?.getCheckboxRecords(false) ?? [],
  onImported: async () => {
    tableApi.getGrid()?.clearCheckboxRow();
    await Promise.all([tableApi.query(), loadFunctionTreeData()]);
  },
  signal: props.signal,
});

const [DataPermissionDrawerRender, dataPermissionDrawerApi] = useVbenDrawer({
  connectedComponent: DataPermissionDrawer,
});

const [SmartTable, tableApi] = useSmartTable({
  id: adapter.scopeKey,
  columns: tableColumns,
  resizableConfig: {},
  border: true,
  align: 'left',
  height: 'auto',
  useSearchForm: true,
  customConfig: {
    storage: true,
  },
  // 树节点独立勾选，目录勾选不自动选中后代，保证导入目标只有用户明确勾选的一项。
  checkboxConfig: {
    checkStrictly: true,
    rowCtrl: true,
    rowShift: true,
    rowTrigger: 'single',
  },
  searchFormConfig: {
    layout: 'inline',
    actionWrapperClass: 'gap-1',
    compact: true,
    schema: getSearchSchemas(),
    commonConfig: {
      componentProps: {
        style: {
          maxWidth: '150px',
        },
      },
      labelWidth: 90,
      formItemClass: 'pb-2',
    },
    searchWithSymbol: true,
  },
  columnConfig: {
    resizable: true,
    isHover: true,
  },
  treeConfig: {
    reserve: true,
  },
  rowConfig: {
    keyField: 'functionId',
  },
  sortConfig: {
    remote: true,
    defaultSort: {
      field: 'seq',
      order: 'asc',
    },
  },
  addEditConfig: {
    modalConfig: {
      class: 'w-[860px]',
      destroyOnClose: false,
    },
    formConfig: {
      wrapperClass: 'grid grid-cols-2',
      commonConfig: {
        // formItemClass: 'pb-2',
      },
      schema: getAddEditForm(),
    },
    afterSave: () => {
      nextTick(() => loadFunctionTreeData());
      tableApi.query();
      return true;
    },
  },
  proxyConfig: {
    ajax: {
      query: async ({ ajaxParameter }) => {
        const parameter = {
          ...ajaxParameter,
          parameter: {
            ...ajaxParameter?.parameter,
            // 'parentId@=': 0,
          },
        };
        return listToTree(
          (await adapter.list(parameter)) || [],
          (row: any) => row.functionId,
          (row: any) => row.parentId,
          0,
        );
      },
      delete: ({ body: { removeRecords } }) => adapter.remove(removeRecords),
      save: ({ body: { insertRecords, updateRecords } }) => {
        const dataList = [...insertRecords, ...updateRecords];
        const saveList = dataList.map((item) => {
          if (!item.isMicroFrontend && item.microFrontend) {
            return omit(item, ['microFrontend']);
          }
          return item;
        });
        return adapter.save(saveList);
      },
      getById: adapter.get,
    },
  },
  toolbarConfig: {
    refresh: true,
    custom: true,
    zoom: true,
    sizeSetting: true,
    buttons: [
      {
        code: 'ModalAdd',
        auth: Permission.add,
        props: {
          onClick: () => {
            setTypeDisabled(['function']);
            tableApi.showAddModal(
              {},
              {
                isTopAdd: true,
                parentId: 0,
              },
            );
          },
        },
      },
      {
        name: '导出 JSON',
        customRender: 'ant',
        props: {
          preIcon: 'ant-design:export-outlined',
          onClick: handleExport,
          type: 'primary',
        },
      },
      {
        name: '导入 JSON',
        auth: Permission.add,
        customRender: 'ant',
        props: {
          preIcon: 'ant-design:import-outlined',
          onClick: handleImport,
          type: 'primary',
        },
      },
    ],
  },
});

const getTagData = (functionType: string) => {
  switch (functionType) {
    case 'CATALOG': {
      return {
        color: '#f50',
        text: t('system.views.function.common.catalogue'),
      };
    }
    case 'FUNCTION': {
      return {
        color: '#108ee9',
        text: t('system.views.function.common.function'),
      };
    }
    case 'MENU': {
      return {
        color: '#2db7f5',
        text: t('system.views.function.common.menu'),
      };
    }
    default: {
      return {
        text: '',
      };
    }
  }
};

const getTableActions = (row: Recordable<any>): SmartTableActionItem[] => {
  return [
    {
      label: t('common.button.add'),
      icon: 'ant-design:plus-outlined',
      disabled:
        row.functionType === 'FUNCTION' || !hasAccessByAuth(Permission.add),
      onClick: () => {
        currentRowRef.value = row;
        const data: Recordable<any> = {
          parentId: row.functionId,
          parentName: row.functionName,
          functionType: null,
        };
        const functionType = row.functionType;
        switch (functionType) {
          case 'CATALOG': {
            setTypeDisabled(['function']);
            break;
          }
          case 'FUNCTION': {
            setTypeDisabled(['catalogue', 'menu', 'function']);
            break;
          }
          case 'MENU': {
            setTypeDisabled(['catalogue', 'menu']);
            data.functionType = 'FUNCTION';
            break;
          }
        }
        tableApi.showAddModal(row, data);
      },
    },
    {
      code: 'edit',
      icon: 'ant-design:edit-outlined',
      auth: Permission.update,
      onClick: () => {
        currentRowRef.value = row;
        setTypeDisabled(['catalogue', 'menu', 'function']);
        tableApi.editByRowModal(row);
      },
    },
    {
      label: '数据权限',
      ifShow: adapter.dataPermission,
      icon: 'ant-design:setting-outlined',
      onClick: () => {
        dataPermissionDrawerApi.setData({
          functionId: row.functionId,
        });
        dataPermissionDrawerApi.open();
      },
    },
    {
      label: t('common.button.delete'),
      icon: 'ant-design:delete-outlined',
      danger: true,
      auth: Permission.delete,
      onClick: () => {
        currentRowRef.value = row;
        tableApi.deleteByRow(row);
      },
    },
  ];
};

const getTreeData = (model: Recordable<any>) => {
  const { functionType, isTopAdd } = model;
  let treeData: Recordable<any>[] = [];
  if (isTopAdd !== true) {
    const dataList =
      functionType === 'CATALOG' || functionType === 'MENU'
        ? unref(functionTreeData)
            .filter((item) => item.functionType === 'CATALOG')
            .map((item) => {
              return {
                ...item,
              };
            })
        : unref(functionTreeData).map((item) => {
            return {
              ...item,
            };
          });
    if (dataList.length > 0) {
      treeData =
        listToTree(
          dataList,
          (row) => row.functionId,
          (row) => row.parentId,
          0,
        ) || [];
    }
  }
  return [
    {
      functionId: 0,
      functionName: '根目录',
      children: treeData,
      functionType: 'CATALOG',
    },
  ];
};
</script>

<template>
  <div class="smart-table-padding h-full">
    <ExportModal>
      <SmartCodeEditor
        :language="Language.JSON"
        :value="exportJson"
        class="h-[60vh] min-h-[320px]"
        disabled
      />
    </ExportModal>
    <ImportModal>
      <SmartCodeEditor
        v-model:value="importJson"
        :language="Language.JSON"
        class="h-[60vh] min-h-[320px]"
      />
    </ImportModal>
    <SmartTable>
      <template #table-functionType="{ row }">
        <Tag :color="getTagData(row.functionType).color" variant="solid">
          {{ getTagData(row.functionType).text }}
        </Tag>
      </template>
      <template #table-operation="{ row }">
        <SmartVxeTableAction :actions="getTableActions(row)" />
      </template>
      <template #addEditForm-functionType="{ formApi, size, values }">
        <RadioGroup
          @update:value="formApi.setValues({ functionType: $event })"
          :value="values.functionType"
          :size="size"
        >
          <Radio
            v-for="(type, key) in functionTypes"
            :key="key"
            :disabled="type.disabled"
            :value="type.value"
          >
            {{ type.label }}
          </Radio>
        </RadioGroup>
      </template>
      <template #addEdit-parentId="{ componentField, size, values }">
        <TreeSelect
          v-bind="componentField"
          :value="values.parentId"
          :field-names="{
            label: 'functionName',
            value: 'functionId',
            children: 'children',
          }"
          :size="size"
          :tree-data="getTreeData(values)"
        >
          <template #treeTitleRender="{ functionType, functionName }">
            <Tag :color="getTagData(functionType).color" variant="solid">
              {{ getTagData(functionType).text }}
            </Tag>
            {{ functionName }}
          </template>
        </TreeSelect>
      </template>
    </SmartTable>
    <!--  数据权限  -->
    <DataPermissionDrawerRender v-if="adapter.dataPermission" />
  </div>
</template>

<style scoped></style>
