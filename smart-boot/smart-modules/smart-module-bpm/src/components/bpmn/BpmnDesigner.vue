<script setup lang="ts">
/** 最小编辑画布：封装导入、导出及生命周期，业务请求和 dirty 状态由页面管理。 */
import type Modeling from 'bpmn-js/lib/features/modeling/Modeling';
import type { Element } from 'bpmn-js/lib/model/Types';

import type {
  BpmBasicProperties,
  BpmDesignerDocument,
  BpmDesignerHandle,
  BpmDesignerSelection,
  BpmPropertyChange,
} from '../../types/designer';

import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';

import { Loading } from '@vben/common-ui';
import { $t, i18n } from '@vben/locales';

import Modeler from 'bpmn-js/lib/Modeler';

import PropertyPanel from '../../views/designer/components/PropertyPanel.vue';
import BpmnToolbar from './BpmnToolbar.vue';
import {
  decodeAssigneeRules,
  encodeAssigneeRules,
} from './extensions/assignee-rule-codec';
import { buildCondition, parseCondition } from './extensions/condition';
import { bpmPaletteModule } from './extensions/palette';
import { bpmRulesModule } from './extensions/rules';
import {
  decodeTaskActions,
  encodeTaskActions,
} from './extensions/task-action-codec';
import { bpmTranslateModule } from './extensions/translate';
import {
  assertBpmnExtensions,
  bpmModdleExtensions,
} from './extensions/xml-extensions';

import 'bpmn-js/dist/assets/diagram-js.css';
import 'bpmn-js/dist/assets/bpmn-js.css';
import 'bpmn-js/dist/assets/bpmn-font/css/bpmn.css';

const props = defineProps<{
  document: BpmDesignerDocument;
  disabled?: boolean;
  keyLocked?: boolean;
}>();
const emit = defineEmits<{
  new: [];
  import: [];
  download: [];
  imported: [key: string];
  change: [];
  keyChange: [key: string];
  busyChange: [busy: boolean];
  selectionChange: [selection: BpmDesignerSelection[]];
  error: [operation: 'export' | 'import'];
}>();
const host = ref<HTMLDivElement>();
const busy = ref(false);
const ready = ref(false);
const canUndo = ref(false);
const canRedo = ref(false);
const zoom = ref(1);
const properties = shallowRef<BpmBasicProperties>();
const propertyError = ref('');
const instances = new Set<Modeler>();
let modeler: Modeler | undefined;
let requestId = 0;
let disposed = false;

/** 从 bpmn-js 原生命令栈同步按钮状态，避免单独维护一套历史记录。 */
function syncHistory(): void {
  const stack = modeler?.get<{
    canUndo: () => boolean;
    canRedo: () => boolean;
  }>('commandStack');
  canUndo.value = stack?.canUndo() ?? false;
  canRedo.value = stack?.canRedo() ?? false;
}

