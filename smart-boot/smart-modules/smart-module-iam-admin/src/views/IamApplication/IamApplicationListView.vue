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

// 缓存影响分组可见性和折叠摘要的状态，避免普通输入反复重建 schema。
let formApplicationType = 'OAUTH2';
let configuredSettingsCount = 0;

/**
 * 接入方式变化时隐藏协议分组；高级设置仅更新折叠摘要，保留原字段值。
 * @param values 当前表单值
 * @param fieldsChanged 本次变更字段
 * @returns 无返回值
 */
function updateApplicationFormSections(
  values: Readonly<Record<string, any>>,
  fieldsChanged: string[],
) {
  if (
    !fieldsChanged.some((field) =>
      ['applicationType', 'clientSettings', 'tokenSettings'].includes(field),
    )
  ) {
    return;
  }
  const applicationType = values.applicationType ?? 'OAUTH2';
  const settingsCount = ['clientSettings', 'tokenSettings'].filter((field) =>
    values[field]?.trim(),
  ).length;
  if (
    applicationType === formApplicationType &&
    settingsCount === configuredSettingsCount
  ) {
    return;
  }
  formApplicationType = applicationType;
  configuredSettingsCount = settingsCount;
  tableApi.setState({
    addEditConfig: {
      formConfig: {
        schema: getFormSchemas(applicationType, settingsCount),
      },
    },
  });
}

const [SmartTable, tableApi] = useSmartTable({
  id: 'smart-iam-admin-iam-application-list-view',
  customConfig: { storage: true },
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
      class: 'w-[1000px]',
      contentClass: 'iam-application-modal-content p-2 sm:p-3',
    },
    formConfig: {
      schema: getFormSchemas(),
      class: 'iam-application-form',
      layout: 'vertical',
      wrapperClass: 'grid-cols-1 gap-x-7 sm:grid-cols-2',
      scrollToFirstError: true,
      handleValuesChange: updateApplicationFormSections,
      commonConfig: {
        labelClass: 'font-normal',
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
      <template #clientId="{ componentProps, values }">
        <div class="flex w-full items-center gap-2">
          <Input v-bind="componentProps" />
          <Button
            v-if="!values.id"
            class="shrink-0"
            type="link"
            :size="componentProps.size"
            @click="
              tableApi
                .getAddEditForm()
                ?.setFieldValue('_clientIdCustomized', false)
            "
          >
            使用应用编码
          </Button>
        </div>
      </template>
      <template #clientSecret="{ componentProps, values }">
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
            class="shrink-0"
            :loading="generatingSecret"
            :size="componentProps.size"
            @click="generateClientSecret"
          >
            生成密钥
          </Button>
        </div>
      </template>
      <template #logoBase64="{ componentProps }">
        <IamApplicationLogoUpload
          v-bind="componentProps"
          @busy-change="
            (loading: boolean) => tableApi.getAddEditModal().lock(loading)
          "
        />
      </template>
      <template #scopes="{ componentProps }">
        <IamApplicationScopeInput v-bind="componentProps" />
      </template>
      <template #clientAuthenticationMethods="{ componentField, values }">
        <CheckableTagGroup
          multiple
          v-bind="componentField"
          :value="values.clientAuthenticationMethods"
          :options="clientAuthenticationMethods"
        />
      </template>
      <template #authorizationGrantTypes="{ componentField, values }">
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

<style lang="less">
/* Modal 内容通过 Teleport 渲染，以业务表单类限定分组样式，避免影响其他弹窗。 */
.iam-application-modal-content {
  background: hsl(var(--muted));
}

.iam-application-form {
  .form-group {
    background: hsl(var(--card));
    border: 1px solid hsl(var(--border));
    border-radius: var(--radius);
  }

  .form-group + .form-group {
    margin-top: 12px;
  }

  .iam-application-fields {
    padding: 20px 18px 6px;
  }

  .form-group-header {
    position: relative;
    flex-wrap: wrap;
    gap: 4px;
    padding: 12px 16px;
    margin-bottom: 0;
    background: hsl(var(--muted) / 25%);
    border-bottom: 1px solid hsl(var(--border));
    border-left: 3px solid hsl(var(--primary));
    border-radius: max(0px, calc(var(--radius) - 1px))
      max(0px, calc(var(--radius) - 1px)) 0 0;
  }

  .form-group:has(.form-group-trigger[aria-expanded='false'])
    .form-group-header {
    border-bottom: 0;
    border-radius: max(0px, calc(var(--radius) - 1px));
  }

  /* 将原生折叠按钮的点击范围扩展到整栏，说明文字与留白也可点击，并保留键盘操作。 */
  .form-group-trigger::after {
    position: absolute;
    inset: 0;
    cursor: pointer;
    content: '';
    border-radius: max(0px, calc(var(--radius) - 1px));
  }

  .form-group-trigger:focus-visible::after {
    outline: 2px solid hsl(var(--ring));
    outline-offset: -2px;
  }

  .form-group-trigger > span:first-child {
    display: none;
  }

  .form-group-title {
    font-size: 16px;
    font-weight: 600;
    line-height: 24px;
  }

  .form-group-header > .flex-none {
    width: 100%;
    font-size: 12px;
    line-height: 20px;
    color: hsl(var(--muted-foreground));
  }

  .iam-application-advanced .form-group-header {
    flex-wrap: nowrap;
    border-left-color: hsl(var(--muted-foreground));
  }

  .iam-application-advanced .form-group-header > .flex-none {
    width: auto;
    padding: 0 6px;
    white-space: nowrap;
    border: 1px solid hsl(var(--border));
    border-radius: max(0px, calc(var(--radius) - 4px));
  }
}
</style>
