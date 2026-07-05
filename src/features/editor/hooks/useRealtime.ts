/**
 * Realtime collaboration hook: joins the board room, wires socket events
 * into the canvas store, and injects the outgoing emitter used by local
 * mutations. Conflict strategy is last-write-wins per element.
 */
import { useEffect } from 'react';
import { toast } from 'sonner';
import { getSocket } from '@/services/socket';
import { useCanvasStore } from '../store/canvasStore';
import type { CanvasElement, Collaborator } from '@/types/element';

export const useRealtime = (boardId: string | undefined): void => {
  useEffect(() => {
    if (!boardId) return;
    const socket = getSocket();
    const store = useCanvasStore.getState();

    socket.connect();
    socket.emit('board:join', boardId);

    store.setEmitter({
      upsert: (elements: CanvasElement[]) => socket.emit('element:upsert', { elements }),
      remove: (ids: string[]) => socket.emit('element:delete', { ids }),
    });

    const onPresence = (list: Collaborator[]) => useCanvasStore.getState().setCollaborators(list);
    const onLeft = ({ socketId }: { socketId: string }) =>
      useCanvasStore.getState().removeCollaborator(socketId);
    const onCursor = ({ x, y, socketId }: { x: number; y: number; socketId: string }) =>
      useCanvasStore.getState().setCollaboratorCursor(socketId, { x, y });
    const onUpsert = ({ elements }: { elements: CanvasElement[] }) =>
      useCanvasStore.getState().upsertElements(elements, { remote: true });
    const onDelete = ({ ids }: { ids: string[] }) =>
      useCanvasStore.getState().deleteElements(ids, { remote: true });
    const onReconnect = () => socket.emit('board:join', boardId);
    // The server rejects joins for boards you no longer have access to
    // (e.g. removed mid-session) — surface it instead of failing silently.
    const onJoinError = () => toast.error("You don't have access to this board anymore");

    socket.on('presence:list', onPresence);
    socket.on('presence:left', onLeft);
    socket.on('cursor:move', onCursor);
    socket.on('element:upsert', onUpsert);
    socket.on('element:delete', onDelete);
    socket.on('connect', onReconnect);
    socket.on('board:join-error', onJoinError);

    return () => {
      socket.emit('board:leave');
      socket.off('presence:list', onPresence);
      socket.off('presence:left', onLeft);
      socket.off('cursor:move', onCursor);
      socket.off('element:upsert', onUpsert);
      socket.off('element:delete', onDelete);
      socket.off('connect', onReconnect);
      socket.off('board:join-error', onJoinError);
      useCanvasStore.getState().setEmitter(null);
    };
  }, [boardId]);
};
