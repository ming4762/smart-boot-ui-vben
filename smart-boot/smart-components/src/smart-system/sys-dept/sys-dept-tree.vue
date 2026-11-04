<script setup lang="ts">
import type { StyleValue } from 'vue';

import type { Recordable } from '@vben/types';

import {
  computed,
  onMounted,
  reactive,
  ref,
  unref,
  useAttrs,
  watch,
} from 'vue';

import { createIconifyIcon } from '@vben/icons';
import { $t } from '@vben/locales';
import { listToTree } from '@vben/utils';

import { ApiServiceEnum, requestClient } from '@smart/common/api';
import { errorMessage } from '@smart/common/utils';
import { ConfigProvider, InputSearch, Spin, theme, Tree } from 'antdv-next';

/** 部门 ID 同时兼容数字和后端序列化后的长整数字符串。 */
type DeptKey = number | string;

/** 展示和搜索使用的部门节点，保留业务页面需要的原始字段。 */
interface DeptTreeNode extends Recordable<any> {
  deptId: DeptKey;
  deptName: string;
  children?: DeptTreeNode[];
}

/** 通用部门树；业务面板可提供目标租户加载器，其他使用方沿用默认查询。 */
interface Props {
  loadDepartments?: () => Promise<Recordable<any>[]>;
  async?: boolean;
  showSearch?: boolean;
  /** 节点行高，允许使用方按页面密度调整。 */
  nodeHeight?: number;
  /** 每层缩进宽度，避免深层组织过度挤压名称。 */
  indentSize?: number;
}

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<Props>(), {
  loadDepartments: undefined,
  showSearch: true,
  async: false,
  nodeHeight: 32,
  indentSize: 16,
});

const attrs = useAttrs();
const { token } = theme.useToken();
const OrganizationIcon = createIconifyIcon('ant-design:bank-outlined');
const DepartmentIcon = createIconifyIcon('ant-design:apartment-outlined');
const ExpandIcon = createIconifyIcon('ant-design:down-outlined');

/** 只调整当前部门树的尺寸与选中颜色，沿用外层主题和暗色模式。 */
const treeTheme = computed(() => ({
  components: {
    Tree: {
      fontSize: 14,
      titleHeight: props.nodeHeight,
      indentSize: props.indentSize,
      switcherSize: 20,
      nodeHoverBg: 'transparent',
      nodeSelectedBg: 'transparent',
      nodeSelectedColor: token.value.colorPrimary,
    },
  },
}));

const searchValue = ref<string>('');
const keyword = computed(() =>
  props.showSearch ? searchValue.value.trim() : '',
);
const dataList = ref<DeptTreeNode[]>([]);
const expandedKeys = ref<DeptKey[]>([]);
const searchExpandedKeys = ref<DeptKey[]>([]);
const loading = ref(false);
let initialized = false;

const fieldNames = reactive({
  children: 'children',
  title: 'deptName',
  key: 'deptId',
});

/**
 * 请求部门数据
 */
const loadData = async (parentId?: null | number) => {
  const parameter: Recordable<any> = {
    sortName: 'seq',
    sortOrder: 'asc',
  };
  if (parentId !== undefined && parentId !== null) {
    parameter.parameter = {
      'parentId@=': parentId,
    };
  }
  try {
    loading.value = true;
    // 目标租户由调用方固定，避免平台管理页面误查登录租户的部门。
    const result = props.loadDepartments
      ? await props.loadDepartments()
      : await requestClient.post<any[]>('sys/dept/list', parameter, {
          service: ApiServiceEnum.SMART_SYSTEM,
        });

    result.forEach((item) => {
      if (item.hasChild !== true) {
        item.isLeaf = true;
      }
    });
    return result;
  } catch (error: any) {
    errorMessage(error);
  } finally {
    loading.value = false;
  }
};

/** 首次展示直属部门，刷新时保留用户展开状态；异步模式仍由用户按需加载。 */
const loadRootData = async () => {
  const data = await loadData(props.async ? 0 : undefined);
  if (data) {
    dataList.value = data;
    if (!initialized && !props.async) {
      expandedKeys.value = computedTreeData.value.map((item) => item.deptId);
    }
    initialized = true;
  }
};

const updateTreeData = (
  list: Array<any>,
  deptId: number,
  children: Array<any>,
): Array<any> => {
  return list.map((item) => {
    if (item.deptId === deptId) {
      return { ...item, children };
    }
    if (item.children) {
      return {
        ...item,
        children: updateTreeData(item.children, deptId, children),
      };
    }
    return item;
  });
};

const handleAsyncLoadData = async (treeNode: any) => {
  const children = await loadData(treeNode.deptId);
  if (children) {
    dataList.value = updateTreeData(dataList.value, treeNode.deptId, children);
  }
};

/** 将事件及 Tree 属性转交内部组件，容器样式留在外层。 */
const getAttrs = computed(() => {
  const result: any = {
    ...attrs,
  };
  // 容器属性只绑定在根元素，避免调用方的高度、内边距重复作用于 Tree。
  delete result.class;
  delete result.style;
  if (unref(props.async)) {
    // 搜索只定位已加载的节点，不通过展开搜索结果触发额外请求。
    result.loadData = keyword.value ? undefined : handleAsyncLoadData;
  }
  return result;
});

/**
 * 树形数据计算属性
 */