/** 同步只读属性和选择快照；撤销、重做及直接编辑名称后始终从模型重新读取。 */
function syncProperties(): void {
  if (!modeler) {
    return;
  }
  const selection = modeler.get<{ get: () => Element[] }>('selection').get();
  const registry = modeler.get<{ get: (id: string) => Element | undefined }>(
    'elementRegistry',
  );
  const selected = selection
    .map((element) => element.labelTarget ?? element)
    .filter((element) => registry.get(element.id) === element);
  const root = modeler
    .get<{ getRootElement: () => Element }>('canvas')
    .getRootElement();
  let element: Element | undefined;
  if (selected.length === 0) {
    element = root;
  } else if (selected.length === 1) {
    element = selected[0];
  }
  const canCondition =
    element?.type === 'bpmn:SequenceFlow' &&
    element.source?.type === 'bpmn:ExclusiveGateway';
  const actionExtension =
    element?.type === 'bpmn:UserTask'
      ? element.businessObject.extensionElements?.values?.find(
          (value: { $type: string }) => value.$type === 'task:Actions',
        )
      : undefined;
  properties.value = element
    ? {
        id: element.id,
        type: element.type,
        name: element.businessObject.name ?? '',
        assignees:
          element.type === 'bpmn:UserTask'
            ? {
                rules: element.businessObject.extensionElements?.values?.some(
                  (value: { $type: string }) =>
                    value.$type === 'rule:AssigneeRules',
                )
                  ? decodeAssigneeRules(
                      element.businessObject.extensionElements.values.find(
                        (value: { $type: string }) =>
                          value.$type === 'rule:AssigneeRules',
                      ).body,
                    )
                  : [],
                native:
                  element.businessObject.get('flowable:assignee') ||
                  element.businessObject.get('flowable:candidateUsers')
                    ? {
                        assignee:
                          element.businessObject.get('flowable:assignee') ?? '',
                        candidateUsers:
                          element.businessObject.get(
                            'flowable:candidateUsers',
                          ) ?? '',
                      }
                    : undefined,
              }
            : undefined,
        actions:
          element.type === 'bpmn:UserTask'
            ? {
                values: actionExtension
                  ? decodeTaskActions(actionExtension.body)
                  : ['APPROVE', 'REJECT'],
                implicit: !actionExtension,
              }
            : undefined,
        formEditable:
          element.type === 'bpmn:UserTask'
            ? element.businessObject.get('task:formEditable') === true
            : undefined,
        canCondition,
        canDefault: canCondition && (element.source?.outgoing?.length ?? 0) > 1,
        isDefault:
          canCondition &&
          element.source?.businessObject.default === element.businessObject,
        condition: element.businessObject.conditionExpression
          ? parseCondition(
              element.businessObject.conditionExpression.body ?? '',
            )
          : undefined,
      }
    : undefined;
  propertyError.value = '';
  emit('keyChange', root.id);
  emit(
    'selectionChange',
    selected.map((element) => ({
      id: element.id,
      type: element.type,
      name: element.businessObject.name,
    })),
  );
}

/**
 * 将面板操作直接交给原生命令；验证失败时不修改模型和命令栈。
 * @param change 面板提交的具体操作，针对当前快照元素
 * @returns 无返回值；校验或命令失败在面板显示本地化错误，不向页面抛出
 */
