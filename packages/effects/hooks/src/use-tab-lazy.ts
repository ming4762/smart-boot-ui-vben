import type { Ref } from 'vue';

import { ref, unref, watch } from 'vue';

/**
 * tab懒加载
 * 当tab切换时，如果tab没有激活，则不加载数据
 * 当tab激活时，如果triggerRef变化，则加载数据
 * 当tab激活时，如果triggerRef没有变化，则不加载数据
 * @param triggerRef 触发数据加载的响应式值
 * @param actived 当前 tab 是否激活
 * @param handler 数据加载回调
 * @param options 是否在注册时立即检查激活状态
 * @returns 无返回值，注册 tab 激活状态及触发值的监听器
 * @throws handler 同步执行时抛出的异常由 Vue 监听器错误处理机制接管
 */
export const useTabLazy = (
  triggerRef: Ref,
  actived: Ref<boolean>,
  handler: () => any,
  options: { immediate?: boolean } = {},
) => {
  /**
   * 上次触发的trigger
   */
  const lastTriggerRef = ref<any>(null);

  const doHandler = () => {
    if (unref(lastTriggerRef) !== unref(triggerRef)) {
      handler();
      lastTriggerRef.value = unref(triggerRef);
    }
  };

  watch(
    actived,
    (value) => {
      if (value) {
        doHandler();
      }
    },
    { immediate: options.immediate ?? false },
  );

  watch(triggerRef, () => {
    if (unref(actived)) {
      doHandler();
    }
  });
};
