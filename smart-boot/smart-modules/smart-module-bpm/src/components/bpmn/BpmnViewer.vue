<script setup lang="ts">
/** 独立只读画布：不加载建模工具、属性面板或业务 API，高亮只作用于 SVG 样式。 */
import type { Element } from 'bpmn-js/lib/model/Types';

import type {
  BpmViewerDocument,
  BpmViewerHandle,
  BpmViewerHighlights,
  BpmViewerState,
} from '../../types/viewer';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { Loading } from '@vben/common-ui';
import { $t, i18n } from '@vben/locales';

import { Alert, Empty, Tag } from 'antdv-next';
import Viewer from 'bpmn-js/lib/Viewer';

import BpmnToolbar from './BpmnToolbar.vue';
import { bpmTranslateModule } from './extensions/translate';
import { bpmModdleExtensions } from './extensions/xml-extensions';

import 'bpmn-js/dist/assets/diagram-js.css';
import 'bpmn-js/dist/assets/bpmn-js.css';

/** 只使用 Viewer 的查看能力；不从 diagram-js 引入额外直接依赖。 */
interface ViewerCanvas {
  zoom(scale?: 'fit-viewport' | number, center?: 'auto'): number;
  resized(): void;
  scrollToElement(id: string): void;
  addMarker(id: string, marker: string): void;
  removeMarker(id: string, marker: string): void;
}

const props = defineProps<{
  document: BpmViewerDocument;
  highlights?: BpmViewerHighlights;
}>();
const emit = defineEmits<{
  imported: [key: string];
  error: [operation: 'import'];
}>();
const host = ref<HTMLDivElement>();
const busy = ref(false);
const ready = ref(false);
const failed = ref(false);
const missing = ref(false);
const zoom = ref(1);
const instances = new Set<Viewer>();
// 固定状态集合同时限制 marker 类名；外部异常状态按 unknown 展示，不拼接任意 CSS 类。
const states: BpmViewerState[] = [
  'active',
  'completed',
  'rejected',
  'cancelled',
  'unknown',
];
// 图例使用与画布高亮对应的语义色，文字同时说明状态，避免仅靠颜色区分。
const stateColors: Record<BpmViewerState, string> = {
  active: 'blue',
  completed: 'green',
  rejected: 'red',
  cancelled: 'gold',
  unknown: 'default',
};
let viewer: undefined | Viewer;
let requestId = 0;
let disposed = false;
let focusedId: string | undefined;
let marked: { id: string; state: BpmViewerState }[] = [];

const matchingHighlights = computed(() =>
  props.highlights?.documentKey === props.document.key
    ? props.highlights
    : undefined,
);
const markedState = ref<BpmViewerState[]>([]);
const legend = computed(() => {
  if (!ready.value) {
    return [];
  }
  const used = new Set(markedState.value);
  return states
    .filter((state) => used.has(state))
    .map((state) => ({
      state,
      label:
        matchingHighlights.value?.legend?.find((item) => item.state === state)
          ?.label ?? $t(`bpm.viewer.states.${state}`),
    }));
});

/** 销毁每个实例一次，包含仍在导入中的临时实例。 */
function destroy(instance: Viewer): void {
  if (instances.delete(instance)) {
    instance.destroy();
  }
}

/** 清理旧 marker 后只标记当前图中存在的图形；未知节点不会生成虚假的运行轨迹。 */
function applyHighlights(): void {
  if (!viewer || !ready.value) {
    return;
  }
  const canvas = viewer.get<ViewerCanvas>('canvas');
  for (const { id, state } of marked) {
    canvas.removeMarker(id, 'bpm-state');
    canvas.removeMarker(id, `bpm-state-${state}`);
  }
  marked = [];
  const registry = viewer.get<{ get: (id: string) => Element | undefined }>(
    'elementRegistry',
  );
  // 重复 ID 的输入取最后一项，避免同一图形累积相互矛盾的颜色。
  const entries = new Map(
    matchingHighlights.value?.elements.map((item) => [item.id, item.state]),
  );
  for (const [id, input] of entries) {
    const element = registry.get(id);
    if (!element?.parent || element.labelTarget) {
      continue;
    }
    const state = states.includes(input) ? input : 'unknown';
    canvas.addMarker(id, 'bpm-state');
    canvas.addMarker(id, `bpm-state-${state}`);
    marked.push({ id, state });
  }
  markedState.value = marked.map((item) => item.state);
}

