/**
 * Socket.io client singleton. Connected lazily with the current access
 * token; the editor's realtime hook owns join/leave lifecycles.
 *
 * The socket connects DIRECTLY to the backend, not through the Vite dev
 * proxy. Routing socket.io's reconnection loop through the proxy means
 * that whenever the backend is down, every retry (~every 6s, forever)
 * prints an ECONNREFUSED error in the Vite terminal. Connecting straight
 * to the API keeps those failures in the browser console where they
 * belong. The backend's socket CORS already allows the dev origin.
 *
 * - dev:  VITE_SOCKET_URL or http://localhost:5176
 * - prod: same-origin ('/'), so a reverse proxy in front of both works.
 */
import { io, type Socket } from 'socket.io-client';
import { useAuthStore } from '@/store/authStore';

const SOCKET_URL =
  (import.meta.env.VITE_SOCKET_URL as string | undefined) ||
  (import.meta.env.DEV ? 'http://localhost:5176' : '/');

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  const { accessToken, user } = useAuthStore.getState();

  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      auth: { token: accessToken, name: user?.name },
      // Cap the backoff so a downed backend retries at a calm cadence
      // instead of hammering; still recovers on its own once it's back.
      reconnectionDelayMax: 10000,
    });
  } else {
    // Keep handshake credentials fresh across token refreshes.
    socket.auth = { token: accessToken, name: user?.name };
  }
  return socket;
};

export const disconnectSocket = (): void => {
  socket?.disconnect();
  socket = null;
};