function applyProperties(change: BpmPropertyChange): void {
  if (!modeler || busy.value || props.disabled || !properties.value) {
    return;
  }
  const current = properties.value;
  const registry = modeler.get<{ get: (id: string) => Element | undefined }>(
    'elementRegistry',
  );
  const element = registry.get(current.id);
  if (!element) {
    return;
  }
  const modeling = modeler.get<Modeling>('modeling');
  propertyError.value = '';
  if (change.kind === 'basic') {
    const pattern =
      element.type === 'bpmn:Process'
        ? /^[A-Za-z][A-Za-z0-9_-]{0,254}$/
        : /^[A-Za-z_][A-Za-z0-9_.-]{0,254}$/;
    if (!pattern.test(change.id) || change.id.trim() !== change.id) {
      propertyError.value = 'invalidId';
      return;
    }
    if (
      element.type === 'bpmn:Process' &&
      props.keyLocked &&
      change.id !== element.id
    ) {
      propertyError.value = 'keyLocked';
      return;
    }
    // moddle 包含 definitions/DI；画布注册表还包含未写入 XML 的外部标签，必须同时检查。
    const assigned = modeler
      .get<{ ids: { assigned: (id: string) => unknown } }>('moddle')
      .ids.assigned(change.id);
    if (change.id !== element.id && (assigned || registry.get(change.id))) {
      propertyError.value = 'duplicateId';
      return;
    }
    if (change.name.includes('${') || change.name.includes('#{')) {
      propertyError.value = 'invalidName';
      return;
    }
    if (
      change.id === element.id &&
      change.name === (element.businessObject.name ?? '')
    ) {
      return;
    }
    try {
      modeling.updateProperties(element, {
        id: change.id,
        name: change.name || undefined,
      });
    } catch {
      propertyError.value = 'updateFailed';
    }
    return;
  }
  if (change.kind === 'formEditable') {
    if (element.type === 'bpmn:UserTask') {
      // 使用原生命令保存，切换节点、撤销和复制均保留整表编辑开关。
      modeling.updateProperties(element, { 'task:formEditable': change.value });
    }
    return;
  }
  if (change.kind === 'assignees' || change.kind === 'actions') {
    if (element.type !== 'bpmn:UserTask') {
      return;
    }
    const bo = element.businessObject;
    const hasNative =
      bo.get('flowable:assignee') || bo.get('flowable:candidateUsers');
    if (change.kind === 'assignees' && hasNative && !change.replaceNative) {
      propertyError.value = 'nativeAssignment';
      return;
    }
    try {
      const isAssignees = change.kind === 'assignees';
      const type = isAssignees ? 'rule:AssigneeRules' : 'task:Actions';
      const body =
        change.kind === 'assignees'
          ? encodeAssigneeRules(change.rules)
          : encodeTaskActions(change.actions);
      const oldValues = bo.extensionElements?.values ?? [];
      if (
        (!isAssignees || !hasNative) &&
        oldValues.find(
          (value: { $type: string; body?: string }) => value.$type === type,
        )?.body === body
      ) {
        return;
      }
      const moddle = modeler.get<{
        create: (
          type: string,
          attrs: Record<string, unknown>,
        ) => Element['businessObject'];
      }>('moddle');
      // 两类扩展共用同一写入点；复制另一扩展，避免修改旧容器/parent 破坏撤销和大 ID 原文。
      const values = oldValues
        .filter((value: { $type: string }) => value.$type !== type)
        .map((value: { $type: string; version: string; body: string }) =>
          moddle.create(value.$type, {
            version: value.version,
            body: value.body,
          }),
        );
      values.push(moddle.create(type, { version: '1', body }));
      const extensions = moddle.create('bpmn:ExtensionElements', { values });
      extensions.$parent = bo;
      for (const value of values) {
        value.$parent = extensions;
      }
      // 仅应用审批人规则时清除互斥的原生分配；应用动作完整保留旧分配。
      modeling.updateProperties(element, {
        extensionElements: extensions,
        ...(isAssignees
          ? {
              'flowable:assignee': undefined,
              'flowable:candidateUsers': undefined,
            }
          : {}),
      });
    } catch {
      propertyError.value =
        change.kind === 'assignees' ? 'invalidAssignee' : 'invalidActions';
    }
    return;
  }
  if (!current.canCondition) {
    return;
  }
  try {
    if (change.kind === 'default') {
      if (!current.canDefault || current.isDefault) {
        return;
      }
      // 原生 ReplaceConnectionBehavior 同一历史事务内清除新默认出口的条件。
      modeling.updateProperties(element.source, {
        default: element.businessObject,
      });
    } else {
      if (current.isDefault) {
        return;
      }
      const body = change.condition
        ? buildCondition(change.condition)
        : undefined;
      if (body === element.businessObject.conditionExpression?.body) {
        return;
      }
      const expression =
        body === undefined
          ? undefined
          : modeler
              .get<{
                create: (type: string, attrs: { body: string }) => unknown;
              }>('moddle')
              .create('bpmn:FormalExpression', { body });
      modeling.updateProperties(element, { conditionExpression: expression });
    }
  } catch {
    propertyError.value =
      change.kind === 'condition' ? 'invalidCondition' : 'updateFailed';
  }
}

/** 执行原生撤销或重做；忙碌和页面文件读取期间禁止改变图形。 */
function history(action: 'redo' | 'undo'): void {
  if (!modeler || busy.value || props.disabled) {
    return;
  }
  const stack = modeler.get<{ undo: () => void; redo: () => void }>(
    'commandStack',
  );
  if (action === 'undo' ? canUndo.value : canRedo.value) {
    stack[action]();
  }
}

/** 调整视口；居中适应画布，按钮缩放限定 20%～400%，不产生模型修改。 */
function zoomCanvas(action: 'center' | 'in' | 'out'): void {
  if (!modeler || busy.value || props.disabled) {
    return;
  }
  const canvas = modeler.get<{
    zoom: (scale?: 'fit-viewport' | number, center?: 'auto') => number;
  }>('canvas');
  if (action === 'center') {
    canvas.zoom('fit-viewport', 'auto');
  } else {
    canvas.zoom(
      Math.min(
        4,
        Math.max(0.2, canvas.zoom() * (action === 'in' ? 1.2 : 1 / 1.2)),
      ),
    );
  }
}

