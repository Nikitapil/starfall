import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import {
  StarfallGameListItemDtoStatusEnum as GameStatus,
  type StarfallGameListItemDto
} from '@/api/swagger/Starfall/data-contracts';
import Games from '@/modules/games/pages/Games.vue';
import CreateGameModal from '@/modules/games/components/CreateGameModal.vue';
import { validation } from '@/plugins/validation';
import appRouter from '@/router';
import { mockDialog } from './helpers/mockDialog';

const { getStarfallGames, getStarfallGame, createStarfallGame } = vi.hoisted(() => ({
  getStarfallGames: vi.fn(),
  getStarfallGame: vi.fn(),
  createStarfallGame: vi.fn()
}));
vi.mock('@/api/swagger/Starfall/Starfall', () => ({
  useStarfall: () => ({ getStarfallGames, getStarfallGame, createStarfallGame })
}));

const { createLobbyRealtime } = vi.hoisted(() => ({
  createLobbyRealtime: vi.fn((onListChanged: () => void) => ({ onListChanged, connect: vi.fn(), clear: vi.fn() }))
}));
vi.mock('@/modules/games/game-realtime', () => ({ createLobbyRealtime }));

const mountLobby = async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: appRouter.options.routes });
  await router.push('/games');
  return { wrapper: mount(Games, { attachTo: document.body, global: { plugins: [router, validation] } }), router };
};

let nativeDialog: ReturnType<typeof mockDialog>;
beforeEach(() => {
  nativeDialog = mockDialog();
  createLobbyRealtime.mockClear();
  getStarfallGames.mockReset();
  getStarfallGame.mockReset();
  createStarfallGame.mockReset();
});
enableAutoUnmount((unmount) => {
  afterEach(() => {
    unmount();
    vi.restoreAllMocks();
    nativeDialog.restore();
    document.body.replaceChildren();
  });
});

