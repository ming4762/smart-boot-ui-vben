import type { ApplicationId } from '../../IamApplication/IamApplicationListView.api';

import { computed, readonly, ref } from 'vue';

import { warnMessage } from '@smart/common/utils';

import {
  cancelPortalFavoriteApi,
  getPortalFavoritesApi,
  savePortalFavoriteApi,
} from '../IamApplicationPortal.api';

/**
 * 管理当前用户的应用收藏读取、保存和单应用写入状态，初始化由调用方执行 loadFavorites。
 * @returns 只读收藏状态、收藏判断与读写操作；请求错误由拦截器提示，写入失败保留原状态
 */
export function usePortalFavorites() {
  const favorites = ref<string[]>([]);
  const favoritesLoaded = ref(false);
  const favoritesLoading = ref(false);
  const savingFavoriteIds = ref(new Set<string>());
  const favoritesSaving = computed(() => savingFavoriteIds.value.size > 0);
  const favoriteIds = computed(() => new Set(favorites.value));
  const favoritesDisabled = computed(() => !favoritesLoaded.value);

  /**
   * 根据应用数值 ID 判断是否收藏。
   * @param id 应用 ID
   * @returns 是否已收藏
   */
  function isFavorite(id: ApplicationId): boolean {
    return favoriteIds.value.has(String(id));
  }

  /**
   * 判断某个应用是否正在提交，避免其他应用随请求一起禁用和变淡。
   * @param id 应用 ID
   * @returns 当前应用是否正在收藏或取消收藏
   */
  function isSavingFavorite(id: ApplicationId): boolean {
    return savingFavoriteIds.value.has(String(id));
  }

  /** 加载收藏；失败时禁止写入，防止把读取失败误认为没有收藏。 */
  async function loadFavorites() {
    favoritesLoading.value = true;
    try {
      const ids = await getPortalFavoritesApi();
      favorites.value = ids.map(String);
      favoritesLoaded.value = true;
    } catch {
      favoritesLoaded.value = false;
    } finally {
      favoritesLoading.value = false;
    }
  }

  /**
   * 按当前状态收藏或取消单个应用，只锁定当前应用，成功后合并到最新本地状态。
   * @param applicationId 当前用户有权访问的应用 ID
   * @returns 保存完成；失败时保持原状态，错误由请求拦截器提示
   */
  async function toggleFavorite(applicationId: ApplicationId) {
    if (favoritesDisabled.value || isSavingFavorite(applicationId)) {
      return;
    }
    const id = String(applicationId);
    const favorited = isFavorite(id);
    savingFavoriteIds.value.add(id);
    try {
      const saved = await (favorited
        ? cancelPortalFavoriteApi(id)
        : savePortalFavoriteApi(id));
      if (saved) {
        // 不同应用可并行提交，响应返回时增删当前 ID，避免旧快照覆盖其他已完成的操作。
        favorites.value = favorited
          ? favorites.value.filter((favoriteId) => favoriteId !== id)
          : [...new Set([...favorites.value, id])];
      } else {
        warnMessage('收藏保存失败，请重试');
      }
    } catch {
      // 请求拦截器已提示错误，不改变当前收藏状态。
    } finally {
      savingFavoriteIds.value.delete(id);
    }
  }

  return {
    favoritesDisabled,
    favoritesLoaded: readonly(favoritesLoaded),
    favoritesLoading: readonly(favoritesLoading),
    favoritesSaving,
    isFavorite,
    isSavingFavorite,
    loadFavorites,
    toggleFavorite,
  };
}
