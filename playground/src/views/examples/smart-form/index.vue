<script setup lang="ts">
import type {
  SmartFormData,
  SmartFormDefinition,
} from '@vben/plugins/smart-form-renderer';

import { ref, shallowRef } from 'vue';

import { Page } from '@vben/common-ui';
import { useSmartFormDesigner } from '@vben/plugins/smart-form-designer';
import { useSmartFormRenderer } from '@vben/plugins/smart-form-renderer';

import { Button, Card, Input, message, Switch } from 'antdv-next';

/** 通用表单示例，串联设计、应用定义、填写与校验。 */
defineOptions({ name: 'SmartFormExample' });

const [FormDesigner, designerApi] = useSmartFormDesigner();
const [FormRenderer, rendererApi] = useSmartFormRenderer();
const definition = shallowRef<SmartFormDefinition>(createExampleDefinition());
const data = ref<SmartFormData>({});
const designerReady = ref(false);
const rendererReady = ref(false);
const readonly = ref(false);
const submitResult = ref('');
const definitionJson = ref('');

/** 创建独立的示例定义，用于首次加载和恢复设计器。 */
function createExampleDefinition(): SmartFormDefinition {
  return {
    rule: [
      {
        type: 'input',
        field: 'applicant',
        title: '申请人',
        effect: { required: true },
        props: { placeholder: '请输入申请人' },
      },
      {
        type: 'select',
        field: 'expenseType',
        title: '报销类型',
        effect: { required: true },
        options: [
          { label: '差旅费', value: 'travel' },
          { label: '办公用品', value: 'office' },
        ],
      },
      {
        type: 'inputNumber',
        field: 'amount',
        title: '报销金额',
        effect: { required: true },
        props: { min: 0, precision: 2 },
      },
      { type: 'input', field: 'remark', title: '备注' },
      {
        type: 'group',
        field: 'items',
        title: '费用明细',
        props: {
          rule: [
            { type: 'input', field: 'name', title: '项目名称' },
            {
              type: 'inputNumber',
              field: 'amount',
              title: '金额',
              props: { min: 0, precision: 2 },
            },
          ],
        },
      },
    ],
    option: { form: { layout: 'vertical' } },
  };
}

/**
 * 将设计结果应用到渲染器，保留当前填写数据。
 * @param value 设计器导出的表单定义
 */
function applyDefinition(value: SmartFormDefinition): void {
  definition.value = value;
  submitResult.value = '';
  message.success('已应用表单设计');
}

/** 通过设计器 API 导出当前定义，并应用到下方表单。 */
function applyDesign(): void {
  applyDefinition(designerApi.getDefinition());
}

/** 导出当前设计为可保存的 JSON 文本，保持规则中的特殊值。 */
function exportJson(): void {
  definitionJson.value = designerApi.getJson();
}

/** 将 JSON 文本恢复到设计器和渲染器；解析失败时提示并保留原定义。 */
function importJson(): void {
  try {
    designerApi.setJson(definitionJson.value);
    data.value = {};
    applyDefinition(designerApi.getDefinition());
  } catch (error) {
    message.error(error instanceof Error ? error.message : '导入表单定义失败');
  }
}

/** 演示使用 API 加载定义，同时重置填写数据和提交结果。 */
function restoreExample(): void {
  designerApi.setDefinition(createExampleDefinition());
  definition.value = designerApi.getDefinition();
  data.value = {};
  readonly.value = false;
  submitResult.value = '';
}

/** 替换 v-model，演示基础字段和一层明细数据的回显。 */
function fillExampleData(): void {
  data.value = {
    applicant: '张三',
    expenseType: 'travel',
    amount: 380,
    remark: '客户现场交流',
    items: [
      { name: '交通费', amount: 280 },
      { name: '餐费', amount: 100 },
    ],
  };
}

/** 校验通过后展示 API 读取的数据；此示例不发送业务请求。 */
async function submit(): Promise<void> {
  submitResult.value = '';
  try {
    await rendererApi.validate();
    submitResult.value = JSON.stringify(rendererApi.getData(), null, 2);
    message.success('校验通过');
  } catch {
    message.warning('校验未通过，请完善表单内容');
  }
}
</script>

<template>
  <Page
    title="表单设计与渲染"
    description="编辑表单后应用到渲染器，体验填写、数据回显、校验和只读展示。"
  >
    <Card class="mb-5" title="表单设计器">
      <div class="mb-4 flex flex-wrap gap-3">
        <Button type="primary" :disabled="!designerReady" @click="applyDesign">
          应用到表单
        </Button>
        <Button :disabled="!designerReady" @click="restoreExample">
          恢复示例
        </Button>
      </div>
      <FormDesigner
        :definition="definition"
        :height="550"
        :config="{ showSaveBtn: true, showAi: false }"
        @ready="designerReady = true"
        @save="applyDefinition"
      />
    </Card>

    <Card class="mb-5" title="定义 JSON">
      <div class="mb-4 flex flex-wrap gap-3">
        <Button :disabled="!designerReady" @click="exportJson">
          导出定义 JSON
        </Button>
        <Button
          :disabled="!designerReady || !definitionJson.trim()"
          @click="importJson"
        >
          导入并应用 JSON
        </Button>
      </div>
      <Input.TextArea
        v-model:value="definitionJson"
        aria-label="表单定义 JSON"
        :rows="8"
        :spellcheck="false"
        placeholder="先导出当前设计，或粘贴此前导出的 JSON，再导入恢复表单。"
      />
    </Card>

    <Card class="mb-5" title="表单渲染器">
      <div class="mb-4 flex flex-wrap items-center gap-3">
        <Button @click="fillExampleData">回填示例数据</Button>
        <Button @click="data = {}">清空数据</Button>
        <span>只读模式</span>
        <Switch v-model:checked="readonly" />
        <Button
          type="primary"
          :disabled="!rendererReady || readonly"
          @click="submit"
        >
          校验并提交
        </Button>
      </div>
      <FormRenderer
        v-model="data"
        :definition="definition"
        :readonly="readonly"
        @ready="rendererReady = true"
      />
    </Card>

    <div class="grid gap-5 lg:grid-cols-2">
      <Card title="当前填写数据（v-model）">
        <pre class="max-h-96 overflow-auto rounded bg-muted p-4">{{
          JSON.stringify(data, null, 2)
        }}</pre>
      </Card>
      <Card title="提交结果">
        <pre class="max-h-96 overflow-auto rounded bg-muted p-4">{{
          submitResult || '校验通过后，在此显示提交数据'
        }}</pre>
      </Card>
    </div>
  </Page>
</template>