/**
 * 新文档立即移除旧图，导入成功才展示，避免失败或慢加载时把旧实例图当作当前图。
 * Viewer 不复用编辑器发布白名单，历史 XML 不会因为当前不可编辑而被改写或重新保存。
 * @param document 调用方提供的实际版本 XML 与唯一上下文标识
 * @returns 无返回值；失败展示本地化信息并触发 error，不向 watcher 抛异常
 */
async function load(document: BpmViewerDocument): Promise<void> {
  if (disposed || !host.value) {
    return;
  }
  const request = ++requestId;
  if (viewer) {
    destroy(viewer);
  }
  viewer = undefined;
  ready.value = false;
  failed.value = false;
  missing.value = false;
  marked = [];
  markedState.value = [];
  focusedId = undefined;
  zoom.value = 1;
  busy.value = true;
  const staging = window.document.createElement('div');
  Object.assign(staging.style, {
    position: 'absolute',
    inset: '0',
    visibility: 'hidden',
  });
  host.value.append(staging);
  let candidate: undefined | Viewer;
  try {
    if (!document.xml.trim()) {
      return;
    }
    if (!document.key.trim() || document.xml.length > 2_000_000) {
      throw new Error('Invalid BPMN document');
    }
    const parsed = new DOMParser().parseFromString(
      document.xml,
      'application/xml',
    );
    // 不解析 DTD；解析/绘图警告产生的部分图形不能冒充完整历史图。
    if (parsed.doctype || parsed.querySelector('parsererror')) {
      throw new Error('Invalid BPMN XML');
    }
    candidate = new Viewer({
      container: staging,
      moddleExtensions: bpmModdleExtensions,
      additionalModules: [bpmTranslateModule],
    });
    instances.add(candidate);
    const { warnings } = await candidate.importXML(document.xml);
    if (disposed || request !== requestId) {
      return;
    }
    if (
      warnings.length > 0 ||
      !candidate
        .get<{ getAll: () => Element[] }>('elementRegistry')
        .getAll()
        .some((element) => element.parent && !element.labelTarget)
    ) {
      throw new Error('Incomplete BPMN diagram');
    }
    candidate.attachTo(host.value);
    viewer = candidate;
    ready.value = true;
    zoomCanvas('center');
    candidate.on(
      'canvas.viewbox.changed',
      ({ viewbox }: { viewbox: { scale: number } }) => {
        if (viewer === candidate) {
          zoom.value = viewbox.scale;
        }
      },
    );
    applyHighlights();
    emit('imported', document.key);
  } catch {
    if (!disposed && request === requestId) {
      // 即使后续初始化失败，也不可留下已 attach 的部分图形。
      if (viewer === candidate) {
        viewer = undefined;
      }
      ready.value = false;
      failed.value = true;
      markedState.value = [];
      emit('error', 'import');
    }
  } finally {
    if (candidate && candidate !== viewer) {
      destroy(candidate);
    }
    staging.remove();
    if (!disposed && request === requestId) {
      busy.value = false;
    }
  }
}

/** 使用原生画布视口缩放，不产生建模命令。 */
function zoomCanvas(direction: 'center' | 'in' | 'out'): void {
  if (!viewer || !ready.value) {
    return;
  }
  const canvas = viewer.get<ViewerCanvas>('canvas');
  // 容器可能随抽屉/窗口改变宽度，适应视口前先清除原生 Canvas 的尺寸缓存。
  if (direction === 'center') {
    canvas.resized();
  }
  zoom.value =
    direction === 'center'
      ? canvas.zoom('fit-viewport', 'auto')
      : canvas.zoom(
          Math.min(
            4,
            Math.max(0.2, canvas.zoom() * (direction === 'in' ? 1.2 : 1 / 1.2)),
          ),
        );
}

/**
 * 定位已有图形；不解析错误文本猜测节点，也不把缺失节点渲染为完成。
 * @param id 不透明 BPMN 元素 ID
 * @returns 是否成功定位；不能定位时显示提示，不抛出业务异常
 */
