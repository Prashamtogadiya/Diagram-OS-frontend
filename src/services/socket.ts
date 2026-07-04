/**
 * Socket.io client singleton. Connected lazily with the current access
 * token; the editor's realtime hook owns join/leave lifecycles.
 */
import { io, type Socket } from 'socket.io-client';
import { useAuthStore } from '@/store/authStore';

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  const { accessToken, user } = useAuthStore.getState();

  if (!socket) {
    socket = io('/', {
      autoConnect: false,
      auth: { token: accessToken, name: user?.name },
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
