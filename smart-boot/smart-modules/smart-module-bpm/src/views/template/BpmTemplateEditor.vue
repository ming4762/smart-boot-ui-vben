<script setup lang="ts">
/** 模板独立编辑页承载元数据、设计和预览，仅保存模板内容。 */
import type { ButtonProps, FormInstance, FormProps } from 'antdv-next';

import type { SmartFormDefinition } from '@vben/plugins/smart-form-renderer';

import type { BpmCategory, BpmTemplateType } from '../../types/bpm';
import type {
  BpmDesignerDocument,
  BpmDesignerHandle,
} from '../../types/designer';

import {
  computed,
  defineAsyncComponent,
  onMounted,
  ref,
  shallowRef,
} from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { Loading } from '@vben/common-ui';
import { useSizeSetting } from '@vben/hooks';
import { $t } from '@vben/locales';
import { useSmartFormDesigner } from '@vben/plugins/smart-form-designer';
import { useSmartFormRenderer } from '@vben/plugins/smart-form-renderer';
import { useAccessStore } from '@vben/stores';

import formCreate from '@form-create/antdv-next';
import {
  Alert,
  Button,
  Form,
  FormItem,
  Input,
  message,
  Select,
} from 'antdv-next';

import { BPM_INITIAL_DOCUMENT } from '../../components/bpmn/initial-document';
import { BPM_PERMISSIONS } from '../../permissions';
import { listBpmCategoriesApi } from '../category/BpmCategoryListView.api';
import {
  getBpmTemplateApi,
  saveBpmTemplateApi,
} from './BpmTemplateListView.api';

defineOptions({ name: 'BpmTemplateEditor' });

const route = useRoute();
const router = useRouter();
const { getFormSize, getButtonSize } = useSizeSetting();
// 只通过路由传递定位信息，模板内容仍由当前页面加载。
const templateId = ref(
  typeof route.query.id === 'string' ? route.query.id : undefined,
);
const templateType = ref<BpmTemplateType>(
  route.query.templateType === 'PROCESS' ? 'PROCESS' : 'FORM',
);
const previewOnly = route.query.mode === 'preview';
const categories = ref<BpmCategory[]>([]);
const BpmnDesigner = defineAsyncComponent(
  () => import('../../components/bpmn/BpmnDesigner.vue'),
);
const BpmnViewer = defineAsyncComponent(
  () => import('../../components/bpmn/BpmnViewer.vue'),
);
const access = useAccessStore();
const metadataForm = ref<FormInstance>();
const metadata = ref({
  categoryId:
    typeof route.query.categoryId === 'string'
      ? route.query.categoryId
      : undefined,
  templateName: '',
  remark: '',
});
const definition = shallowRef<SmartFormDefinition>({
  rule: [],
  option: { form: { layout: 'vertical' } },
});
const previewDefinition = shallowRef<SmartFormDefinition>();
const formData = ref({});
const processDocument = shallowRef<BpmDesignerDocument>({
  ...BPM_INITIAL_DOCUMENT,
});
const previewXml = ref('');
const bpmn = ref<BpmDesignerHandle>();
const fileInput = ref<HTMLInputElement>();
const [FormDesigner, designerApi] = useSmartFormDesigner();
const [FormRenderer] = useSmartFormRenderer();
const designerReady = ref(false);
const bpmnBusy = ref(false);
const processReady = ref(false);
const ready = computed(() =>
  templateType.value === 'FORM' ? designerReady.value : processReady.value,
);
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const preview = ref(previewOnly);
let designerData: string | undefined;
const canSave = computed(
  () =>
    !previewOnly &&
    access.accessCodes.includes(
      templateId.value === null || templateId.value === undefined
        ? BPM_PERMISSIONS.template.save
        : BPM_PERMISSIONS.template.update,
    ),
);
const categoryOptions = computed(() =>
  categories.value.map((row) => ({
    value: String(row.id),
    label: row.categoryName,
  })),
);

/** 使用 FormCreate 的解析约定恢复函数等特殊规则，不转换为另一套 Schema。 */
function parseDefinition(json: string): SmartFormDefinition {
  return formCreate.parseJson(`[${json}]`)[0] as unknown as SmartFormDefinition;
}

/** 从 BPMN 中读取画布所需的流程 Key，结构合法性继续由已有设计器检查。 */
function toProcessDocument(xml: string): BpmDesignerDocument {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const key =
    document
      .getElementsByTagNameNS(
        'http://www.omg.org/spec/BPMN/20100524/MODEL',
        'process',
      )[0]
      ?.getAttribute('id') ?? '';
  return { key, xml };
}

