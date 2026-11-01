<script lang="ts" setup>
import type { SmartTableActionItem } from '@vben/common-ui';

import {
  SmartVxeTableAction,
  useSmartTable,
  useVbenModal,
} from '@vben/common-ui';
import { useSizeSetting } from '@vben/hooks';
import { $t as t } from '@vben/locales';
import { convertToTimezone } from '@vben/utils';

import { Button, CheckableTagGroup, Input, Tag } from 'antdv-next';

import {
  copyApplicationForm,
  toApplicationForm,
  toApplicationSave,
} from './application-form';
import IamApplicationLogoUpload from './components/IamApplicationLogoUpload.vue';
import IamApplicationScopeInput from './components/IamApplicationScopeInput.vue';
import { useClientSecret } from './hooks/useClientSecret';
import IamApplicationInitializeModal from './IamApplicationInitializeModal.vue';
import {
  batchSaveUpdateApi,
  deleteApi,
  getByIdApi,
  listApi,
  setUseYnApi,
} from './IamApplicationListView.api';
import {
  authorizationGrantTypes,
  clientAuthenticationMethods,
  getFormSchemas,
  getSearchFormSchemas,
  getTableColumns,
  Permissions,
} from './IamApplicationListView.config';

const { getTableSize } = useSizeSetting();

const [InitializeApplicationModal, initializeApplicationModalApi] =
  useVbenModal({
    connectedComponent: IamApplicationInitializeModal,
  });

/** 详情不含密钥，转换协议时间后展开到表单；保存时再组装嵌套请求。 */
const getById = async (id: number | string) => {
  const detail = await getByIdApi(id);
  return convertToTimezone(toApplicationForm(detail), ['clientSecretExpire']);
};

const [SmartTable, tableApi] = useSmartTable({
  columns: getTableColumns(),
  height: 'auto',
  border: true,
  sortConfig: {
    remote: true,
    defaultSort: { field: 'seq', order: 'asc' },
  },
  showOverflow: 'tooltip',
  checkboxConfig: true,
  rowConfig: {
    isHover: true,
    isCurrent: true,
  },
  columnConfig: {
    resizable: true,
  },
  pagerConfig: true,
  useSearchForm: true,
  searchFormConfig: {
    schema: getSearchFormSchemas(),
    searchWithSymbol: true,
    actionWrapperClass: 'gap-1',
    compact: true,
    layout: 'inline',
    commonConfig: {
      componentProps: {
        style: {
          maxWidth: '150px',
        },
      },
      labelWidth: 70,
    },
  },
  addEditConfig: {
    modalConfig: {
      class: 'w-[800px]',
    },
    formConfig: {
      schema: getFormSchemas(),
      wrapperClass: 'grid-cols-2 grid',
      commonConfig: {
        labelWidth: 140,
      },
    },
  },
  proxyConfig: {
    ajax: {
      query: (params) => listApi(params.ajaxParameter),
      save: ({ body: { insertRecords, updateRecords } }) =>
        batchSaveUpdateApi(
          [...insertRecords, ...updateRecords].map((record) =>
            toApplicationSave(record),
          ),
        ),
      delete: ({ body: { removeRecords } }) => deleteApi(removeRecords),
      getById: async (params) => {
        return getById(params.id);
      },
      useYn: setUseYnApi,
    },
  },
  toolbarConfig: {
    zoom: true,
    refresh: true,
    custom: true,
    sizeSetting: true,
    buttons: [
      {
        code: 'ModalAdd',
        auth: Permissions.save,
      },
      {
        code: 'delete',
        auth: Permissions.delete,
      },
      {
        code: 'useYnTrue',
        auth: Permissions.setUseYn,
      },
      {
        code: 'useYnFalse',
        auth: Permissions.setUseYn,
      },
    ],
  },
});

const { generateClientSecret, generatingSecret } = useClientSecret(tableApi);

/**
 * 复制指定应用并以新增模式打开表单。
 *
 * @param row 待复制的应用列表记录
 * @returns 弹窗打开结果
 */
const copyApplication = async (row: Record<string, any>) => {
  const detail = await getByIdApi(row.id);
  return tableApi.showAddModal(undefined, copyApplicationForm(detail));
};

/**
 * @param row 安全列表记录
 * @returns 当前应用允许展示的操作，保留应用隐藏删除及初始化。
 */
const getActions = (row: Record<string, any>): SmartTableActionItem[] => {
  return [
    {
      label: '初始化应用',
      ifShow:
        row.applicationType === 'OAUTH2' && row.applicationCode !== 'DEFAULT',
      auth: Permissions.update,
      onClick: () => initializeApplicationModalApi.setData(row).open(),
    },
    {
      label: '复制',
      auth: Permissions.save,
      onClick: () => copyApplication(row),
    },
    {
      label: t('common.button.edit'),
      onClick: () => tableApi.editByRowModal(row),
      auth: Permissions.update,
    },
    {
      label: t('common.button.delete'),
      onClick: () => tableApi.deleteByRow(row),
      danger: true,
      ifShow: row.applicationCode !== 'DEFAULT',
      auth: Permissions.delete,
    },
  ];
};
</script>

<template>
  <div class="page-container h-full">
    <InitializeApplicationModal />
    <SmartTable class="smart-table-padding" :size="getTableSize as never">
      <template #table-operation="{ row }">
        <SmartVxeTableAction :actions="getActions(row)" />
      </template>
      <template #form-applicationSection>
        <h3 class="text-base font-medium">应用基础信息</h3>
      </template>
      <template #form-oauth2Section>
        <h3 class="border-t pt-4 text-base font-medium">OAuth2 配置</h3>
      </template>
      <template #form-clientSecret="{ componentProps, values }">
        <div class="flex w-full items-center gap-2">
          <Input v-bind="componentProps" />
          <Tag
            v-if="
              values.id && values.clientSecretConfigured && !values.clientSecret
            "
          >
            已配置
          </Tag>
          <Button
            type="primary"
            class="shrink-0"
            :loading="generatingSecret"
            :size="componentProps.size"
            @click="generateClientSecret"
          >
            生成密钥
          </Button>
        </div>
      </template>
      <template #form-logoBase64="{ componentProps }">
        <IamApplicationLogoUpload
          v-bind="componentProps"
          @busy-change="
            (loading: boolean) => tableApi.getAddEditModal().lock(loading)
          "
        />
      </template>
      <template #form-scopes="{ componentProps }">
        <IamApplicationScopeInput v-bind="componentProps" />
      </template>
      <template #form-clientAuthenticationMethods="{ componentField, values }">
        <CheckableTagGroup
          multiple
          v-bind="componentField"
          :value="values.clientAuthenticationMethods"
          :options="clientAuthenticationMethods"
        />
      </template>
      <template #form-authorizationGrantTypes="{ componentField, values }">
        <CheckableTagGroup
          multiple
          v-bind="componentField"
          :value="values.authorizationGrantTypes"
          :options="authorizationGrantTypes"
        />
      </template>
    </SmartTable>
  </div>
</template>