describe('Game lobby', () => {
  it('shows loading before the response and an empty state after an empty response', async () => {
    let resolveGames!: (games: StarfallGameListItemDto[]) => void;
    const request = new Promise<StarfallGameListItemDto[]>((resolve) => {
      resolveGames = resolve;
    });
    getStarfallGames.mockReturnValue(request);
    const { wrapper } = await mountLobby();

    expect(wrapper.get('[role="status"]').text()).toContain('Loading games');
    expect(wrapper.text()).not.toContain('No games available yet');
    expect(getStarfallGames).toHaveBeenCalledWith({ notStarted: true }, expect.anything());
    resolveGames([]);
    await flushPromises();

    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('No games available yet');
    expect(wrapper.find('ul').exists()).toBe(false);
    expect(wrapper.get('button').text()).toContain('Create game');
    wrapper.unmount();
  });

  it('refreshes available cards on a lobby notification and releases the subscription on exit', async () => {
    const game = {
      id: 'new-game',
      status: GameStatus.Waiting,
      winner: null,
      players: ['Orion'],
      createdAt: '2026-11-30T12:00:00Z'
    };
    getStarfallGames.mockResolvedValueOnce([]).mockResolvedValueOnce([game]).mockResolvedValue([]);
    const { wrapper } = await mountLobby();
    await flushPromises();
    const subscription = createLobbyRealtime.mock.results[0]!.value;
    expect(subscription.connect).toHaveBeenCalledOnce();

    subscription.onListChanged();
    await flushPromises();
    expect(getStarfallGames).toHaveBeenLastCalledWith({ notStarted: true }, expect.anything());
    expect(wrapper.get('li').text()).toContain('Orion');

    await wrapper.get('#games-tab-mine').trigger('click');
    expect(subscription.clear).toHaveBeenCalledOnce();
    expect(createLobbyRealtime).toHaveBeenCalledOnce();
    await wrapper.get('#games-tab-available').trigger('click');
    expect(createLobbyRealtime).toHaveBeenCalledTimes(2);
    wrapper.unmount();
    expect(createLobbyRealtime.mock.results[1]!.value.clear).toHaveBeenCalledOnce();
  });

  it('renders returned games and opens the selected game route', async () => {
    getStarfallGames.mockResolvedValue([
      {
        id: 'game-123456',
        status: GameStatus.Waiting,
        winner: null,
        players: ['Pilot Nova', 'Orion'],
        createdAt: '2026-09-05T12:30:00Z'
      },
      { id: 'game-987654', status: GameStatus.Waiting, winner: null, players: [], createdAt: '2026-09-05T13:30:00Z' }
    ] satisfies StarfallGameListItemDto[]);
    const { wrapper, router } = await mountLobby();
    await flushPromises();

    expect(wrapper.findAll('li')).toHaveLength(2);
    expect(wrapper.text()).toContain('Pilot Nova · Orion');
    expect(wrapper.text()).toContain('No players yet');
    expect(wrapper.text()).toContain('Not started');
    expect(getStarfallGame).not.toHaveBeenCalled();
    expect(wrapper.text()).not.toContain('No games available yet');
    expect(getStarfallGames).toHaveBeenCalledOnce();

    const link = wrapper.get('a[href="/games/game-123456"]');
    await link.trigger('click', { button: 0 });
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('game'));
    expect(router.currentRoute.value.params.gameId).toBe('game-123456');
    wrapper.unmount();
  });

  it('lists personal games in every state and names the winner of the finished game', async () => {
    const list = [GameStatus.Waiting, GameStatus.Active, GameStatus.Finished].map(
      (status) =>
        ({
          id: status,
          status,
          winner: status === GameStatus.Finished ? 'Orion' : null,
          players: ['Nova', 'Orion'],
          createdAt: '2026-09-05T12:30:00Z'
        }) satisfies StarfallGameListItemDto
    );
    getStarfallGames.mockResolvedValueOnce([]).mockResolvedValueOnce(list);
    const { wrapper } = await mountLobby();
    await wrapper.get('#games-tab-mine').trigger('click');
    await flushPromises();

    expect(getStarfallGames).toHaveBeenLastCalledWith({ my: true }, expect.anything());
    expect(getStarfallGames).toHaveBeenCalledTimes(2);
    expect(getStarfallGame).not.toHaveBeenCalled();
    const rows = wrapper.findAll('li').map((row) => row.text());
    expect(rows[0]).toContain('Not started');
    expect(rows[1]).toContain('In progress');
    expect(rows[2]).toContain('Finished');
    expect(rows[2]).toContain('Winner: Orion');
    expect(rows.filter((row) => row.includes('Winner:'))).toHaveLength(1);
  });

  it('keeps the personal tab empty when an earlier available-games request finishes late', async () => {
    let resolveAvailable!: (games: StarfallGameListItemDto[]) => void;
    getStarfallGames
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveAvailable = resolve;
        })
      )
      .mockResolvedValueOnce([]);
    const { wrapper } = await mountLobby();
    await wrapper.get('#games-tab-mine').trigger('click');
    await flushPromises();
    resolveAvailable([
      { id: 'public', status: GameStatus.Waiting, winner: null, players: [], createdAt: '2026-09-05T12:30:00Z' }
    ]);
    await flushPromises();
    expect(wrapper.text()).toContain('No games of your own yet');
    expect(wrapper.find('li').exists()).toBe(false);
  });

  it('reloads the list when a different tab is selected', async () => {
    getStarfallGames.mockResolvedValue([]);
    const { wrapper } = await mountLobby();
    await wrapper.get('#games-tab-mine').trigger('click');
    await wrapper.get('#games-tab-mine').trigger('click');
    await wrapper.get('#games-tab-available').trigger('click');
    expect(getStarfallGames.mock.calls.map(([query]) => query)).toEqual([
      { notStarted: true },
      { my: true },
      { notStarted: true }
    ]);
  });

  it('ends loading on failure and allows retrying the request', async () => {
    getStarfallGames.mockRejectedValueOnce(new Error('Network failure')).mockResolvedValueOnce([]);
    const { wrapper } = await mountLobby();
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toContain('We couldn’t load the games');
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('No games available yet');
    const retry = wrapper.findAll('button').find((button) => button.text() === 'Try again');
    expect(retry).toBeDefined();
    await retry!.trigger('click');
    await flushPromises();

    expect(getStarfallGames).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('No games available yet');
    wrapper.unmount();
  });
});

const openCreation = async () => {
  getStarfallGames.mockResolvedValue([]);
  const lobby = await mountLobby();
  await lobby.wrapper.get('button').trigger('click');
  return { ...lobby, dialog: new DOMWrapper(document.body.querySelector('dialog')!) };
};

