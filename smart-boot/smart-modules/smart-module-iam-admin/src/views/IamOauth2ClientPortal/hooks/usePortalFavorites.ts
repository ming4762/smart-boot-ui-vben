import { computed, readonly, ref } from 'vue';

import { warnMessage } from '@smart/common/utils';

import {
  getPortalFavoritesApi,
  savePortalFavoritesApi,
} from '../IamOauth2ClientPortal.api';

/**
 * 管理当前用户的应用收藏读取、保存和写入锁，初始化由调用方执行 loadFavorites。
 * @returns 只读收藏状态、收藏判断与读写操作；请求错误由拦截器提示，写入失败保留原状态
 */
export function usePortalFavorites() {
  const favorites = ref<string[]>([]);
  const favoritesLoaded = ref(false);
  const favoritesLoading = ref(false);
  const savingFavoriteId = ref('');
  const favoriteIds = computed(() => new Set(favorites.value));
  const favoritesDisabled = computed(
    () => !favoritesLoaded.value || !!savingFavoriteId.value,
  );

  /**
   * 判断客户端是否收藏，统一 ID 表示以兼容服务端长整型。
   * @param id 客户端 ID
   * @returns 是否已收藏
   */
  function isFavorite(id: number | string): boolean {
    return favoriteIds.value.has(String(id));
  }

  /** 加载收藏；失败时禁止写入，防止把读取失败误认为没有收藏。 */
  async function loadFavorites() {
    favoritesLoading.value = true;
    try {
      favorites.value = await getPortalFavoritesApi();
      favoritesLoaded.value = true;
    } catch {
      favoritesLoaded.value = false;
    } finally {
      favoritesLoading.value = false;
    }
  }

  /**
   * 保存成功后再更新收藏状态，串行写入避免连续点击导致列表相互覆盖。
   * @param clientId 当前用户有权访问的客户端 ID
   * @returns 保存完成；失败时保持原状态，错误由请求拦截器提示
   */
  async function toggleFavorite(clientId: number | string) {
    if (favoritesDisabled.value) {
      return;
    }
    const id = String(clientId);
    const next = isFavorite(id)
      ? favorites.value.filter((favoriteId) => favoriteId !== id)
      : [...favorites.value, id];
    savingFavoriteId.value = id;
    try {
      if (await savePortalFavoritesApi(next)) {
        favorites.value = next;
      } else {
        warnMessage('收藏保存失败，请重试');
      }
    } catch {
      // 请求拦截器已提示错误，不改变当前收藏状态。
    } finally {
      savingFavoriteId.value = '';
    }
  }

  return {
    favoritesDisabled,
    favoritesLoaded: readonly(favoritesLoaded),
    favoritesLoading: readonly(favoritesLoading),
    isFavorite,
    loadFavorites,
    savingFavoriteId: readonly(savingFavoriteId),
    toggleFavorite,
  };
}
