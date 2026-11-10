<script setup lang="ts">
import { getTableBooleanColumnClass, useSmartTable } from '@vben/common-ui';
import { useSizeSetting } from '@vben/hooks';

import { ApiServiceEnum, requestClient } from '@smart/common/api';

const { getTableSize } = useSizeSetting();

const [SmartTable] = useSmartTable({
  id: 'smart-code-template-data-document-view',
  customConfig: { storage: true },
  height: 'auto',
  stripe: true,
  border: true,
  useSearchForm: false,
  treeConfig: {
    childrenField: 'fieldList',
  },
  rowConfig: {
    isHover: true,
  },
  columns: [
    {
      title: '属性',
      field: 'name',
      width: 240,
      fixed: 'left',
      treeNode: true,
    },
    {
      title: '说明',
      field: 'remark',
      minWidth: 240,
    },
    {
      title: '参数|返回值',
      field: 'type',
      width: 120,
    },
    {
      title: '可选值',
      field: 'optional',
      width: 180,
    },
    {
      title: '默认值',
      field: 'defaultValue',
      width: 200,
    },
    {
      ...getTableBooleanColumnClass('nullable'),
      title: '是否可null',
      width: 120,
    },
  ],
  proxyConfig: {
    ajax: {
      query(): Promise<any> {
        return requestClient.post(
          'db/code/main/getTemplateDataDocument',
          {},
          {
            service: ApiServiceEnum.SMART_CODE,
          },
        );
      },
    },
  },
});
</script>

<template>
  <div class="page-container db-code-document h-full">
    <SmartTable :size="getTableSize as never" />
  </div>
</template>

<style scoped>
.db-code-document {
  :deep(.smart-table-container) {
    padding: 0;
  }
}
</style>