/** 统一释放监听器和 DOM；卸载与过期异步导入可能重复清理同一实例。 */
function destroy(instance: Modeler): void {
  if (instances.delete(instance)) {
    instance.destroy();
  }
}

/**
 * 在临时容器完成导入后再替换原图，避免失败导入清空用户已有内容。
 * @param document 待导入文档
 * @returns 是否成功替换；过期导入返回 false
 * @throws 导入失败；错误事件仅传操作类型，避免展示完整 XML 或第三方异常堆栈
 */
async function importXml(document: BpmDesignerDocument): Promise<boolean> {
  if (disposed || !host.value) {
    return false;
  }
  const currentRequest = ++requestId;
  busy.value = true;
  emit('busyChange', true);
  const staging = window.document.createElement('div');
  Object.assign(staging.style, {
    position: 'absolute',
    inset: '0',
    visibility: 'hidden',
  });
  host.value.append(staging);
  let candidate: Modeler | undefined;
  try {
    // 与后端字符限制一致；扩展预检在创建新实例前拒绝不支持的内容，原图保持不变。
    if (!document.xml.trim() || document.xml.length > 2_000_000) {
      throw new Error('Invalid BPMN XML size');
    }
    assertBpmnExtensions(document.xml);
    candidate = new Modeler({
      container: staging,
      moddleExtensions: bpmModdleExtensions,
      additionalModules: [bpmTranslateModule, bpmRulesModule, bpmPaletteModule],
    });
    instances.add(candidate);
    const { warnings } = await candidate.importXML(document.xml);
    if (disposed || currentRequest !== requestId) {
      return false;
    }
    if (warnings.length > 0) {
      throw new Error('Unsupported BPMN XML');
    }
    const root = candidate
      .get<{ getRootElement: () => Element }>('canvas')
      .getRootElement();
    if (
      !/^[A-Za-z][A-Za-z0-9_-]{0,254}$/.test(document.key) ||
      document.key.trim() !== document.key ||
      root.id !== document.key ||
      // 首次发布可能发生在本页修改 Key 之后；锁定当前画布 Key，不能比较最初导入的旧 Key。
      (props.keyLocked &&
        document.key !==
          (modeler
            ? modeler
                .get<{ getRootElement: () => Element }>('canvas')
                .getRootElement().id
            : props.document.key))
    ) {
      throw new Error('BPMN process key mismatch');
    }

    candidate.attachTo(host.value);
    candidate
      .get<{ zoom: (scale: string, center: string) => number }>('canvas')
      .zoom('fit-viewport', 'auto');
    if (modeler) {
      destroy(modeler);
    }
    modeler = candidate;
    ready.value = true;
    syncHistory();
    zoom.value = modeler.get<{ zoom: () => number }>('canvas').zoom();
    modeler.on('commandStack.changed', () => {
      syncHistory();
      syncProperties();
      emit('change');
    });
    modeler.on(
      'canvas.viewbox.changed',
      ({ viewbox }: { viewbox: { scale: number } }) => {
        zoom.value = viewbox.scale;
      },
    );
    modeler.on('selection.changed', syncProperties);
    syncProperties();
    emit('imported', document.key);
    return true;
  } catch (error) {
    if (disposed || currentRequest !== requestId) {
      return false;
    }
    emit('error', 'import');
    throw error;
  } finally {
    if (candidate && candidate !== modeler) {
      destroy(candidate);
    }
    staging.remove();
    if (!disposed && currentRequest === requestId) {
      busy.value = false;
      emit('busyChange', false);
    }
  }
}

/**
 * 导出当前图形；导出期间禁止交互，避免 XML 对应的内容不明确。
 * @returns 完整 XML；导出不清除页面 dirty
 * @throws 尚未就绪、忙碌、已卸载、文档被替换或导出失败
 */
