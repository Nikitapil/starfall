import { computed, ref } from 'vue';
import { i18n } from '@/plugins/i18n';
import type { StarfallGameListItemDto } from '@/api/swagger/Starfall/data-contracts';
import { useStarfall } from '@/api/swagger/Starfall/Starfall';

export type GamesTab = 'available' | 'mine';

export const useGamesList = () => {
  const { getStarfallGames } = useStarfall();
  const tab = ref<GamesTab>('available');
  const games = ref<StarfallGameListItemDto[]>([]);
  const isLoading = ref(false);
  const isError = ref(false);
  const error = computed(() => (isError.value ? i18n.global.t('lobby.loadFailed') : ''));
  let request: AbortController | undefined;

  const getGames = async () => {
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    const mine = tab.value === 'mine';
    isLoading.value = true;
    isError.value = false;
    try {
      const list = await getStarfallGames(mine ? { my: true } : { notStarted: true }, { signal });
      if (!signal.aborted) games.value = list;
    } catch {
      if (!signal.aborted) isError.value = true;
    } finally {
      if (!signal.aborted) isLoading.value = false;
    }
  };

  const selectTab = (next: GamesTab) => {
    if (next === tab.value) return;
    tab.value = next;
    return getGames();
  };

  return { tab, games, isLoading, error, getGames, selectTab };
};
