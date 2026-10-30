import type { IamOauth2ClientPortalItem } from '../IamOauth2ClientPortal.api';

import { computed, onMounted, readonly, ref } from 'vue';

import { listPortalClientApi } from '../IamOauth2ClientPortal.api';
import { usePortalFavorites } from './usePortalFavorites';

/**
 * 组织门户应用加载、搜索、收藏筛选及稳定的卡片配色，首次加载时优先展示可访问的收藏。
 * @returns 页面展示状态、筛选模型及收藏操作；应用加载错误交由 Vue 和请求拦截器处理
 */
export function useClientPortal() {
  const clientList = ref<IamOauth2ClientPortalItem[]>([]);
  const loading = ref(true);
  const searchValue = ref('');
  const favoriteFilter = ref(false);
  let filterSelected = false;
  // 记录加载期间的手动选择，异步初始化完成后也不覆盖用户已经选择的应用范围。
  const onlyFavorites = computed({
    get: () => favoriteFilter.value,
    set(value: boolean) {
      filterSelected = true;
      favoriteFilter.value = value;
    },
  });
  const favorites = usePortalFavorites();
  // 收藏写入完成后才能刷新，避免读取旧数据覆盖刚提交的收藏状态。
  const refreshDisabled = computed(
    () =>
      loading.value ||
      favorites.favoritesLoading.value ||
      favorites.favoritesSaving.value,
  );

  const clientCount = computed(() => clientList.value.length);
  // 基于授权列表统计收藏，已下线或被收回权限的收藏不产生可访问入口。
  const favoriteCount = computed(
    () =>
      clientList.value.filter((client) => favorites.isFavorite(client.id))
        .length,
  );
  // 先按原始顺序确定配色，再过滤，避免搜索后变色及渲染时反复 indexOf。
  const clientsWithTone = computed(() =>
    clientList.value.map((client, index) => ({ ...client, tone: index % 4 })),
  );
  const filteredClientList = computed(() => {
    const keyword = searchValue.value.trim().toLocaleLowerCase();
    return clientsWithTone.value.filter((client) => {
      if (onlyFavorites.value && !favorites.isFavorite(client.id)) {
        return false;
      }
      return (
        !keyword ||
        [client.clientName, client.remark]
          .filter(Boolean)
          .some((value) => value?.toLocaleLowerCase().includes(keyword))
      );
    });
  });

  /** 清除搜索和收藏筛选，恢复全部授权应用。 */
  function showAllClients() {
    searchValue.value = '';
    onlyFavorites.value = false;
  }

  /** 并行加载授权应用和收藏后确定默认范围，避免先显示全部应用再跳到收藏。 */
  async function initializePortal() {
    loading.value = true;
    try {
      const [clients] = await Promise.all([
        listPortalClientApi(),
        favorites.loadFavorites(),
      ]);
      clientList.value = clients;
      if (!filterSelected) {
        // 只计算仍有权限访问的收藏；失效收藏或收藏读取失败时回退全部应用。
        favoriteFilter.value = favoriteCount.value > 0;
      }
    } finally {
      loading.value = false;
    }
  }

  /**
   * 重新加载应用和收藏，保留搜索词及当前应用范围，加载或收藏提交期间忽略重复刷新。
   * @returns 刷新完成；应用加载失败时由请求拦截器提示并抛出异常
   */
  async function refreshPortal() {
    if (refreshDisabled.value) {
      return;
    }
    filterSelected = true;
    await initializePortal();
  }

  onMounted(initializePortal);

  return {
    ...favorites,
    clientCount,
    favoriteCount,
    filteredClientList,
    loading: readonly(loading),
    onlyFavorites,
    refreshDisabled,
    refreshPortal,
    searchValue,
    showAllClients,
  };
}