/** 读取详情后才挂载对应编辑器，避免空白内容覆盖正在加载的模板。 */
async function load(): Promise<void> {
  try {
    const [categoryRows, template] = await Promise.all([
      access.accessCodes.includes(BPM_PERMISSIONS.category.list)
        ? listBpmCategoriesApi('TEMPLATE')
        : Promise.resolve([]),
      templateId.value
        ? getBpmTemplateApi(templateId.value)
        : Promise.resolve(null),
    ]);
    categories.value = categoryRows;
    if (templateId.value !== undefined) {
      if (!template) {
        error.value = $t('bpm.templatePage.notFound');
        return;
      }
      metadata.value = {
        categoryId: String(template.categoryId),
        templateName: template.templateName,
        remark: template.remark ?? '',
      };
      templateType.value = template.templateType;
      designerData = template.designerData ?? undefined;
      if (templateType.value === 'FORM') {
        // 内容缺失视为加载失败，避免空白编辑器覆盖已有模板。
        if (typeof template.formDefinition !== 'string') {
          throw new TypeError('Missing form definition');
        }
        definition.value = parseDefinition(template.formDefinition);
      } else {
        if (typeof template.bpmnXml !== 'string') {
          throw new TypeError('Missing process template');
        }
        processDocument.value = toProcessDocument(template.bpmnXml);
      }
    }
    if (previewOnly) {
      previewDefinition.value = definition.value;
      previewXml.value = processDocument.value.xml;
    }
  } catch {
    // 请求错误由统一客户端提示，解析失败也阻止挂载空白设计器。
    error.value = $t('bpm.templatePage.loadError');
  } finally {
    loading.value = false;
  }
}

/** 运行预览读取当前未保存设计，试填数据不进入模板保存内容。 */
async function togglePreview(): Promise<void> {
  try {
    if (!preview.value) {
      if (templateType.value === 'FORM') {
        previewDefinition.value = designerApi.getDefinition();
        formData.value = {};
      } else {
        const editor = bpmn.value;
        if (!editor) return;
        previewXml.value = await editor.exportXml();
      }
    }
    preview.value = !preview.value;
  } catch {
    // 画布导出失败已通过 error 事件提示，继续保留设计模式。
  }
}

/** 保存后留在编辑页，新增成功改为使用返回的 ID，后续保存不重复创建。 */
async function save(): Promise<void> {
  if (!canSave.value) return;
  const form = metadataForm.value;
  const editor = bpmn.value;
  if (!form) return;
  try {
    await form.validateFields();
  } catch {
    return;
  }
  const categoryId = metadata.value.categoryId;
  if (categoryId === undefined) return;
  saving.value = true;
  try {
    // 流程模板必须有已挂载的画布，不能把缺失实例当成空 XML 保存。
    let bpmnXml: string | undefined;
    if (templateType.value === 'PROCESS') {
      if (!editor) return;
      bpmnXml = await editor.exportXml();
    }
    const saved = await saveBpmTemplateApi({
      id: templateId.value,
      categoryId,
      templateName: metadata.value.templateName,
      templateType: templateType.value,
      remark: metadata.value.remark,
      formDefinition:
        templateType.value === 'FORM' ? designerApi.getJson() : undefined,
      bpmnXml,
      designerData,
    });
    message.success($t('bpm.templatePage.saved'));
    if (templateId.value === undefined) {
      templateId.value = String(saved.id);
      await router.replace({
        name: 'BpmTemplateEditor',
        query: { mode: 'edit', id: String(saved.id) },
      });
    }
  } catch {
    // 请求错误沿用统一提示；BPMN 导出错误由画布事件提示，保留当前设计。
  } finally {
    saving.value = false;
  }
}

/** 将本地 BPMN 导入现有画布，不保存到服务器。 */
async function importFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) {
    processDocument.value = toProcessDocument(await file.text());
  }
}

