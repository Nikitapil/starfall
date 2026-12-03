import { computed, ref } from 'vue';
import { i18n } from '@/plugins/i18n';
import type { StarfallGameListItemDto } from '@/api/swagger/Starfall/data-contracts';
import { useStarfall } from '@/api/swagger/Starfall/Starfall';
import { createLobbyRealtime } from './game-realtime';

export type GamesTab = 'available' | 'mine';

export const useGamesList = () => {
  const { getStarfallGames } = useStarfall();
  const tab = ref<GamesTab>('available');
  const games = ref<StarfallGameListItemDto[]>([]);
  const isLoading = ref(false);
  const isError = ref(false);
  const error = computed(() => (isError.value ? i18n.global.t('lobby.loadFailed') : ''));
  let request: AbortController | undefined;
  let lobby: ReturnType<typeof createLobbyRealtime> | undefined;

  const loadGames = async (background = false) => {
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    const mine = tab.value === 'mine';
    if (!background) isLoading.value = true;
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

  const clear = () => {
    lobby?.clear();
    lobby = undefined;
  };

  const openTab = () => {
    clear();
    if (tab.value === 'available') {
      lobby = createLobbyRealtime(() => loadGames(true));
      lobby.connect();
    }
    return loadGames();
  };

  const selectTab = (next: GamesTab) => {
    if (next === tab.value) return;
    tab.value = next;
    return openTab();
  };

  return { tab, games, isLoading, error, getGames: () => loadGames(), selectTab, openTab, clear };
};
