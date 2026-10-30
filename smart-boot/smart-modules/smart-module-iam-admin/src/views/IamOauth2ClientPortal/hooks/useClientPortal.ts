import type { IamOauth2ClientPortalItem } from '../IamOauth2ClientPortal.api';

import { computed, onMounted, readonly, ref } from 'vue';

import { listPortalClientApi } from '../IamOauth2ClientPortal.api';
import { usePortalFavorites } from './usePortalFavorites';

/**
 * 组织门户应用加载、搜索、收藏筛选及稳定的卡片配色，挂载时并行加载应用和收藏。
 * @returns 页面展示状态、筛选模型及收藏操作；应用加载错误交由 Vue 和请求拦截器处理
 */
export function useClientPortal() {
  const clientList = ref<IamOauth2ClientPortalItem[]>([]);
  const loading = ref(true);
  const searchValue = ref('');
  const onlyFavorites = ref(false);
  const favorites = usePortalFavorites();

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

  /** 加载当前用户可访问的应用，保留服务端的授权范围和排列顺序。 */
  async function loadClientList() {
    loading.value = true;
    try {
      clientList.value = await listPortalClientApi();
    } finally {
      loading.value = false;
    }
  }

  onMounted(() => Promise.all([loadClientList(), favorites.loadFavorites()]));

  return {
    ...favorites,
    clientCount,
    favoriteCount,
    filteredClientList,
    loading: readonly(loading),
    onlyFavorites,
    searchValue,
    showAllClients,
  };
}
