<script setup lang="ts">
/** 为流程定义选择复制源或将当前设计另存为模板；始终创建独立副本。 */
import type { FormInstance } from 'antdv-next';

import type {
  BpmCategory,
  BpmTemplate,
  BpmTemplateSave,
  BpmTemplateSummary,
  BpmTemplateType,
} from '../../../types/bpm';

import { computed, onMounted, ref } from 'vue';

import { $t } from '@vben/locales';
import { useAccessStore } from '@vben/stores';

import {
  Alert,
  Button,
  Drawer,
  Form,
  FormItem,
  Input,
  message,
  Pagination,
  Select,
} from 'antdv-next';

import { BPM_PERMISSIONS } from '../../../permissions';
import { listBpmCategoriesApi } from '../../category/BpmCategoryListView.api';
import {
  getBpmTemplateApi,
  pageBpmTemplatesApi,
  saveBpmTemplateApi,
} from '../../template/BpmTemplateListView.api';

const props = defineProps<{
  mode: 'copy' | 'save';
  templateType: BpmTemplateType;
  content?: Pick<
    BpmTemplateSave,
    'bpmnXml' | 'designerData' | 'formDefinition'
  >;
  defaultName: string;
}>();
const emit = defineEmits<{ close: []; copied: [template: BpmTemplate] }>();
const access = useAccessStore();
const form = ref<FormInstance>();
const metadata = ref({
  templateName: props.defaultName,
  categoryId: undefined as string | undefined,
  remark: '',
});
const categories = ref<BpmCategory[]>([]);
const templates = ref<BpmTemplateSummary[]>([]);
const selected = ref<string>();
const keyword = ref('');
const page = ref(1);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const error = ref('');
const categoryOptions = computed(() =>
  categories.value.map((row) => ({
    label: row.categoryName,
    value: String(row.id),
  })),
);
const templateOptions = computed(() =>
  templates.value.map((row) => ({
    label: row.templateName,
    value: String(row.id),
  })),
);

/** 按固定模板类型分页；重新查询时清除旧选中项，避免复制不可见内容。 */
async function query(nextPage = 1): Promise<void> {
  page.value = nextPage;
  selected.value = undefined;
  loading.value = true;
  error.value = '';
  try {
    const result = await pageBpmTemplatesApi({
      page: nextPage,
      size: 20,
      keyword: keyword.value,
      categoryId: metadata.value.categoryId,
      templateType: props.templateType,
    });
    templates.value = result.records;
    total.value = result.total;
  } catch {
    error.value = $t('bpm.templatePage.loadError');
  } finally {
    loading.value = false;
  }
}

/** 复制时才读取详情；另存为不携带源 ID，不触发定义保存或发布。 */
async function confirm(): Promise<void> {
  if (props.mode === 'save') {
    const metadataForm = form.value;
    if (!metadataForm) return;
    try {
      await metadataForm.validateFields();
    } catch {
      return;
    }
  }
  const templateId = selected.value;
  const categoryId = metadata.value.categoryId;
  saving.value = true;
  error.value = '';
  try {
    if (props.mode === 'copy') {
      if (!templateId) return;
      const template = await getBpmTemplateApi(templateId);
      if (!template) {
        error.value = $t('bpm.templatePage.notFound');
        return;
      }
      emit('copied', template);
    } else {
      // 表单校验不会收窄字段类型；分类缺失时不得提交保存请求。
      if (categoryId === undefined) return;
      await saveBpmTemplateApi({
        ...metadata.value,
        categoryId,
        templateType: props.templateType,
        ...props.content,
      });
      message.success($t('bpm.templatePage.saved'));
      emit('close');
    }
  } catch {
    // 请求失败由统一客户端提示，保留当前输入以便继续操作。
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  if (access.accessCodes.includes(BPM_PERMISSIONS.category.list)) {
    try {
      categories.value = await listBpmCategoriesApi('TEMPLATE');
    } catch {
      /* 统一请求提示。 */
    }
  }
  if (props.mode === 'copy') await query();
});
</script>

<template>
  <Drawer
    :open="true"
    :size="520"
    :z-index="1200"
    :closable="!saving"
    :mask-closable="!saving"
    :title="$t(`bpm.definitionEditor.${mode}${templateType}`)"
    @close="emit('close')"
  >
    <Alert v-if="error" class="mb-4" type="error" :title="error" />
    <Form ref="form" :model="metadata" layout="vertical" :disabled="saving">
      <p v-if="mode === 'copy'" class="text-muted-foreground mb-4">
        {{ $t('bpm.definitionEditor.copyHint') }}
      </p>
      <FormItem
        :label="$t('bpm.templatePage.category')"
        name="categoryId"
        :rules="mode === 'save' ? [{ required: true }] : []"
      >
        <Select
          v-model:value="metadata.categoryId"
          :options="categoryOptions"
          allow-clear
          :aria-label="$t('bpm.templatePage.category')"
          @change="mode === 'copy' && query()"
        />
      </FormItem>
      <template v-if="mode === 'copy'">
        <FormItem :label="$t('bpm.templatePage.name')">
          <Input.Search
            v-model:value="keyword"
            :aria-label="$t('bpm.templatePage.name')"
            @search="query()"
          />
        </FormItem>
        <FormItem :label="$t('bpm.definitionEditor.chooseTemplate')">
          <Select
            v-model:value="selected"
            :loading="loading"
            :options="templateOptions"
            :aria-label="$t('bpm.definitionEditor.chooseTemplate')"
          />
        </FormItem>
        <Pagination
          :current="page"
          :page-size="20"
          :total="total"
          :show-size-changer="false"
          :disabled="loading || saving"
          @change="query"
        />
      </template>
      <template v-else>
        <FormItem
          :label="$t('bpm.templatePage.name')"
          name="templateName"
          :rules="[{ required: true }]"
        >
          <Input
            v-model:value="metadata.templateName"
            :maxlength="255"
            :aria-label="$t('bpm.templatePage.name')"
          />
        </FormItem>
        <FormItem :label="$t('bpm.draft.remark')">
          <Input.TextArea
            v-model:value="metadata.remark"
            :maxlength="500"
            :rows="3"
          />
        </FormItem>
      </template>
    </Form>
    <template #footer>
      <div class="flex justify-end gap-2">
        <Button :disabled="saving" @click="emit('close')">
          {{ $t('common.cancel') }}
        </Button>
        <Button
          type="primary"
          :loading="saving"
          :disabled="loading || (mode === 'copy' && !selected)"
          @click="confirm"
        >
          {{ $t(`bpm.definitionEditor.${mode}Confirm`) }}
        </Button>
      </div>
    </template>
  </Drawer>
</template>
