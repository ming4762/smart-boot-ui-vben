<script setup lang="ts">
import type { DescriptionsItemType } from 'antdv-next';

import type { ExtendedModalApi } from '@vben/common-ui';
import type { Recordable } from '@vben/types';

import type {
  UserAccount,
  UserManagementSelection,
} from './UserManagementPanel.types';

import { computed, ref, unref } from 'vue';

import { useAccess } from '@vben/access';
import { useVbenForm, useVbenModal } from '@vben/common-ui';
import { $t } from '@vben/locales';
import { formatDateTime } from '@vben/utils';

import { errorMessage, successMessage } from '@smart/common/utils';
import { Descriptions, Divider, Tag } from 'antdv-next';

import { getByIdApi, saveAccountSettingApi } from './UserManagementPanel.api';
import { getAccountFormSchemas } from './UserManagementPanel.config';

const emit = defineEmits<{ changed: [] }>();

const { hasAccessByAuth } = useAccess();

const userDataRef = ref<Recordable<any>>({});
const accountData = ref<Recordable<any>>({});
let openVersion = 0;
let readyVersion = -1;

/**
 * 是否有编辑权限
 */
const computedHasEditPermission = computed(() =>
  hasAccessByAuth('sys:account:update'),
);

const [VbenForm, formApi] = useVbenForm({
  schema: getAccountFormSchemas(computedHasEditPermission),
  wrapperClass: 'grid grid-cols-2',
  showDefaultActions: false,
  commonConfig: {
    formItemClass: 'pb-2',
  },
});

/** 保存共享账户设置，同时提交目标租户和用户供后端校验。 */
const handleSave = async (modalApi: ExtendedModalApi) => {
  const selection = modalApi.getData() as UserManagementSelection;
  const version = openVersion;
  const accountId = accountData.value.id;
  const { valid } = await formApi.validate();
  if (
    !valid ||
    readyVersion !== version ||
    !hasAccessByAuth('sys:account:update') ||
    !accountId
  ) {
    return;
  }
  const data = await formApi.getValues();
  try {
    modalApi.setState({ confirmLoading: true });
    await saveAccountSettingApi({
      ...data,
      id: accountId,
      ...selection,
    } as UserAccount & { tenantId: number | string });
    successMessage($t('common.message.operationSucceeded'));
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
  title: $t('system.views.user.account.title'),
  class: 'w-[1200px]',
  showConfirmButton: hasAccessByAuth('sys:account:update'),
  onConfirm: (): Promise<void> => handleSave(modalApi),
  onClosed: () => {
    ++openVersion;
    readyVersion = -1;
    userDataRef.value = {};
    accountData.value = {};
  },
  onOpened: async () => {
    const selection = modalApi.getData();
    if (!selection) {
      return;
    }
    const version = ++openVersion;
    readyVersion = -1;
    modalApi.setState({
      loading: true,
      confirmDisabled: true,
      confirmLoading: false,
    });
    userDataRef.value = {};
    accountData.value = {};
    try {
      await formApi.resetForm();
      const result = await getByIdApi(selection);
      if (version !== openVersion) {
        return;
      }
      userDataRef.value = result;
      if (result.userAccount) {
        accountData.value = result.userAccount;
        await formApi.setValues({ ...result.userAccount });
        if (version === openVersion) {
          readyVersion = version;
          modalApi.setState({ confirmDisabled: false });
        }
      } else {
        errorMessage($t('system.views.user.message.noAccount'));
      }
    } finally {
      if (version === openVersion) {
        modalApi.setState({ loading: false });
      }
    }
  },
});

const computedItems = computed<DescriptionsItemType[]>(() => {
  const userData = unref(userDataRef);
  return [
    {
      label: $t('system.views.user.table.username'),
      content: userData.username,
    },
    {
      label: $t('system.views.user.table.fullName'),
      content: userData.fullName,
    },
    {
      label: $t('system.views.user.table.userType'),
      content: userData.buildIn ? '系统内置用户' : '普通用户',
    },
    {
      label: $t('system.views.user.table.mobile'),
      content: userData.mobile,
    },
    {
      label: $t('system.views.user.table.email'),
      content: userData.email,
      span: 2,
    },
    {
      label: $t('system.views.user.account.createTime'),
      content: formatDateTime(userData.createTime),
    },
    {
      label: $t('system.views.user.account.accountStatus'),
      content: accountData.value.accountStatus,
    },
    {
      label: $t('system.views.user.account.initialPasswordYn'),
      content: accountData.value.initialPasswordYn,
    },
    {
      label: $t('system.views.user.account.loginFailTime'),
      content: accountData.value.loginFailTime,
    },
    {
      label: $t('system.views.user.account.lockTime'),
      content: formatDateTime(accountData.value.lockTime),
    },
    {
      label: $t('system.views.user.account.passwordModifyTime'),
      content: formatDateTime(accountData.value.passwordModifyTime),
    },
  ];
});
</script>

<template>
  <Modal>
    <div class="mb-3 text-muted-foreground">
      账户设置由该用户在所有租户共享，修改会影响其他租户。
    </div>
    <Descriptions
      class="user-account-descriptions"
      :title="$t('system.views.user.account.title')"
      :items="computedItems"
      bordered
    >
      <template #contentRender="{ index, item }">
        <template v-if="index === 7">
          <Tag variant="solid" v-if="item.content" color="#f50">
            {{ $t('common.title.yes') }}
          </Tag>
          <Tag variant="solid" v-else color="#108ee9">
            {{ $t('common.title.no') }}
          </Tag>
        </template>
      </template>
    </Descriptions>
    <Divider />
    <section class="account-setting">
      <div class="title">{{ $t('system.views.user.account.accountSet') }}</div>
      <VbenForm />
    </section>
  </Modal>
</template>

<style scoped lang="less">
.account-setting {
  .title {
    margin-bottom: 5px;
    font-size: 16px;
    font-weight: 700;
  }
}
.user-account-descriptions {
  :deep(.ant-descriptions-item-label) {
    width: 150px;
  }
}
</style>
