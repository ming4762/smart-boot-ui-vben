<script setup lang="ts">
import type { VbenFormSchema } from '@vben/common-ui';

import { nextTick, ref, watch } from 'vue';

import { useVbenForm } from '@vben/common-ui';
import { $t as t } from '@vben/locales';
import { formatDateTime } from '@vben/utils';

import { Spin } from 'antdv-next';

import { getByIdApi } from '../SysDept.api';

interface Props {
  deptId?: number;
  filterField?: boolean;
  size?: string;
}

const props = defineProps<Props>();

const getLoading = ref(false);

const formSchemas: Array<VbenFormSchema & { filter?: boolean }> = [
  {
    label: '',
    fieldName: 'deptId',
    component: 'Input',
    dependencies: {
      triggerFields: ['deptId'],
      resolve() {
        return {
          show: false,
        };
      },
    },
  },
  {
    label: '',
    fieldName: 'parentId',
    component: 'Input',
    dependencies: {
      triggerFields: ['parentId'],
      resolve() {
        return {
          show: false,
        };
      },
    },
  },
  {
    label: t('system.views.dept.title.parent'),
    fieldName: 'parentName',
    component: 'Input',
    componentProps: {
      disabled: true,
    },
    // filter: true,
  },
  {
    label: t('system.views.dept.title.deptCode'),
    fieldName: 'deptCode',
    component: 'Input',
    rules: 'required',
  },
  {
    label: '钉钉部门ID',
    fieldName: 'dingtalkDeptId',
    component: 'Input',
    componentProps: { disabled: true },
    dependencies: {
      triggerFields: ['dingtalkDeptId'],
      resolve({ values }) {
        return { show: !!values.dingtalkDeptId };
      },
    },
  },
  {
    label: t('system.views.dept.title.deptName'),
    fieldName: 'deptName',
    rules: 'required',
    component: 'Input',
    dependencies: {
      triggerFields: ['dingtalkDeptId'],
      resolve({ values }) {
        // 同步字段只由钉钉维护，避免保存后又被下一次同步覆盖。
        return { disabled: !!values.dingtalkDeptId };
      },
    },
  },
  {
    label: t('common.title.useYn'),
    fieldName: 'useYn',
    component: 'Switch',
    defaultValue: true,
  },
  {
    label: t('system.views.dept.title.email'),
    fieldName: 'email',
    component: 'Input',
  },
  {
    label: t('system.views.dept.title.director'),
    fieldName: 'director',
    component: 'Input',
  },
  {
    label: t('system.views.dept.title.phone'),
    fieldName: 'phone',
    component: 'Input',
  },
  {
    label: t('common.table.seq'),
    fieldName: 'seq',
    component: 'InputNumber',
    controlClass: 'w-full',
    defaultValue: 1,
    rules: 'required',
    dependencies: {
      triggerFields: ['dingtalkDeptId'],
      resolve({ values }) {
        return { disabled: !!values.dingtalkDeptId };
      },
    },
  },
  {
    label: t('common.table.remark'),
    fieldName: 'remark',
    component: 'Textarea',
  },
  {
    label: t('common.table.createUser'),
    fieldName: 'createBy',
    component: 'Input',
    filter: true,
    componentProps: {
      disabled: true,
    },
  },
  {
    label: t('common.table.createTime'),
    fieldName: 'createTime',
    component: 'Input',
    filter: true,
    componentProps: {
      disabled: true,
    },
  },
  {
    label: t('common.table.updateUser'),
    fieldName: 'updateBy',
    component: 'Input',
    filter: true,
    componentProps: {
      disabled: true,
    },
  },
  {
    label: t('common.table.updateTime'),
    fieldName: 'updateTime',
    component: 'Input',
    filter: true,
    componentProps: {
      disabled: true,
    },
  },
];

const getFormSchemas = () => {
  if (!props.filterField) {
    return formSchemas;
  }
  return formSchemas.filter(
    (item) => item.filter === undefined || !item.filter,
  );
};

const [VbenForm, formApi] = useVbenForm({
  schema: getFormSchemas(),
  commonConfig: {
    componentProps: {
      size: props.size,
    },
  },
  showDefaultActions: false,
});

/** 选中部门或同步完成后重新读取表单，忽略已经切换部门的旧响应。 */
const reload = async () => {
  const deptId = props.deptId;
  if (!deptId) {
    await formApi.reset();
    return;
  }
  try {
    getLoading.value = true;
    const deptData = await getByIdApi(deptId);
    if (props.deptId !== deptId) return;
    deptData.parentName = deptData.parentDept
      ? deptData.parentDept.deptName
      : 'root';
    await formApi.setValues({
      ...deptData,
      // 接口省略空字段时也要清除上一次选中部门的来源标识。
      dingtalkDeptId: deptData.dingtalkDeptId ?? null,
      createTime: formatDateTime(deptData.createTime),
      updateTime: formatDateTime(deptData.updateTime),
    });
  } finally {
    getLoading.value = false;
  }
};

watch(
  () => props.deptId,
  () => nextTick(reload),
);

defineExpose({
  reload,
  setValues: formApi.setValues,
  reset: formApi.reset,
  validateAndGet: async () => {
    const { valid } = await formApi.validate();
    if (!valid) {
      throw new Error('error submit!');
    }
    return await formApi.getValues();
  },
});
</script>

<template>
  <div>
    <Spin :spinning="getLoading">
      <VbenForm />
    </Spin>
  </div>
</template>

<style scoped></style>