const computedTreeData = computed<DeptTreeNode[]>(() => {
  if (props.async) {
    return unref(dataList);
  }
  const convertDataList = unref(dataList).map(
    ({ deptId, deptName, deptCode, parentId, dingtalkDeptId, disabled }) => {
      return {
        deptId,
        deptName,
        deptCode,
        parentId,
        // 选中节点需要保留来源标识，以判断是否允许同步钉钉子树。
        dingtalkDeptId,
        disabled,
      };
    },
  );
  return (
    listToTree(
      convertDataList,
      (item) => item.deptId,
      (item) => item.parentId,
      0,
    ) || []
  );
});

const rootKeys = computed(
  () => new Set(computedTreeData.value.map((item) => item.deptId)),
);

/** 拆分高亮片段，避免模板换行在中文组织名称中插入额外空格。 */
const getNameParts = (name: string) => {
  const index = keyword.value ? name.indexOf(keyword.value) : -1;
  return index < 0
    ? [name]
    : [
        name.slice(0, index),
        keyword.value,
        name.slice(index + keyword.value.length),
      ];
};

/** 仅保留匹配部门及其祖先，并收集需要展开的路径，不改变原始节点。 */
const searchResult = computed(() => {
  const keys: DeptKey[] = [];
  if (!keyword.value) {
    return { nodes: computedTreeData.value, keys };
  }
  /** 递归过滤已加载子树；父部门本身匹配时也不展示无关下级。 */
  const filterNodes = (nodes: DeptTreeNode[]): DeptTreeNode[] =>
    nodes.flatMap((node) => {
      const children = filterNodes(node.children ?? []);
      if (!node.deptName.includes(keyword.value) && children.length === 0) {
        return [];
      }
      if (children.length > 0) {
        keys.push(node.deptId);
      }
      return [{ ...node, children }];
    });
  return { nodes: filterNodes(computedTreeData.value), keys };
});

/** 搜索展开状态单独保存，清空搜索后自动恢复原有的展开与折叠。 */
watch(searchResult, (result) => {
  searchExpandedKeys.value = result.keys;
});

/** 搜索过程中允许手动折叠，但不覆盖正常浏览时的展开状态。 */
const onExpand = (keys: DeptKey[]) => {
  (keyword.value ? searchExpandedKeys : expandedKeys).value = keys;
};

/**
 * 加载数据
 */
onMounted(loadRootData);

defineExpose({
  reload: loadRootData,
});
</script>

<template>
  <div
    class="sys-dept-tree"
    :class="attrs.class"
    :style="attrs.style as StyleValue"
  >
    <div v-if="showSearch" class="search-container">
      <InputSearch
        v-model:value="searchValue"
        allow-clear
        :aria-label="$t('system.views.dept.search.deptName')"
        :placeholder="$t('system.views.dept.search.deptName')"
      />
    </div>
    <div class="dept-tree-content">
      <ConfigProvider :theme="treeTheme">
        <Spin :spinning="loading">
          <Tree
            v-bind="getAttrs"
            block-node
            :auto-expand-parent="false"
            :expanded-keys="keyword ? searchExpandedKeys : expandedKeys"
            :field-names="fieldNames"
            :tree-data="searchResult.nodes"
            @expand="onExpand"
          >
            <template #switcherIcon>
              <span class="ant-tree-switcher-icon">
                <ExpandIcon />
              </span>
            </template>
            <template #titleRender="{ deptId, deptName }">
              <span
                class="dept-node"
                :class="{ 'dept-node-root': rootKeys.has(deptId) }"
              >
                <component
                  :is="rootKeys.has(deptId) ? OrganizationIcon : DepartmentIcon"
                  class="dept-node-icon"
                  aria-hidden="true"
                />
                <span class="dept-node-label" :title="deptName">
                  <span
                    v-for="(part, index) in getNameParts(deptName)"
                    :key="index"
                    :class="{ 'dept-node-match': index === 1 }"
                    v-text="part"
                  ></span>
                </span>
              </span>
            </template>
          </Tree>
          <div
            v-if="!loading && searchResult.nodes.length === 0"
            class="py-6 text-center text-sm text-muted-foreground"
          >
            {{ $t('common.noData') }}
          </div>
        </Spin>
      </ConfigProvider>
    </div>
  </div>
</template>

<style scoped>
.sys-dept-tree {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.search-container {
  flex-shrink: 0;
  margin-bottom: 8px;
}

.dept-tree-content {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.dept-node {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
}

.dept-node-root {
  font-weight: 600;
}

.dept-node-icon {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  opacity: 0.75;
}

.dept-node-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dept-node-match {
  font-weight: 600;
  color: hsl(var(--primary));
}

:deep(.ant-tree-treenode) {
  align-items: center;
  width: 100%;
  margin-bottom: 0;
  border-radius: 6px;
}

/* 与紧凑行距保持一致，避免默认透明占位覆盖下一行的点击区域。 */
:deep(.ant-tree-treenode)::before {
  height: 0;
}

:deep(.ant-tree-treenode:not(.ant-tree-treenode-disabled):hover) {
  background-color: hsl(var(--muted));
}

:deep(
  .ant-tree-treenode.ant-tree-treenode-selected:not(.ant-tree-treenode-disabled)
) {
  color: hsl(var(--primary));
  background-color: hsl(var(--primary) / 12%);
}

:deep(.ant-tree-indent) {
  flex-shrink: 0;
}

:deep(.ant-tree-treenode-selected:not(.ant-tree-treenode-disabled)) .dept-node {
  color: hsl(var(--primary));
}

:deep(.ant-tree-node-content-wrapper) {
  display: flex;
  align-items: center;
  min-width: 0;
  padding-inline: 4px;
}

:deep(.ant-tree-title) {
  flex: 1;
  min-width: 0;
}
</style>
