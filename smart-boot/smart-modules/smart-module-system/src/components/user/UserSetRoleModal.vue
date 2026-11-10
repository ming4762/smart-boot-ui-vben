<script setup lang="ts">
import type { ExtendedModalApi } from '@vben/common-ui';

import type {
  UserId,
  UserManagementSelection,
} from './UserManagementPanel.types';

import { nextTick, ref } from 'vue';

import { useSmartTable, useVbenModal } from '@vben/common-ui';
import { $t as t } from '@vben/locales';

import { successMessage } from '@smart/common/utils';

import {
  listRolesApi,
  listUserRolesApi,
  setUserRoleApi,
} from './UserManagementPanel.api';

const emit = defineEmits<{ changed: [] }>();
/** 打开弹窗时固定用户与租户，关闭后不保留上一次的选择。 */
const selectionRef = ref<UserManagementSelection>();
let openVersion = 0;
let readyVersion = -1;

const [SmartTable, tableApi] = useSmartTable({
  id: 'smart-system-user-set-role-modal',
  customConfig: { storage: true },
  border: true,
  useSearchForm: true,
  size: 'small',
  rowConfig: {
    isHover: true,
    keyField: 'roleId',
  },
  showOverflow: 'tooltip',
  columnConfig: {
    resizable: true,
  },
  stripe: true,
  checkboxConfig: {
    rowTrigger: 'multiple',
    highlight: true,
    // 搜索角色时保留不可见行的勾选，避免保存时误删既有授权。
    reserve: true,
  },
  proxyConfig: {
    autoLoad: false,
    ajax: {
      async query({ searchForm }) {
        const selection = selectionRef.value;
        if (!selection) {
          return [];
        }
        const roles = await listRolesApi(selection.tenantId);
        return roles.filter((role) =>
          ['roleCode', 'roleName'].every((field) =>
            String(role[field] ?? '').includes(
              String(searchForm?.[field] ?? ''),
            ),
          ),
        );
      },
    },
  },
  searchFormConfig: {
    separator: false,
    compact: true,
    searchWithSymbol: true,
    layout: 'inline',
    actionWrapperClass: 'text-left',
    commonConfig: {
      labelWidth: 80,
      formItemClass: 'pb-2',
    },
    schema: [
      {
        fieldName: 'roleCode',
        label: t('system.views.role.table.roleCode'),
        component: 'Input',
        searchSymbol: 'like',
      },
      {
        fieldName: 'roleName',
        label: t('system.views.role.table.roleName'),
        component: 'Input',
        searchSymbol: 'like',
      },
    ],
  },
  columns: [
    {
      type: 'checkbox',
      width: 50,
    },
    {
      title: '#',
      type: 'seq',
      width: 50,
    },
    {
      title: t('system.views.role.table.roleCode'),
      field: 'roleCode',
      width: 160,
    },
    {
      title: t('system.views.role.table.roleName'),
      field: 'roleName',
      minWidth: 160,
    },
  ],
});

/** 按当前目标租户回显角色，过期的打开请求不能覆盖新选择。 */
const setSelectRole = async (version: number) => {
  const selection = selectionRef.value;
  if (!selection) {
    return;
  }
  const roles = await listUserRolesApi(selection);
  if (version !== openVersion || !tableApi.isMounted) {
    return;
  }
  tableApi.getGrid().clearCheckboxRow();
  tableApi.getGrid().setCheckboxRow(
    roles.map((role) => ({ roleId: role.roleId })),
    true,
  );
};

/** 保存只替换目标租户角色，成功后通知统一面板刷新。 */
const handleSaveUserRole = async (modalApi: ExtendedModalApi) => {
  const selection = selectionRef.value;
  const version = openVersion;
  // 角色加载失败或尚未回显时不能保存，避免把未加载的选择当成清空授权。
  if (!selection || readyVersion !== version) {
    return;
  }
  const tableInstance = tableApi.getGrid();
  const roleIdList: UserId[] = [
    ...new Set<UserId>(
      [
        ...tableInstance.getCheckboxRecords(),
        ...tableInstance.getCheckboxReserveRecords(),
      ].map((item) => item.roleId),
    ),
  ];
  try {
    modalApi.setState({ confirmLoading: true });
    await setUserRoleApi({
      ...selection,
      roleIdList,
    });
    successMessage(t('system.views.user.message.setRoleSuccess'));
    if (version === openVersion) {
      modalApi.close();
    }
    emit('changed');
  } finally {
    if (version === openVersion) {
      modalApi.setState({ confirmLoading: false });
    }
  }
};

const [Modal, modalApi] = useVbenModal<UserManagementSelection>({
  onOpened: async () => {
    selectionRef.value = modalApi.getData();
    const version = ++openVersion;
    readyVersion = -1;
    modalApi.setState({
      loading: true,
      confirmDisabled: true,
      confirmLoading: false,
    });
    try {
      await nextTick();
      tableApi.getGrid().clearCheckboxRow();
      tableApi.getGrid().clearCheckboxReserve();
      await tableApi.getSearchForm().setValues({ roleCode: '', roleName: '' });
      await tableApi.query();
      await setSelectRole(version);
      if (version === openVersion) {
        readyVersion = version;
        modalApi.setState({ confirmDisabled: false });
      }
    } finally {
      if (version === openVersion) {
        modalApi.setState({ loading: false });
      }
    }
  },
  onClosed: () => {
    ++openVersion;
    readyVersion = -1;
    selectionRef.value = undefined;
  },
  onConfirm: (): Promise<void> => handleSaveUserRole(modalApi),
  class: 'w-[800px]',
});
</script>

<template>
  <Modal :title="t('system.views.user.button.setRole')">
    <SmartTable />
  </Modal>
</template>

<style scoped></style>
