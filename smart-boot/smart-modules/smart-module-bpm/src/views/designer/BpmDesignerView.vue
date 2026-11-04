<script setup lang="ts">
/** 管理模型草稿、校验和发布；画布建模由 BpmnDesigner 负责。 */
import type { FormInstance } from 'antdv-next';

import type {
  BpmCategory,
  BpmModel,
  BpmValidationResult,
} from '../../types/bpm';
import type {
  BpmDesignerDocument,
  BpmDesignerHandle,
  BpmDesignerSelection,
} from '../../types/designer';

import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue';
import {
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  useRoute,
  useRouter,
} from 'vue-router';

import { Loading, Page, useVbenModal } from '@vben/common-ui';
import { $t } from '@vben/locales';
import { useAccessStore } from '@vben/stores';

import { SmartIconButton } from '@smart/components';
import {
  Alert,
  Drawer,
  Empty,
  Form,
  FormItem,
  Input,
  Select,
  Tag,
  TextArea,
} from 'antdv-next';

import { BPM_PERMISSIONS } from '../../permissions';
import { listBpmCategoriesApi } from '../category/BpmCategoryListView.api';
import { publishBpmModelApi } from '../model/BpmModelListView.api';
import BpmModelVersions from '../model/BpmModelVersions.vue';
import { readBpmDesignerContext } from '../model/model-route';
import {
  getBpmModelApi,
  saveBpmModelDraftApi,
  validateBpmModelApi,
} from './BpmDesignerView.api';

// 历史版本只加载 Viewer，不加载编辑画布及属性面板。
const BpmnDesigner = defineAsyncComponent(
  () => import('../../components/bpmn/BpmnDesigner.vue'),
);
const accessStore = useAccessStore();
const route = useRoute();
const router = useRouter();
const context = computed(() => {
  try {
    return readBpmDesignerContext(route.query);
  } catch {
    return undefined;
  }
});
const designer = ref<BpmDesignerHandle>();
const metadataForm = ref<FormInstance>();
const fileInput = ref<HTMLInputElement>();
const model = ref<BpmModel>();
const canvasDocument = ref<BpmDesignerDocument>();
const categories = ref<BpmCategory[]>([]);
const metadata = ref({ categoryId: '', modelName: '', remark: '' });
// 保留原分类 ID 的回显，目录中已移除或不可见的分类不被自动清空。
const categoryOptions = computed(() => {
  const options = categories.value.map((item) => ({
    value: String(item.id),
    label: `${item.categoryName} (${item.categoryCode})`,
  }));
  if (
    metadata.value.categoryId &&
    !options.some((item) => item.value === metadata.value.categoryId)
  ) {
    options.unshift({
      value: metadata.value.categoryId,
      label: metadata.value.categoryId,
    });
  }
  return options;
});
const modelKey = ref('BpmPreview');
const canvasBusy = ref(false);
// 页面操作串行执行，按钮和画布共用一个操作状态。
const operation = ref('');
const confirmingPublish = ref(false);
const busy = computed(
  () => canvasBusy.value || !!operation.value || confirmingPublish.value,
);
const keyLocked = computed(() => (model.value?.latestVersion ?? 0) > 0);
const editable = computed(() => model.value?.status !== 'SUSPENDED');
const canSave = computed(
  () =>
    editable.value &&
    accessStore.accessCodes.includes(
      model.value ? BPM_PERMISSIONS.model.update : BPM_PERMISSIONS.model.save,
    ),
);
const canValidate = computed(
  () =>
    editable.value &&
    accessStore.accessCodes.includes(BPM_PERMISSIONS.model.validate),
);
const canPublish = computed(
  () =>
    editable.value &&
    model.value?.status !== 'RETIRED' &&
    accessStore.accessCodes.includes(BPM_PERMISSIONS.model.publish),
);
const validation = ref<BpmValidationResult>();
const showVersions = ref(false);
const showMetadata = ref(false);
const showXml = ref(false);
const ready = ref(false);
const dirty = ref(false);
const error = ref('');
const notice = ref('');
const selection = ref<BpmDesignerSelection[]>([]);
const xmlText = ref('');
let pendingXml: string | undefined;
let resolveLeave: ((leave: boolean) => void) | undefined;