describe('Game creation', () => {
  it('includes the checked expansion in the creation request', async () => {
    createStarfallGame.mockResolvedValue({ id: 'with-events' });
    const { dialog } = await openCreation();
    await dialog.get('input[type="checkbox"]').setValue(true);
    await dialog.get('button[type="submit"]').trigger('click');
    await vi.waitFor(() =>
      expect(createStarfallGame).toHaveBeenCalledWith({ startingHp: 50, expansions: ['crisis_events'] })
    );
  });

  it('creates with the default 50 HP and navigates to the new game', async () => {
    createStarfallGame.mockResolvedValue({ id: 'new-game' });
    const { dialog, router } = await openCreation();
    expect(dialog.element.open).toBe(true);
    expect(dialog.get('input').element.value).toBe('50');
    expect(dialog.get('input').attributes('min')).toBeUndefined();
    expect(dialog.get('input').attributes('step')).toBe('1');
    expect(dialog.get('input').attributes('inputmode')).toBe('numeric');
    expect(createStarfallGame).not.toHaveBeenCalled();
    await dialog.get('button[type="submit"]').trigger('click');
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/games/new-game'));
    expect(createStarfallGame).toHaveBeenCalledExactlyOnceWith({ startingHp: 50 });
    expect(document.body.querySelector('dialog')).toBeNull();
  });

  it.each([
    ['', 'Starting hp is required'],
    ['0', 'Min value is 10'],
    ['-1', 'Min value is 10'],
    ['1', 'Min value is 10'],
    ['9', 'Min value is 10'],
    ['501', 'Max value is 500'],
    ['1.5', 'Must be a whole number'],
    ['50.5', 'Must be a whole number'],
    ['499.9', 'Must be a whole number']
  ])('shows the current validation error for HP %s', async (hp, message) => {
    const { dialog, router } = await openCreation();
    await dialog.get('input').setValue(hp);
    await dialog.get('form').trigger('submit');
    await vi.waitFor(() => expect(dialog.get('[role="alert"]').text()).toBe(message));
    expect(createStarfallGame).not.toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe('/games');
  });

  it.each([10, 500])('creates with the boundary HP %s', async (hp) => {
    createStarfallGame.mockResolvedValue({ id: 'boundary-game' });
    const { dialog, router } = await openCreation();
    await dialog.get('input').setValue(hp);
    await dialog.get('form').trigger('submit');
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/games/boundary-game'));
    expect(createStarfallGame).toHaveBeenCalledExactlyOnceWith({ startingHp: hp });
    expect(document.body.querySelector('dialog')).toBeNull();
  });

  it('allows submitting a number after correcting an empty required field', async () => {
    createStarfallGame.mockResolvedValue({ id: 'corrected-game' });
    const { dialog, router } = await openCreation();
    await dialog.get('input').setValue('');
    await dialog.get('form').trigger('submit');
    await vi.waitFor(() => expect(dialog.get('[role="alert"]').text()).toBe('Starting hp is required'));
    expect(createStarfallGame).not.toHaveBeenCalled();

    await dialog.get('input').setValue(75);
    await dialog.get('form').trigger('submit');
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/games/corrected-game'));
    expect(createStarfallGame).toHaveBeenCalledExactlyOnceWith({ startingHp: 75 });
    expect(document.body.querySelector('dialog')).toBeNull();
  });

  it('navigates to the game ID supplied by the creation event', async () => {
    const { wrapper, router } = await openCreation();
    wrapper.getComponent(CreateGameModal).vm.$emit('created', 'new-game');
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/games/new-game'));
  });

  it('blocks duplicate submits and closing while loading, then allows retry after an API error', async () => {
    let rejectCreation!: (reason: Error) => void;
    createStarfallGame.mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectCreation = reject;
      })
    );
    createStarfallGame.mockResolvedValueOnce({ id: 'retry-game' });
    const { dialog, router } = await openCreation();
    await dialog.get('input').setValue(75);
    await dialog.get('form').trigger('submit');
    await vi.waitFor(() => expect(createStarfallGame).toHaveBeenCalledOnce());
    expect(dialog.get('input').attributes('disabled')).toBeDefined();
    expect(dialog.get('button[type="submit"]').attributes('aria-busy')).toBe('true');
    expect(dialog.findAll('button').every((button) => button.attributes('disabled') !== undefined)).toBe(true);
    await dialog.trigger('cancel');
    expect(dialog.element.open).toBe(true);
    await dialog.get('form').trigger('submit');
    expect(createStarfallGame).toHaveBeenCalledOnce();
    rejectCreation(new Error('Network failure'));
    await flushPromises();
    expect(dialog.get('[role="alert"]').text()).toContain('We couldn’t create the game');
    expect(dialog.get('input').element.value).toBe('75');
    expect(dialog.get('input').attributes('disabled')).toBeUndefined();
    expect(router.currentRoute.value.path).toBe('/games');
    expect(dialog.get('button[type="submit"]').attributes('aria-busy')).toBeUndefined();
    await dialog.get('form').trigger('submit');
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/games/retry-game'));
    expect(createStarfallGame).toHaveBeenCalledTimes(2);
    expect(createStarfallGame).toHaveBeenLastCalledWith({ startingHp: 75 });
    expect(document.body.querySelector('dialog')).toBeNull();
  });

  it('uses IntegerInput to block fractional HP entry', async () => {
    const { dialog } = await openCreation();
    const event = new InputEvent('beforeinput', { data: '.', cancelable: true });
    dialog.get('input').element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('cancels without creating a game and resets HP when reopened', async () => {
    const { dialog, wrapper } = await openCreation();
    await dialog.get('input').setValue(100);
    await dialog
      .findAll('button')
      .find((button) => button.text() === 'Cancel')!
      .trigger('click');
    expect(document.body.querySelector('dialog')).toBeNull();
    expect(createStarfallGame).not.toHaveBeenCalled();
    await wrapper.get('button').trigger('click');
    expect(document.body.querySelector('input')?.value).toBe('50');
  });
});
