<script setup lang="ts">
import type { Recordable } from '@vben/types';

import { ref, unref, useTemplateRef } from 'vue';

import { useAccess } from '@vben/access';
import { ResizableLayout, useVbenModal } from '@vben/common-ui';
import { useSizeSetting } from '@vben/hooks';
import { $t } from '@vben/locales';

import {
  createConfirm,
  errorMessage,
  successMessage,
  warnMessage,
} from '@smart/common/utils';
import {
  SmartAuthButton,
  SmartIconButton,
  SysDeptTree,
} from '@smart/components';
import { Tabs } from 'antdv-next';

import DeptDingtalkSyncModal from './components/DeptDingtalkSyncModal.vue';
import DeptUserList from './components/DeptUserList.vue';
import SysDeptEdit from './components/SysDeptEdit.vue';
import SysDeptEditModal from './components/SysDeptEditModal.vue';
import { deleteApi, getByIdApi, saveUpdateBatchApi } from './SysDept.api';

const treeRef = useTemplateRef<typeof SysDeptTree>('treeRef');
const formRef = useTemplateRef<typeof SysDeptEdit>('formRef');

const { getFormSize, getButtonSize } = useSizeSetting();
const { hasAccessByAuth } = useAccess();

const [Modal, modalApi] = useVbenModal({
  connectedComponent: SysDeptEditModal,
  destroyOnClose: false,
});

const [DingtalkSyncModal, dingtalkSyncModalApi] = useVbenModal({
  connectedComponent: DeptDingtalkSyncModal,
});

/**
 * 当前选中的部门节点
 */
const currentDeptRef = ref<null | Recordable<any>>(null);
const handleTreeSelect = (
  _: Array<number>,
  { selectedNodes, selected }: any,
) => {
  if (!selected || selectedNodes.length === 0) {
    currentDeptRef.value = null;
    return;
  }
  currentDeptRef.value = selectedNodes[0];
};

const reloadDeptTree = () => {
  return unref(treeRef)?.reload();
};

/** 一次同步可能同时新增和修改部门，前后端均要求具备两项权限。 */
const hasDingtalkSyncPermission = () =>
  hasAccessByAuth('sys:dept:save') && hasAccessByAuth('sys:dept:update');

/** 已同步部门默认预览当前子树，其他情况预览全部钉钉组织。 */
const handleSyncDingtalk = () => {
  const dept = currentDeptRef.value;
  if (dept?.deptId && !dept.dingtalkDeptId) {
    warnMessage('该部门未关联钉钉，将从钉钉根组织同步');
  }
  dingtalkSyncModalApi.setData(
    dept?.dingtalkDeptId
      ? { deptId: dept.deptId, deptName: dept.deptName }
      : {},
  );
  dingtalkSyncModalApi.open();
};

/** 同步完成后刷新组织树和当前表单，避免旧响应覆盖新选中的部门。 */
const handleDingtalkSyncSuccess = async () => {
  await reloadDeptTree();
  const selectedId = currentDeptRef.value?.deptId;
  if (selectedId) {
    const selectedDept = await getByIdApi(selectedId);
    if (currentDeptRef.value?.deptId === selectedId) {
      currentDeptRef.value = selectedDept;
      await unref(formRef)?.reload();
    }
  }
};

/**
 * 保存操作
 */
const saveLoading = ref(false);
const handleSave = async () => {
  const formModel = await unref(formRef)?.validateAndGet();
  try {
    saveLoading.value = true;
    await saveUpdateBatchApi([formModel]);
    successMessage($t('common.message.saveSuccess'));
    await reloadDeptTree();
  } finally {
    saveLoading.value = false;
  }
};

/** 选中部门时添加下级，未选中时添加根节点。 */
const handleAdd = () => {
  const currentDept = unref(currentDeptRef);
  modalApi.setData({
    parentId: currentDept?.deptId ?? 0,
    parentName: currentDept?.deptName ?? '根',
  });
  modalApi.open();
};

/**
 * 删除hook
 */
const handleDelete = () => {
  const currentDept = unref(currentDeptRef);
  if (!currentDept) {
    errorMessage($t('common.notice.deleteChoose'));
    return false;
  }
  createConfirm({
    title: $t('common.confirm'),
    content: $t('common.message.deleteConfirm'),
    onOk: async () => {
      await deleteApi([currentDept.deptId]);
      // 清除已删除部门的查询范围；请求期间若已切换部门，则保留新选择。
      if (currentDeptRef.value?.deptId === currentDept.deptId) {
        currentDeptRef.value = null;
      }
      successMessage($t('common.message.deleteSuccess'));
      await reloadDeptTree();
    },
  });
};

const tabItems = [
  {
    key: 'baseMessage',
    label: $t('system.views.dept.title.baseMessage'),
  },
  {
    key: 'userList',
    label: $t('system.views.dept.title.userList'),
  },
];
</script>