function focusElement(id: string): boolean {
  missing.value = false;
  if (viewer && ready.value && !busy.value) {
    const canvas = viewer.get<ViewerCanvas>('canvas');
    if (focusedId) {
      canvas.removeMarker(focusedId, 'bpm-focus');
    }
    focusedId = undefined;
    const element = viewer
      .get<{ get: (id: string) => Element | undefined }>('elementRegistry')
      .get(id);
    if (element?.parent && !element.labelTarget) {
      canvas.scrollToElement(id);
      canvas.addMarker(id, 'bpm-focus');
      focusedId = id;
      return true;
    }
  }
  missing.value = true;
  return false;
}

watch(() => props.highlights, applyHighlights, { deep: true });
watch(i18n.global.locale, () => {
  viewer
    ?.get<{ fire: (event: string) => void }>('eventBus')
    .fire('i18n.changed');
});
onMounted(() => {
  watch(
    () => [props.document.key, props.document.xml],
    () => void load({ ...props.document }),
    { immediate: true },
  );
});
onBeforeUnmount(() => {
  disposed = true;
  requestId++;
  instances.forEach((instance) => destroy(instance));
  viewer = undefined;
});
defineExpose<BpmViewerHandle>({ focusElement });
</script>

<template>
  <div
    class="min-w-0 overflow-hidden rounded-lg border bg-background"
    :aria-busy="busy"
  >
    <BpmnToolbar
      read-only
      :disabled="busy || !ready"
      :zoom="zoom"
      @zoom-in="zoomCanvas('in')"
      @zoom-out="zoomCanvas('out')"
      @center="zoomCanvas('center')"
    />
    <ul
      v-if="legend.length"
      class="flex flex-wrap items-center gap-2 border-b px-3 py-2"
      :aria-label="$t('bpm.viewer.legend')"
    >
      <li v-for="item in legend" :key="item.state">
        <Tag :color="stateColors[item.state]" class="!m-0">
          {{ item.label }}
        </Tag>
      </li>
    </ul>
    <Alert
      v-if="missing"
      class="m-3"
      type="warning"
      show-icon
      role="status"
      :title="$t('bpm.viewer.notFound')"
    />
    <Loading :spinning="busy" :text="$t('bpm.loading')">
      <!-- 画布宿主始终挂载，加载和空状态只覆盖显示，避免销毁 bpmn-js 持有的容器。 -->
      <div
        ref="host"
        class="bpmn-viewer-host"
        :inert="busy || !ready"
        :aria-label="$t('bpm.viewer.diagram')"
      ></div>
      <div
        v-if="!busy && !ready"
        class="absolute inset-0 flex items-center justify-center bg-background p-6"
      >
        <Alert
          v-if="failed"
          type="error"
          show-icon
          :title="$t('bpm.viewer.loadFailed')"
        />
        <Empty
          v-else
          role="status"
          :image="Empty.PRESENTED_IMAGE_SIMPLE"
          :description="$t('bpm.viewer.empty')"
        />
      </div>
    </Loading>
  </div>
</template>

<style scoped>
.bpmn-viewer-host {
  position: relative;
  width: 100%;
  height: 480px;
  color: #222;
  background: #fff;
}

.bpmn-viewer-host[inert] {
  pointer-events: none;
}

.bpmn-viewer-host :deep(.bpm-state) {
  --bpm-stroke: #64748b;
  --bpm-fill: #f1f5f9;
}

.bpmn-viewer-host :deep(.bpm-state-active) {
  --bpm-stroke: #2563eb;
  --bpm-fill: #eff6ff;
}

.bpmn-viewer-host :deep(.bpm-state-completed) {
  --bpm-stroke: #15803d;
  --bpm-fill: #f0fdf4;
}

.bpmn-viewer-host :deep(.bpm-state-rejected) {
  --bpm-stroke: #b91c1c;
  --bpm-fill: #fef2f2;
}

.bpmn-viewer-host :deep(.bpm-state-cancelled) {
  --bpm-stroke: #a16207;
  --bpm-fill: #fefce8;
}

.bpmn-viewer-host :deep(.bpm-state.djs-shape .djs-visual > :first-child) {
  fill: var(--bpm-fill) !important;
  stroke: var(--bpm-stroke) !important;
  stroke-width: 3px !important;
}

.bpmn-viewer-host :deep(.bpm-state.djs-connection .djs-visual > path) {
  stroke: var(--bpm-stroke) !important;
  stroke-width: 3px !important;
}

.bpmn-viewer-host :deep(.bpm-focus .djs-visual) {
  filter: drop-shadow(0 0 4px #7c3aed);
}
</style>
