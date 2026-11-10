<script setup lang="ts">
import type { SmartTableActionItem } from '@vben/common-ui';
import type { Recordable } from '@vben/types';

import { ref, unref } from 'vue';

import {
  ResizableLayout,
  SmartVxeTableAction,
  useSmartTable,
} from '@vben/common-ui';
import { useSizeSetting } from '@vben/hooks';
import { $t as t } from '@vben/locales';

import { SmartIconButton, SysSystemSimpleList } from '@smart/components';
import { Upload } from 'antdv-next';

import {
  deleteApi,
  download,
  getByIdApi,
  listApi,
  saveUpdateApi,
} from './SmartAuthSecretKeyListView.api';
import {
  getFormSchemas,
  getSearchFormSchemas,
  getTableColumns,
} from './SmartAuthSecretKeyListView.config';

const { getTableSize } = useSizeSetting();

const currentSystemRef = ref<Recordable<any>>({});
const [SmartTable, tableApi] = useSmartTable({
  id: 'smart-system-auth-secret-key-list',
  customConfig: { storage: true },
  columns: getTableColumns(),
  height: 'auto',
  pagerConfig: true,
  useSearchForm: true,
  stripe: true,
  rowConfig: {
    isHover: true,
    isCurrent: true,
  },
  columnConfig: {
    resizable: true,
  },
  border: true,
  sortConfig: {
    remote: true,
    defaultSort: {
      field: 'seq',
      order: 'asc',
    },
  },
  searchFormConfig: {
    schema: getSearchFormSchemas(),
    searchWithSymbol: true,
    actionWrapperClass: 'text-left',
    compact: true,
    wrapperClass: 'flex flex-wrap',
    commonConfig: {
      componentProps: {
        style: {
          maxWidth: '150px',
        },
      },
      labelWidth: 90,
      formItemClass: 'pb-2',
    },
  },
  addEditConfig: {
    formConfig: {
      schema: getFormSchemas(),
    },
  },
  proxyConfig: {
    ajax: {
      query: (params) => {
        const parameter = {
          ...params.ajaxParameter,
          systemId: unref(currentSystemRef)?.id,
        };
        return listApi(parameter);
      },
      save: ({ body: { insertRecords, updateRecords } }) => {
        const dataList = [...insertRecords, ...updateRecords];
        return saveUpdateApi({
          ...dataList[0],
          systemId: unref(currentSystemRef).id,
        });
      },
      delete: ({ body: { removeRecords } }) => deleteApi(removeRecords),
      getById: (params) => getByIdApi(params.id),
    },
  },
  importConfig: {},
  exportConfig: {},
  toolbarConfig: {
    zoom: true,
    refresh: true,
    custom: true,
    buttons: [
      {
        code: 'ModalAdd',
      },
      {
        code: 'delete',
      },
    ],
  },
});

/**
 * 系统变更时触发：更新数据
 */
const handleSelectSystemChange = (system: any) => {
  currentSystemRef.value = system;
  tableApi.query();
};

const getActions = (row: Recordable<any>): SmartTableActionItem[] => {
  return [
    {
      code: 'edit',
      auth: 'auth:secret:update',
      onClick: () => {
        tableApi.editByRowModal(row);
      },
    },
    {
      label: t('common.button.download'),
      auth: 'auth:secret:download',
      onClick: () => {
        download(row.id);
      },
    },
  ];
};
</script>

<template>
  <div class="page-container h-full">
    <ResizableLayout
      class="h-full"
      :first-size="240"
      :resizable="false"
      :show-handle="false"
      size-unit="px"
    >
      <template #first>
        <div class="full-height system-container bg-background">
          <SysSystemSimpleList
            :row-config="{ isHover: true, isCurrent: true }"
            height="auto"
            @current-change="handleSelectSystemChange"
          />
        </div>
      </template>
      <template #second>
        <SmartTable :size="getTableSize as never">
          <template #table-operation="{ row }">
            <SmartVxeTableAction :actions="getActions(row)" />
          </template>
          <template #form-publicKeyFile="{ componentField, values }">
            <Upload
              v-bind="componentField"
              :file-list="values.publicKeyFileList"
              :before-upload="() => false"
              :max-count="1"
              accept=".keystore"
            >
              <SmartIconButton>Upload</SmartIconButton>
            </Upload>
          </template>
          <template #form-privateKeyFile="{ componentField, values }">
            <Upload
              v-bind="componentField"
              :file-list="values.privateKeyFileList"
              :before-upload="() => false"
              :max-count="1"
              accept=".keystore"
            >
              <SmartIconButton>Upload</SmartIconButton>
            </Upload>
          </template>
        </SmartTable>
      </template>
    </ResizableLayout>
  </div>
</template>

<style scoped>
.system-container {
  margin-right: 5px;
}
</style>
