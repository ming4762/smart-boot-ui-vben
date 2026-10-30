<script setup lang="ts">
import type { SelectProps } from 'antdv-next';

import { computed } from 'vue';

import { useInjectPageDict } from '@vben/preferences';

import { Select } from 'antdv-next';

import {
  DEFAULT_CLIENT_SCOPES,
  withDefaultClientScopes,
} from '../IamOauth2ClientListView.config';

/** 固定 OIDC 默认作用域，同时支持自定义输入和从系统字典添加内置作用域。 */
const props = defineProps<{
  disabled?: boolean;
  size?: SelectProps['size'];
}>();
const value = defineModel<null | string[]>('value');

/** 内置作用域沿用页面字典缓存，与其他字典组件共享加载和刷新。 */
const BUILT_IN_SCOPE_DICT = 'IAM_BUILD_IN_SCOPE';
const { pageDictRegister, pageDictData, pageDictLoadingRef } =
  useInjectPageDict();
pageDictRegister(BUILT_IN_SCOPE_DICT);

// 固定默认值必须有禁用选项，确保字典未包含它们时，标签仍不可删除。
const builtInScopeOptions = computed<
  { disabled?: boolean; label: string; value: string }[]
>(() => {
  const items = pageDictData?.get(BUILT_IN_SCOPE_DICT) ?? [];
  const options = items.map(
    (item: { disabled?: boolean; label: string; value: string }) => {
      return {
        ...item,
        label: `${item.label}（${item.value}）`,
        disabled: item.disabled || DEFAULT_CLIENT_SCOPES.includes(item.value),
      };
    },
  );
  // 默认作用域按固定顺序置顶，其余选项保留字典顺序。
  return [
    ...DEFAULT_CLIENT_SCOPES.map(
      (scope) =>
        options.find((item: { value: string }) => item.value === scope) ?? {
          label: scope,
          value: scope,
          disabled: true,
        },
    ),
    ...options.filter(
      (item: { value: string }) => !DEFAULT_CLIENT_SCOPES.includes(item.value),
    ),
  ];
});

/** 统一维护内置和自定义作用域，清空或键盘删除时仍保留固定默认值。 */
const selectedScopes = computed<string[]>({
  get: () => withDefaultClientScopes(value.value),
  set: (scopes) => {
    if (!props.disabled) {
      value.value = withDefaultClientScopes(scopes);
    }
  },
});
</script>

<template>
  <div class="w-full">
    <Select
      v-model:value="selectedScopes"
      mode="tags"
      :options="builtInScopeOptions"
      :loading="pageDictLoadingRef"
      placeholder="请选择或输入作用域"
      :disabled="disabled"
      :size="size"
      class="w-full"
      allow-clear
      show-search
      option-filter-prop="label"
    />
    <p class="text-muted-foreground mb-0 mt-1 text-xs">
      支持选择内置作用域，或输入自定义作用域后按回车添加
    </p>
  </div>
</template>