// Antdv Next 抽屉默认层级为 1000，覆盖与离开确认需在抽屉上方展示。
const [PublishModal, publishModal] = useVbenModal({
  fullscreenButton: false,
  zIndex: 1100,
  onConfirm: publish,
  onOpenChange: (open) => {
    confirmingPublish.value = open;
  },
});
const [ConfirmLeaveModal, confirmLeaveModal] = useVbenModal({
  fullscreenButton: false,
  zIndex: 1100,
  onConfirm: () => finishLeave(true),
  onCancel: () => finishLeave(false),
  onOpenChange: (open) => {
    if (!open) {
      finishLeave(false);
    }
  },
});
const [ConfirmImportModal, confirmImportModal] = useVbenModal({
  zIndex: 1100,
  onConfirm: () => {
    const xml = pendingXml;
    confirmImportModal.close();
    pendingXml = undefined;
    if (xml !== undefined) {
      void applyImport(xml);
    }
  },
  onOpenChange: (open) => {
    if (!open) {
      pendingXml = undefined;
    }
  },
});

// 最小可执行流程包含开始、结束和 DI；新建恢复初始 Key，不使用业务 Long ID。
const initialDocument = {
  key: 'BpmPreview',
  xml: `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
  id="Definitions_1" targetNamespace="https://smartboot.com/bpm">
  <bpmn:process id="BpmPreview" isExecutable="true">
    <bpmn:startEvent id="StartEvent_1" />
    <bpmn:endEvent id="EndEvent_1" />
    <bpmn:sequenceFlow id="Flow_1" sourceRef="StartEvent_1" targetRef="EndEvent_1" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="Diagram_1">
    <bpmndi:BPMNPlane id="Plane_1" bpmnElement="BpmPreview">
      <bpmndi:BPMNShape id="StartEvent_1_di" bpmnElement="StartEvent_1">
        <dc:Bounds x="180" y="180" width="36" height="36" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="EndEvent_1_di" bpmnElement="EndEvent_1">
        <dc:Bounds x="380" y="180" width="36" height="36" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="Flow_1_di" bpmnElement="Flow_1">
        <di:waypoint x="216" y="198" /><di:waypoint x="380" y="198" />
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`,
};

/** 初次加载建立干净基线；之后导入的本地文件属于未保存修改。 */
function onImported(key: string): void {
  if (ready.value) {
    dirty.value = true;
  }
  ready.value = true;
  modelKey.value = key;
  error.value = '';
  notice.value = '';
  validation.value = undefined;
}

/** 编辑后清除旧校验及成功提示，并保留未保存提醒。 */
function changed(): void {
  validation.value = undefined;
  dirty.value = true;
  notice.value = '';
  error.value = '';
}

/** 新建只替换流程图；已发布模型沿用原 Key。 */
function newDiagram(): void {
  const key = keyLocked.value
    ? (model.value?.modelKey ?? initialDocument.key)
    : initialDocument.key;
  requestImport(initialDocument.xml.split(initialDocument.key).join(key));
}

/** 有未保存修改时，先确认再覆盖当前画布。 */
function requestImport(xml: string): void {
  if (dirty.value) {
    pendingXml = xml;
    confirmImportModal.open();
  } else {
    void applyImport(xml);
  }
}

/** 从 XML 读取流程 Key；文档和扩展合法性由画布组件统一检查。 */
async function applyImport(xml: string): Promise<void> {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const key =
    document
      .getElementsByTagNameNS(
        'http://www.omg.org/spec/BPMN/20100524/MODEL',
        'process',
      )[0]
      ?.getAttribute('id') ?? '';
  try {
    await designer.value?.importXml({ key, xml });
  } catch {
    // 画布通过 error 事件提示，保留原图及未保存状态。
  }
}

/** 限制本地文件大小后读取 UTF-8；覆盖确认与文本导入共用。 */
async function importFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) {
    return;
  }
  if (file.size > 6_000_000) {
    error.value = $t('bpm.designer.fileError');
    return;
  }
  operation.value = 'reading';
  let xml: string;
  try {
    xml = new TextDecoder('utf-8', { fatal: true }).decode(
      await file.arrayBuffer(),
    );
  } catch {
    error.value = $t('bpm.designer.fileError');
    return;
  } finally {
    operation.value = '';
  }
  requestImport(xml);
}