async function exportXml(): Promise<string> {
  const current = modeler;
  const currentRequest = requestId;
  // 被忙碌状态拒绝的调用不能进入 finally 清除另一次导入/导出的锁定状态。
  if (disposed || busy.value || !current) {
    if (!disposed) {
      emit('error', 'export');
    }
    throw new Error('Canvas is not ready');
  }
  busy.value = true;
  emit('busyChange', true);
  try {
    const { xml } = await current.saveXML({ format: true });
    if (
      !xml ||
      xml.length > 2_000_000 ||
      disposed ||
      current !== modeler ||
      currentRequest !== requestId
    ) {
      throw new Error('Canvas changed during export');
    }
    assertBpmnExtensions(xml);
    return xml;
  } catch (error) {
    if (!disposed) {
      emit('error', 'export');
    }
    throw error;
  } finally {
    if (!disposed && currentRequest === requestId) {
      busy.value = false;
      emit('busyChange', false);
    }
  }
}

// 发布状态变为锁定时丢弃旧草稿历史，避免通过撤销已记录的改 Key 命令绕过只读输入。
watch(
  () => props.keyLocked,
  (locked) => {
    if (locked && modeler) {
      // 清理历史没有改变 XML，不触发页面 dirty。
      modeler
        .get<{ clear: (emit?: boolean) => void }>('commandStack')
        .clear(false);
      syncHistory();
    }
  },
);

// 官方 i18n.changed 通知可刷新工具箱；关闭已缓存的上下文菜单，重开时使用新语言，保留撤销历史。
watch(i18n.global.locale, () => {
  modeler?.get<{ close: () => void }>('contextPad').close();
  modeler?.get<{ close: () => void }>('popupMenu').close();
  modeler
    ?.get<{ fire: (event: string) => void }>('eventBus')
    .fire('i18n.changed');
});

onMounted(() => {
  watch(
    () => [props.document.key, props.document.xml],
    () => {
      // 父组件通过 error 事件展示失败；避免 watcher 产生未处理的 Promise rejection。
      void importXml(props.document).catch(() => {});
    },
    { immediate: true },
  );
});

onBeforeUnmount(() => {
  disposed = true;
  requestId++;
  instances.forEach((instance) => destroy(instance));
  modeler = undefined;
});

defineExpose<BpmDesignerHandle>({ importXml, exportXml });
</script>

<template>
  <div
    class="bpmn-workspace bg-background flex min-w-0 flex-col overflow-hidden"
    :aria-busy="busy || disabled"
  >
    <BpmnToolbar
      :disabled="busy || !ready || disabled === true"
      :can-undo="canUndo"
      :can-redo="canRedo"
      :zoom="zoom"
      @new="emit('new')"
      @import="emit('import')"
      @download="emit('download')"
      @undo="history('undo')"
      @redo="history('redo')"
      @zoom-in="zoomCanvas('in')"
      @zoom-out="zoomCanvas('out')"
      @center="zoomCanvas('center')"
    />
    <div class="bpmn-designer-body">
      <Loading
        class="bpmn-designer overflow-hidden"
        :spinning="busy"
        :text="$t('bpm.loading')"
      >
        <div
          ref="host"
          class="bpmn-designer-host"
          :inert="busy || !ready || disabled"
          :aria-label="$t('bpm.designer.workspace.diagram')"
        ></div>
      </Loading>
      <PropertyPanel
        :properties="properties"
        :disabled="busy || !ready || disabled === true"
        :key-locked="keyLocked === true"
        :error="propertyError"
        @apply="applyProperties"
      />
    </div>
  </div>
</template>

<style scoped>
.bpmn-designer-body {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) 340px;
  min-height: 0;
  overflow: hidden;
}

.bpmn-designer {
  position: relative;
  min-width: 0;
  min-height: 0;

  /* BPMN SVG 保持浅色纸面，避免深色主题改变节点与连线的含义和对比度。 */
  color: var(--bpmn-canvas-foreground, #222);
  background-color: var(--bpmn-canvas-background, #fff);
  background-image: radial-gradient(
    color-mix(in srgb, currentcolor 14%, transparent) 0.7px,
    transparent 0.7px
  );
  background-size: 20px 20px;
}

.bpmn-designer-host {
  position: absolute;
  inset: 0;
}

.bpmn-designer-host[inert] {
  pointer-events: none;
}

@media (max-width: 1024px) {
  .bpmn-designer-body {
    grid-template-columns: minmax(0, 1fr);
    overflow-y: auto;
  }

  .bpmn-designer {
    min-height: 420px;
  }
}
</style>