<template>
  <div class="page-container h-full">
    <ResizableLayout
      class="h-full"
      divider-size="5px"
      :first-size="340"
      resize-mode="preview"
      resizable
      size-unit="px"
    >
      <template #first>
        <div class="flex h-full min-h-0 flex-col gap-2 bg-background p-2">
          <div class="flex shrink-0 flex-wrap gap-2">
            <SmartAuthButton
              :size="getButtonSize as never"
              auth="sys:dept:save"
              pre-icon="ant-design:plus-outlined"
              type="primary"
              @click="handleAdd"
            >
              {{ $t('common.button.add') }}
            </SmartAuthButton>
            <SmartAuthButton
              :size="getButtonSize as never"
              auth="sys:dept:delete"
              danger
              pre-icon="ant-design:delete-outlined"
              type="primary"
              @click="handleDelete"
            >
              {{ $t('common.button.delete') }}
            </SmartAuthButton>
            <SmartAuthButton
              :auth="hasDingtalkSyncPermission"
              :size="getButtonSize as never"
              pre-icon="ant-design:sync-outlined"
              type="primary"
              @click="handleSyncDingtalk"
            >
              同步钉钉
            </SmartAuthButton>
          </div>
          <SysDeptTree
            ref="treeRef"
            class="min-h-0 flex-1"
            :selected-keys="currentDeptRef ? [currentDeptRef.deptId] : []"
            show-search
            @select="handleTreeSelect"
          />
        </div>
      </template>
      <template #second>
        <div class="right-tab h-full bg-background">
          <Tabs class="" :items="tabItems">
            <template #contentRender="{ item }">
              <div class="h-full p-[5px]" v-if="item.key === 'baseMessage'">
                <SysDeptEdit
                  ref="formRef"
                  class="edit-form-container"
                  :dept-id="currentDeptRef?.deptId"
                  :filter-field="false"
                  :size="getFormSize"
                />
                <div style="text-align: right" class="save-button-container">
                  <SmartIconButton
                    :disabled="
                      currentDeptRef === null || currentDeptRef === undefined
                    "
                    :loading="saveLoading"
                    pre-icon="ant-design:save-outlined"
                    style="margin-right: 10px; text-align: right"
                    type="primary"
                    @click="handleSave"
                  >
                    {{ $t('common.button.save') }}
                  </SmartIconButton>
                </div>
              </div>
              <DeptUserList
                v-if="item.key === 'userList'"
                :dept-id="currentDeptRef?.deptId"
              />
            </template>
            <!--            <TabPane-->
            <!--              class="h-full"-->
            <!--              key="baseMessage"-->
            <!--              :tab="$t('system.views.dept.title.baseMessage')"-->
            <!--            >-->
            <!--              <div class="h-full p-[5px]">-->
            <!--                <SysDeptEdit-->
            <!--                  ref="formRef"-->
            <!--                  class="edit-form-container"-->
            <!--                  :dept-id="currentDeptRef?.deptId"-->
            <!--                  :filter-field="false"-->
            <!--                  :size="getFormSize"-->
            <!--                />-->
            <!--                <div style="text-align: right" class="save-button-container">-->
            <!--                  <SmartIconButton-->
            <!--                    :disabled="-->
            <!--                      currentDeptRef === null || currentDeptRef === undefined-->
            <!--                    "-->
            <!--                    :loading="saveLoading"-->
            <!--                    pre-icon="ant-design:save-outlined"-->
            <!--                    style="margin-right: 10px; text-align: right"-->
            <!--                    type="primary"-->
            <!--                    @click="handleSave"-->
            <!--                  >-->
            <!--                    {{ $t('common.button.save') }}-->
            <!--                  </SmartIconButton>-->
            <!--                </div>-->
            <!--              </div>-->
            <!--            </TabPane>-->
            <!--            &lt;!&ndash;     部门用户列表     &ndash;&gt;-->
            <!--            <TabPane-->
            <!--              class="h-full"-->
            <!--              key="userList"-->
            <!--              :tab="$t('system.views.dept.title.userList')"-->
            <!--            >-->
            <!--              <DeptUserList :dept-id="currentDeptRef?.deptId" />-->
            <!--            </TabPane>-->
          </Tabs>
        </div>
      </template>
    </ResizableLayout>
    <Modal @after-save="reloadDeptTree" />
    <DingtalkSyncModal @operation-success="handleDingtalkSyncSuccess" />
  </div>
</template>

<style lang="less" scoped>
@leftWidth: 40%;
@buttonHeight: 32px;
.left-tree {
  display: inline-block;
  width: @leftWidth;
  padding: 10px;
}

.right-tab {
  .ant-tabs {
    height: 100%;
  }
  :deep(.ant-tabs-content) {
    height: 100%;
  }
  :deep(.ant-tabs-body) {
    height: 100%;
  }
  .save-button-container {
    height: @buttonHeight;
    margin-top: 5px;
  }
  .edit-form-container {
    height: calc(100% - 42px);
    overflow: auto;
  }
  :deep(.ant-tabs-nav-wrap) {
    padding: 0 5px;
  }
  :deep(.ant-tabs-nav) {
    margin-bottom: 10px;
  }
}
</style>
