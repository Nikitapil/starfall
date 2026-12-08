import { io, type Socket } from 'socket.io-client';
import { refreshAccessToken } from '@/api/api';
import { getAuthToken } from '@/helpers/token-helpers';
import type { GameView, PublicGameAction } from './game-types';

type StarfallTarget = { gameId: string; room?: never } | { room: 'games_lobby'; gameId?: never };

interface RealtimeCallbacks {
  onState: (game: GameView, action?: PublicGameAction) => void;
  onConnection: (ready: boolean) => void;
  onError: (status?: number) => void;
}

export function createGameRealtime(gameId: string, callbacks: RealtimeCallbacks) {
  return createStarfallConnection(
    { gameId },
    (socket, markReady) => {
      socket.on('game:state', (game: GameView, action?: PublicGameAction) => {
        if (game.id !== gameId || !markReady()) return;
        callbacks.onState(game, action);
        callbacks.onConnection(true);
      });
    },
    callbacks
  );
}

export function createLobbyRealtime(onListChanged: () => void) {
  return createStarfallConnection({ room: 'games_lobby' }, (socket, markReady) => {
    const refresh = () => {
      if (markReady()) onListChanged();
    };
    socket.on('games_lobby:ready', refresh);
    socket.on('game:created', refresh);
  });
}

function createStarfallConnection<TTarget extends StarfallTarget>(
  target: TTarget,
  listen: (socket: Socket, markReady: () => boolean) => void,
  callbacks: Partial<Pick<RealtimeCallbacks, 'onConnection' | 'onError'>> = {}
) {
  const origin = new URL(import.meta.env.VITE_API_BASE_URL || '/', window.location.href).origin;
  const socket = io(`${origin}/starfall`, {
    autoConnect: false,
    transports: ['websocket'],
    withCredentials: true,
    auth: (done) => done({ ...target, token: getAuthToken() })
  });
  let disposed = false;
  let stopped = true;
  let refreshing = false;
  let refreshed = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let retryDelay = 1000;

  const reconnect = () => {
    if (disposed || stopped || refreshing || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      if (!disposed && !stopped) socket.connect();
    }, retryDelay);
    retryDelay = Math.min(retryDelay * 2, 10000);
  };

  const fail = async (status?: number) => {
    if (disposed || stopped) return;
    callbacks.onConnection?.(false);
    if (status === 401 && !refreshed) {
      if (refreshing) return;
      refreshing = true;
      refreshed = true;
      socket.disconnect();
      try {
        await refreshAccessToken();
        if (!disposed && !stopped) socket.connect();
      } catch {
        if (!disposed && !stopped) {
          stopped = true;
          callbacks.onError?.(401);
        }
      } finally {
        refreshing = false;
      }
      return;
    }
    callbacks.onError?.(status);
    if (status === 400 || status === 401 || status === 403 || status === 404) {
      stopped = true;
      socket.disconnect();
    } else if (!socket.active) {
      reconnect();
    }
  };

  listen(socket, () => {
    if (disposed || stopped) return false;
    refreshed = false;
    retryDelay = 1000;
    return true;
  });
  socket.on('disconnect', (reason) => {
    if (disposed || stopped) return;
    callbacks.onConnection?.(false);
    if (reason === 'io server disconnect') reconnect();
  });
  socket.on('connect_error', (error: Error & { data?: { status?: number } }) => void fail(error.data?.status));
  socket.on('game:error', ({ status }: { status: number }) => void fail(status));

  return {
    connect() {
      if (disposed || !stopped) return;
      stopped = false;
      refreshed = false;
      clearTimeout(retryTimer);
      retryTimer = undefined;
      if (!refreshing) socket.connect();
    },
    clear() {
      disposed = true;
      clearTimeout(retryTimer);
      socket.removeAllListeners();
      socket.disconnect();
    }
  };
}