/** 下载当前 BPMN 备份，复用现有设计器的导出校验。 */
async function downloadXml(): Promise<void> {
  const editor = bpmn.value;
  if (!editor) return;
  try {
    const xml = await editor.exportXml();
    const url = URL.createObjectURL(
      new Blob([xml], { type: 'application/xml;charset=utf-8' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${metadata.value.templateName || processDocument.value.key}.bpmn`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // 导出失败通过画布 error 事件提示。
  }
}

/** 画布失败沿用现有本地化提示，不清除正在编辑的内容。 */
function onBpmnError(operation: 'export' | 'import'): void {
  message.error($t(`bpm.designer.${operation}Error`));
}
onMounted(load);
</script>

<template>
  <div class="bg-background flex h-full min-h-0 flex-col p-4">
    <header
      class="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3"
    >
      <h2 class="text-lg font-semibold">
        {{ $t(`bpm.templatePage.types.${templateType}`) }}
      </h2>
      <div class="flex gap-2">
        <Button
          :size="getButtonSize as ButtonProps['size']"
          :disabled="saving"
          @click="router.push({ name: 'BpmTemplateList' })"
        >
          {{ $t('bpm.templatePage.backToList') }}
        </Button>
        <Button
          :size="getButtonSize as ButtonProps['size']"
          v-if="!previewOnly"
          :disabled="loading || !!error || bpmnBusy || saving || !ready"
          @click="togglePreview"
        >
          {{
            $t(
              preview
                ? 'bpm.templatePage.backToDesign'
                : 'bpm.templatePage.preview',
            )
          }}
        </Button>
        <Button
          :size="getButtonSize as ButtonProps['size']"
          v-if="canSave"
          type="primary"
          :loading="saving"
          :disabled="loading || !!error || bpmnBusy || !ready"
          @click="save"
        >
          {{ $t('bpm.templatePage.save') }}
        </Button>
      </div>
    </header>
    <Loading class="flex min-h-0 flex-1 flex-col" :spinning="loading || saving">
      <Alert v-if="error" type="error" :message="error" show-icon />
      <template v-else-if="!loading">
        <Form
          ref="metadataForm"
          layout="inline"
          :size="getFormSize as FormProps['size']"
          :model="metadata"
          :disabled="previewOnly || saving"
          class="mb-4 flex-wrap gap-y-2"
        >
          <FormItem
            name="templateName"
            :label="$t('bpm.templatePage.name')"
            :rules="[{ required: true, whitespace: true }]"
          >
            <Input
              v-model:value="metadata.templateName"
              :aria-label="$t('bpm.templatePage.name')"
              :maxlength="255"
              style="width: 250px"
            />
          </FormItem>
          <FormItem
            name="categoryId"
            :label="$t('bpm.templatePage.category')"
            :rules="[{ required: true }]"
          >
            <Select
              v-model:value="metadata.categoryId"
              :aria-label="$t('bpm.templatePage.category')"
              :options="categoryOptions"
              :show-search="{ optionFilterProp: 'label' }"
              style="width: 200px"
            />
          </FormItem>
          <FormItem name="remark" :label="$t('bpm.categoryPage.remark')">
            <Input
              v-model:value="metadata.remark"
              :aria-label="$t('bpm.categoryPage.remark')"
              :maxlength="500"
              style="width: 260px"
            />
          </FormItem>
        </Form>
        <div class="min-h-0 flex-1 overflow-auto">
          <template v-if="templateType === 'FORM'">
            <FormDesigner
              v-if="!previewOnly"
              v-show="!preview"
              :definition="definition"
              :config="{ showSaveBtn: false, showPreviewBtn: false }"
              height="100%"
              class="h-full min-h-[500px]"
              @ready="designerReady = true"
            />
            <FormRenderer
              v-if="preview && previewDefinition"
              v-model="formData"
              :definition="previewDefinition"
              class="mx-auto max-w-4xl p-6"
            />
          </template>
          <template v-else>
            <BpmnDesigner
              v-if="!previewOnly"
              v-show="!preview"
              ref="bpmn"
              :document="processDocument"
              class="h-full min-h-[500px]"
              :disabled="saving"
              @busy-change="bpmnBusy = $event"
              @imported="processReady = true"
              @error="onBpmnError"
              @new="processDocument = { ...BPM_INITIAL_DOCUMENT }"
              @import="fileInput?.click()"
              @download="downloadXml"
            />
            <BpmnViewer
              v-if="preview"
              :document="{
                key: String(templateId ?? 'template-preview'),
                xml: previewXml,
              }"
              class="h-full min-h-[500px]"
            />
            <input
              ref="fileInput"
              class="hidden"
              type="file"
              accept=".bpmn,.xml"
              @change="importFile"
            />
          </template>
        </div>
      </template>
    </Loading>
  </div>
</template>