/** 下载当前画布作为本地备份，不改变保存状态。 */
async function downloadXml(): Promise<void> {
  if (!designer.value) {
    return;
  }
  try {
    const xml = await designer.value.exportXml();
    const url = URL.createObjectURL(
      new Blob([xml], { type: 'application/xml;charset=utf-8' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${modelKey.value}.bpmn`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    // 等待浏览器接收下载后再释放地址。
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // 导出失败由画布 error 事件提示。
  }
}

/** 加载草稿失败时不挂载画布，避免以新流程覆盖后台模型。 */
async function loadDraft(): Promise<void> {
  if (context.value?.mode !== 'edit') {
    return;
  }
  operation.value = 'loading';
  error.value = '';
  try {
    const value = await getBpmModelApi(context.value.id);
    model.value = value ?? undefined;
    if (!value) {
      error.value = $t('bpm.draft.notFound');
      return;
    }
    metadata.value = {
      categoryId: String(value.categoryId),
      modelName: value.modelName,
      remark: value.remark ?? '',
    };
    modelKey.value = value.modelKey;
    if (value.status !== 'SUSPENDED') {
      canvasDocument.value = { key: value.modelKey, xml: value.bpmnXml };
    }
  } catch {
    // 后台请求错误由统一客户端提示，刷新按钮可重新加载。
  } finally {
    operation.value = '';
  }
}

/** 分类列表只增强选项；无查询权限或查询失败时仍可填写原分类 ID。 */
async function loadCategories(): Promise<void> {
  if (!accessStore.accessCodes.includes(BPM_PERMISSIONS.category.list)) {
    return;
  }
  operation.value = 'loading';
  try {
    categories.value = await listBpmCategoriesApi();
  } catch {
    // 沿用手动分类输入和统一请求提示，不再维护分类错误状态。
  } finally {
    operation.value = '';
  }
}

/** 保存当前画布与元数据；失败保留修改，成功后记录 ID 供后续更新使用。 */
async function saveDraft(): Promise<boolean> {
  if (!designer.value) {
    return false;
  }
  try {
    await metadataForm.value?.validateFields();
  } catch {
    showMetadata.value = true;
    return false;
  }
  operation.value = 'saving';
  notice.value = '';
  error.value = '';
  try {
    model.value = await saveBpmModelDraftApi({
      id: model.value?.id,
      ...metadata.value,
      modelKey: modelKey.value,
      bpmnXml: await designer.value.exportXml(),
      // 页面不生成 designerData，保留已有数据。
      designerData: model.value?.designerData ?? undefined,
    });
    validation.value = undefined;
    dirty.value = false;
    notice.value = $t('bpm.draft.saved');
    return true;
  } catch {
    // 请求由统一客户端提示；发布流程根据返回值停止。
    return false;
  } finally {
    operation.value = '';
  }
}

/** 校验当前画布，结果在下次编辑时清除。 */
async function validate(): Promise<void> {
  if (!designer.value) {
    return;
  }
  operation.value = 'validating';
  validation.value = undefined;
  notice.value = '';
  error.value = '';
  try {
    validation.value = await validateBpmModelApi({
      modelKey: modelKey.value,
      bpmnXml: await designer.value.exportXml(),
    });
  } catch {
    // 后台错误沿用统一请求提示，XML 导出错误由画布事件提示。
  } finally {
    operation.value = '';
  }
}

/** 发布前保存未提交内容；保存成功后再展示发布确认。 */
async function preparePublish(): Promise<void> {
  if (dirty.value || !model.value) {
    if (!canSave.value) {
      error.value = $t('bpm.release.saveRequired');
      return;
    }
    if (!(await saveDraft())) {
      return;
    }
  }
  publishModal.open();
}

/** 发布后台草稿并使用后端返回的真实版本号，不另行调用校验接口。 */
async function publish(): Promise<void> {
  const draft = model.value;
  if (!draft) {
    return;
  }
  operation.value = 'publishing';
  publishModal.close();
  notice.value = '';
  error.value = '';
  try {
    const version = await publishBpmModelApi(draft.id);
    model.value = {
      ...draft,
      status: 'PUBLISHED',
      latestVersion: version.version,
    };
    // 若后台草稿已被其他人修改，保留本地未保存提醒。
    dirty.value = draft.bpmnXml !== version.bpmnXml;
    validation.value = undefined;
    showVersions.value = false;
    notice.value = $t(
      dirty.value ? 'bpm.release.publishedDifferent' : 'bpm.release.published',
      { version: version.version },
    );
  } catch {
    // 发布失败保留本地内容，错误由统一请求客户端提示。
  } finally {
    operation.value = '';
  }
}

/** 新建保存后可重新打开该模型，进入常规编辑入口。 */
async function reopen(): Promise<void> {
  if (model.value) {
    await router.replace({
      path: route.path,
      query: { mode: 'edit', id: model.value.id },
    });
  }
}

/** 操作期间不切换页面，存在未保存修改时由用户决定是否离开。 */
function confirmLeave(): boolean | Promise<boolean> {
  if (busy.value || resolveLeave) {
    return false;
  }
  if (!dirty.value) {
    return true;
  }
  return new Promise<boolean>((resolve) => {
    resolveLeave = resolve;
    confirmLeaveModal.open();
  });
}

/** 完成导航确认并关闭弹窗；确认前不清除未保存状态。 */
function finishLeave(leave: boolean): void {
  const resolve = resolveLeave;
  resolveLeave = undefined;
  resolve?.(leave);
  confirmLeaveModal.close();
}
onBeforeRouteLeave(confirmLeave);
onBeforeRouteUpdate(confirmLeave);

/** 刷新或关闭浏览器时提醒未保存修改。 */
function beforeUnload(event: BeforeUnloadEvent): void {
  if (dirty.value || busy.value) {
    event.preventDefault();
    event.returnValue = '';
  }
}
onMounted(() => window.addEventListener('beforeunload', beforeUnload));
onBeforeUnmount(() => {
  finishLeave(false);
  window.removeEventListener('beforeunload', beforeUnload);
});

// 只监听模型入口；路由切换已由离开确认串行处理，不监听账号或维护请求版本号。
watch(
  context,
  async (ctx) => {
    model.value = undefined;
    canvasDocument.value = undefined;
    categories.value = [];
    metadata.value = {
      categoryId: ctx?.mode === 'create' ? (ctx.categoryId ?? '') : '',
      modelName: '',
      remark: '',
    };
    modelKey.value = initialDocument.key;
    ready.value = false;
    dirty.value = false;
    error.value = '';
    notice.value = '';
    validation.value = undefined;
    showVersions.value = false;
    showMetadata.value = false;
    showXml.value = false;
    metadataForm.value?.clearValidate();
    selection.value = [];
    xmlText.value = '';
    if (!ctx || ctx.mode === 'versions') {
      return;
    }
    if (ctx.mode === 'edit') {
      await loadDraft();
    } else {
      canvasDocument.value = initialDocument;
    }
    if (ctx.mode !== 'preview') {
      await loadCategories();
    }
  },
  { immediate: true },
);

/** 将画布 XML 输出到文本区，失败时保留原文本。 */
async function exportXml(): Promise<void> {
  if (!designer.value) {
    return;
  }
  try {
    xmlText.value = await designer.value.exportXml();
    error.value = '';
  } catch {
    // 导出失败由画布 error 事件提示。
  }
}
/** 首次打开时读取当前 XML；关闭再打开保留尚未导入的文本。 */
function openXml(): void {
  showXml.value = true;
  if (!xmlText.value) {
    void exportXml();
  }
}
</script>

<template>
  <Page auto-content-height content-class="!overflow-hidden !p-0">
    <PublishModal :title="$t('bpm.release.publish')">
      <p>{{ $t('bpm.release.confirmPublish') }}</p>
      <p class="mt-3 font-medium">
        {{ model?.modelName }} · {{ model?.modelKey }}
      </p>
    </PublishModal>
    <ConfirmLeaveModal :title="$t('bpm.draft.leaveTitle')">
      {{
        $t('bpm.draft.confirmLeave')
      }}
    </ConfirmLeaveModal>
    <ConfirmImportModal :title="$t('bpm.designer.confirmTitle')">
      {{
        $t('bpm.designer.confirmReplace')
      }}
    </ConfirmImportModal>

    <!-- 强制挂载表单，使顶部保存和发布即使未打开信息侧栏也能进行必填校验。 -->
    <Drawer
      v-if="
        context && context.mode !== 'preview' && context.mode !== 'versions'
      "
      v-model:open="showMetadata"
      :title="$t('bpm.designer.workspace.modelInfo')"
      :size="420"
      :styles="{ wrapper: { maxWidth: '100vw' } }"
      force-render
    >
      <p class="text-muted-foreground mb-6 text-sm leading-6">
        {{ $t('bpm.release.draftHint') }}
      </p>
      <Form
        ref="metadataForm"
        layout="vertical"
        :model="metadata"
        :disabled="busy || !editable || !canvasDocument"
        @finish="saveDraft"
      >
        <FormItem
          name="modelName"
          :label="$t('bpm.modelPage.name')"
          :rules="[{ required: true }]"
        >
          <Input
            v-model:value="metadata.modelName"
            data-field="draft-name"
            :maxlength="255"
            @change="changed"
          />
        </FormItem>
        <FormItem
          name="categoryId"
          :label="$t('bpm.category')"
          :rules="[{ required: true }]"
        >
          <Select
            v-if="categories.length"
            :value="metadata.categoryId || undefined"
            data-field="draft-category"
            :options="categoryOptions"
            :placeholder="$t('bpm.draft.chooseCategory')"
            :show-search="{ optionFilterProp: 'label' }"
            @update:value="metadata.categoryId = String($event)"
            @change="changed"
          />
          <Input
            v-else
            v-model:value="metadata.categoryId"
            data-field="draft-category"
            :maxlength="19"
            :placeholder="$t('bpm.draft.categoryId')"
            @change="changed"
          />
        </FormItem>
        <FormItem
          :label="$t('bpm.modelPage.key')"
          :extra="$t(keyLocked ? 'bpm.draft.keyLocked' : 'bpm.draft.keyHint')"
        >
          <Input
            :value="modelKey"
            readonly
            data-field="draft-key"
            :aria-label="$t('bpm.modelPage.key')"
          />
        </FormItem>
        <FormItem name="remark" :label="$t('bpm.draft.remark')">
          <TextArea
            v-model:value="metadata.remark"
            data-field="draft-remark"
            :maxlength="500"
            :rows="4"
            @change="changed"
          />
        </FormItem>
      </Form>
      <p
        v-if="model"
        class="text-muted-foreground border-t pt-4 text-xs break-all"
        data-field="model-id"
      >
        {{ $t('bpm.modelPage.modelId') }}: {{ model.id }}
      </p>
      <SmartIconButton
        v-if="
          context.mode === 'create' &&
            model &&
            accessStore.accessCodes.includes(BPM_PERMISSIONS.model.get) &&
            accessStore.accessCodes.includes(BPM_PERMISSIONS.model.update)
        "
        data-action="reopen-draft"
        pre-icon="ant-design:folder-open-outlined"
        :disabled="busy"
        @click="reopen"
      >
        {{ $t('bpm.draft.reopen') }}
      </SmartIconButton>
      <template #footer>
        <div class="flex flex-wrap justify-end gap-2">
          <SmartIconButton :disabled="busy" @click="showMetadata = false">
            {{
              $t('bpm.designer.workspace.returnToCanvas')
            }}
          </SmartIconButton>
          <SmartIconButton
            type="primary"
            pre-icon="ant-design:save-outlined"
            :loading="operation === 'saving'"
            :disabled="busy || !ready || !canSave"
            @click="saveDraft"
          >
            {{ $t('bpm.draft.save') }}
          </SmartIconButton>
        </div>
      </template>
    </Drawer>
    <Drawer
      v-model:open="showVersions"
      :title="$t('bpm.modelPage.versions')"
      :size="1000"
      :styles="{ wrapper: { maxWidth: '100vw' } }"
      destroy-on-hidden
    >
      <BpmModelVersions v-if="showVersions && model" :model-id="model.id" />
    </Drawer>
    <Drawer
      v-model:open="showXml"
      placement="bottom"
      :title="$t('bpm.designer.xmlText')"
      :size="440"
      :styles="{ wrapper: { maxHeight: '100dvh' } }"
    >
      <Form layout="vertical">
        <FormItem :label="$t('bpm.designer.workspace.xmlHint')" class="!mb-0">
          <TextArea
            v-model:value="xmlText"
            :aria-label="$t('bpm.designer.xmlText')"
            class="font-mono text-sm"
            :auto-size="{ minRows: 8, maxRows: 16 }"
            :disabled="busy || !ready || !editable"
            :spellcheck="false"
          />
        </FormItem>
      </Form>
      <template #footer>
        <div class="flex flex-wrap justify-end gap-2">
          <SmartIconButton
            :disabled="busy || !ready || !editable"
            pre-icon="ant-design:export-outlined"
            @click="exportXml"
          >
            {{ $t('bpm.designer.exportXml') }}
          </SmartIconButton>
          <SmartIconButton
            type="primary"
            :disabled="busy || !ready || !editable || !xmlText.trim()"
            pre-icon="ant-design:import-outlined"
            @click="requestImport(xmlText)"
          >
            {{ $t('bpm.designer.importXml') }}
          </SmartIconButton>
        </div>
      </template>
    </Drawer>

    <Alert
      v-if="!context"
      class="m-4"
      type="error"
      show-icon
      :title="$t('bpm.modelPage.invalidContext')"
    />
    <section
      v-else-if="context.mode === 'versions'"
      class="bg-card h-full overflow-auto p-4"
    >
      <BpmModelVersions :key="context.id" :model-id="context.id" />
    </section>
    <Loading
      v-else
      class="bpm-designer-page bg-background flex h-full min-h-0 flex-col overflow-hidden"
      :spinning="operation === 'loading'"
      :text="$t('bpm.loading')"
    >
      <header
        class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4 py-3"
      >
        <div class="bpm-designer-heading flex min-w-0 items-center gap-3">
          <span
            class="bg-primary/10 text-primary rounded-lg px-2 py-3 text-xs font-semibold tracking-wide"
            aria-hidden="true"
          >BPMN</span>
          <div class="min-w-0">
            <div class="mb-1 flex flex-wrap items-center gap-2">
              <h1 class="text-base font-semibold break-all">
                {{
                  metadata.modelName || $t('bpm.designer.workspace.untitled')
                }}
              </h1>
              <Tag v-if="context.mode === 'preview'" class="!m-0">
                {{
                  $t('bpm.designer.workspace.localPreview')
                }}
              </Tag>
              <Tag
                v-else-if="model"
                class="!m-0"
                :color="model.status === 'SUSPENDED' ? 'orange' : 'blue'"
              >
                {{ $t(`bpm.modelPage.statuses.${model.status}`) }}
              </Tag>
            </div>
            <p class="text-muted-foreground text-xs break-all">
              {{ $t('bpm.designer.workspace.title') }}
              <span aria-hidden="true">/</span> {{ modelKey }}
            </p>
          </div>
        </div>
        <div class="bpm-designer-actions flex flex-wrap items-center gap-2">
          <SmartIconButton
            v-if="context.mode !== 'preview'"
            data-action="model-info"
            pre-icon="ant-design:setting-outlined"
            :disabled="busy"
            @click="showMetadata = true"
          >
            {{ $t('bpm.designer.workspace.modelInfo') }}
          </SmartIconButton>
          <SmartIconButton
            data-action="show-xml"
            pre-icon="ant-design:code-outlined"
            :disabled="busy || !ready || !editable"
            @click="openXml"
          >
            XML
          </SmartIconButton>
          <template v-if="context.mode !== 'preview'">
            <SmartIconButton
              v-if="
                model &&
                  accessStore.accessCodes.includes(
                    BPM_PERMISSIONS.model.listVersions,
                  )
              "
              data-action="show-versions"
              pre-icon="ant-design:history-outlined"
              :disabled="busy"
              @click="showVersions = true"
            >
              {{ $t('bpm.designer.workspace.history') }}
            </SmartIconButton>
            <SmartIconButton
              v-if="canValidate"
              data-action="validate-model"
              pre-icon="ant-design:check-circle-outlined"
              :loading="operation === 'validating'"
              :disabled="busy || !ready"
              @click="validate"
            >
              {{ $t('bpm.designer.workspace.validate') }}
            </SmartIconButton>
            <SmartIconButton
              data-action="save-draft"
              pre-icon="ant-design:save-outlined"
              :type="canPublish ? 'default' : 'primary'"
              :loading="operation === 'saving'"
              :disabled="busy || !ready || !canSave"
              @click="saveDraft"
            >
              {{ $t('bpm.draft.save') }}
            </SmartIconButton>
            <SmartIconButton
              v-if="canPublish"
              type="primary"
              data-action="publish-model"
              pre-icon="ant-design:cloud-upload-outlined"
              :loading="operation === 'publishing'"
              :disabled="busy || !ready"
              @click="preparePublish"
            >
              {{ $t('bpm.release.publish') }}
            </SmartIconButton>
          </template>
        </div>
      </header>
      <div
        v-if="
          context.mode === 'preview' ||
            model?.status === 'SUSPENDED' ||
            validation ||
            notice ||
            error
        "
        class="max-h-40 shrink-0 space-y-2 overflow-y-auto border-b px-4 py-2"
      >
        <p
          v-if="context.mode === 'preview'"
          class="text-muted-foreground text-xs leading-5"
        >
          {{ $t('bpm.designer.previewNotice') }}
        </p>
        <Alert
          v-if="model?.status === 'SUSPENDED'"
          type="warning"
          show-icon
          :title="$t('bpm.draft.suspended')"
        />
        <Alert
          v-if="validation"
          data-field="validation"
          :type="validation.valid ? 'success' : 'error'"
          show-icon
          :title="
            $t(validation.valid ? 'bpm.release.valid' : 'bpm.release.invalid')
          "
        >
          <template v-if="!validation.valid" #description>
            <ul class="list-inside list-disc space-y-1">
              <li v-for="(item, index) in validation.errors" :key="index">
                {{ item }}
              </li>
            </ul>
          </template>
        </Alert>
        <Alert v-if="notice" type="success" show-icon :title="notice" />
        <Alert v-if="error" type="error" show-icon :title="error" />
      </div>
      <BpmnDesigner
        v-if="canvasDocument"
        :key="route.fullPath"
        ref="designer"
        class="min-h-0 flex-1"
        :document="canvasDocument"
        :disabled="!!operation || confirmingPublish || !editable"
        :key-locked="keyLocked"
        @new="newDiagram"
        @import="fileInput?.click()"
        @download="downloadXml"
        @busy-change="canvasBusy = $event"
        @change="changed"
        @key-change="modelKey = $event"
        @imported="onImported"
        @selection-change="selection = $event"
        @error="error = $t(`bpm.designer.${$event}Error`)"
      />
      <div v-else class="flex min-h-0 flex-1 items-center justify-center p-6">
        <Empty
          v-if="!busy"
          :image="Empty.PRESENTED_IMAGE_SIMPLE"
          :description="
            $t(
              model?.status === 'SUSPENDED'
                ? 'bpm.draft.suspended'
                : 'bpm.draft.loadFailed',
            )
          "
        >
          <SmartIconButton
            v-if="context.mode === 'edit' && model?.status !== 'SUSPENDED'"
            pre-icon="ant-design:reload-outlined"
            @click="loadDraft"
          >
            {{ $t('bpm.refresh') }}
          </SmartIconButton>
        </Empty>
      </div>
      <input
        ref="fileInput"
        type="file"
        accept=".bpmn,.xml,application/xml,text/xml"
        class="hidden"
        :disabled="busy"
        @change="importFile"
      />
      <footer
        class="text-muted-foreground flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t px-4 py-2 text-xs"
        aria-live="polite"
      >
        <span class="flex items-center gap-2"><Tag class="!m-0" :color="dirty ? 'orange' : 'default'">{{
          $t(
            busy
              ? 'bpm.loading'
              : dirty
                ? 'bpm.designer.changed'
                : 'bpm.designer.ready',
          )
        }}</Tag><span>{{ $t('bpm.designer.workspace.canvasHint') }}</span></span>
        <span class="max-w-full break-all">{{ $t('bpm.designer.selection') }}:
          {{
            selection.map((item) => item.name || item.id).join(', ') ||
              $t('bpm.designer.properties.process')
          }}</span>
      </footer>
    </Loading>
  </Page>
</template>

<style scoped>
.bpm-designer-heading {
  flex: 1 1 240px;
}

@media (max-width: 640px) {
  .bpm-designer-actions {
    width: 100%;
  }

  .bpm-designer-actions :deep(button) {
    min-height: 44px;
  }
}
</style>
