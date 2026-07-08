/**
 * Miro-style canvas comments — pins anchored to world-space points,
 * projected through the viewport as an HTML overlay.
 *
 * Each pin shows the author's avatar; clicking it opens the thread
 * (replies, resolve, delete); dragging repositions it. The comment tool
 * (see Toolbar) drops a new pin wherever you click, which opens the
 * composer handed down as `pending`.
 *
 * Pins live in the same query as the sidebar CommentsPanel; the two stay
 * in sync, and both update live via the board socket.
 */
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Send, Trash2, Undo2, X } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { boardsApi } from '@/services/api/boards.api';
import { getSocket } from '@/services/socket';
import { useAuthStore } from '@/store/authStore';
import type { Comment } from '@/types/api';
import { useCanvasStore } from '../store/canvasStore';

const PIN_COLORS = ['#f43f5e', '#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#06b6d4', '#ec4899'];
const colorFor = (id: string): string => {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return PIN_COLORS[Math.abs(hash) % PIN_COLORS.length];
};

const initials = (name: string): string =>
  name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';

const formatTime = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

const DRAG_THRESHOLD = 4;

interface Props {
  boardId: string;
  /** World point where the comment tool asked for a new pin, or null. */
  pending: { x: number; y: number } | null;
  onClearPending: () => void;
}

export function CanvasComments({ boardId, pending, onClearPending }: Props) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const viewport = useCanvasStore((s) => s.viewport);
  const setTool = useCanvasStore((s) => s.setTool);

  const [openId, setOpenId] = useState<string | null>(null);
  // Active drag. Position is written straight to the DOM node during the
  // drag (no React render per move), so it stays buttery; React only takes
  // over again on release via the optimistic cache update.
  const dragRef = useRef<{
    id: string;
    node: HTMLButtonElement;
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
    moved: boolean;
  } | null>(null);

  // Hover-close: leaving the pin (or the thread popover) schedules a close;
  // re-entering either one before it fires cancels it, so moving the cursor
  // from the pin onto the popover doesn't flicker it shut.
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelScheduledClose = (): void => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };
  const scheduleClose = (id: string): void => {
    cancelScheduledClose();
    closeTimerRef.current = setTimeout(() => {
      setOpenId((cur) => (cur === id ? null : cur));
    }, 200);
  };
  useEffect(() => () => cancelScheduledClose(), []);

  const { data: comments = [] } = useQuery({
    queryKey: ['comments', boardId],
    queryFn: () => boardsApi.comments(boardId),
  });

  const invalidate = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['comments', boardId] });
  };

  // Live sync: peers' pins appear / move / resolve / vanish without a manual
  // refresh. (The board room is already joined by useRealtime.)
  useEffect(() => {
    const socket = getSocket();
    socket.on('comment:new', invalidate);
    socket.on('comment:update', invalidate);
    socket.on('comment:delete', invalidate);
    return () => {
      socket.off('comment:new', invalidate);
      socket.off('comment:update', invalidate);
      socket.off('comment:delete', invalidate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId]);

  const addMutation = useMutation({
    mutationFn: (input: { body: string; parent?: string; x?: number; y?: number }) =>
      boardsApi.addComment(boardId, input),
    onSuccess: (comment) => {
      invalidate();
      getSocket().emit('comment:new', comment);
    },
  });

  const resolveMutation = useMutation({
    mutationFn: ({ id, isResolved }: { id: string; isResolved: boolean }) =>
      boardsApi.resolveComment(boardId, id, isResolved),
    onSuccess: (comment) => {
      invalidate();
      getSocket().emit('comment:update', comment);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => boardsApi.deleteComment(boardId, id),
    onSuccess: (_res, id) => {
      invalidate();
      getSocket().emit('comment:delete', { id });
    },
  });

  const moveMutation = useMutation({
    mutationFn: ({ id, x, y }: { id: string; x: number; y: number }) =>
      boardsApi.moveComment(boardId, id, x, y),
    // Optimistic: keep the pin where it was dropped so it never snaps back
    // to the old spot for a frame while the request is in flight.
    onMutate: async ({ id, x, y }) => {
      await queryClient.cancelQueries({ queryKey: ['comments', boardId] });
      const prev = queryClient.getQueryData<Comment[]>(['comments', boardId]);
      queryClient.setQueryData<Comment[]>(['comments', boardId], (old = []) =>
        old.map((c) => (c._id === id ? { ...c, x, y } : c)),
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['comments', boardId], ctx.prev);
    },
    onSuccess: (comment) => getSocket().emit('comment:update', comment),
    onSettled: invalidate,
  });

  // Esc closes whatever is open (composer first, then a thread).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      if (pending) onClearPending();
      else if (openId) setOpenId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending, openId, onClearPending]);

  // Click anywhere outside the open thread (and its own pin) closes it.
  useEffect(() => {
    if (!openId) return;
    const onPointerDown = (e: PointerEvent): void => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-thread-card]') || target.closest('[data-comment-pin]')) return;
      setOpenId(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [openId]);

  const toScreen = (x: number, y: number): { x: number; y: number } => ({
    x: x * viewport.scale + viewport.x,
    y: y * viewport.scale + viewport.y,
  });

  const pins = comments.filter(
    (c) => !c.parent && typeof c.x === 'number' && typeof c.y === 'number',
  );
  const repliesFor = (id: string): Comment[] => comments.filter((c) => c.parent === id);

  // ── Pin drag ────────────────────────────────────────────
  // The button captures the pointer on itself (not the inner avatar, which
  // may be an <img> that reloads and drops the capture) and moves via its
  // own node style during the drag — zero React renders per move.
  const onPinPointerDown = (e: React.PointerEvent<HTMLButtonElement>, comment: Comment): void => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const node = e.currentTarget;
    node.setPointerCapture(e.pointerId);
    dragRef.current = {
      id: comment._id,
      node,
      startX: e.clientX,
      startY: e.clientY,
      baseX: comment.x as number,
      baseY: comment.y as number,
      moved: false,
    };
  };

  const onPinPointerMove = (e: React.PointerEvent<HTMLButtonElement>): void => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      d.moved = true;
      d.node.style.cursor = 'grabbing';
      d.node.style.zIndex = '30';
      if (openId) setOpenId(null); // hide the thread while repositioning
    }
    if (!d.moved) return;
    const s = toScreen(d.baseX, d.baseY);
    d.node.style.left = `${s.x + dx}px`;
    d.node.style.top = `${s.y + dy}px`;
  };

  const onPinPointerUp = (e: React.PointerEvent<HTMLButtonElement>, comment: Comment): void => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    d.node.style.cursor = '';
    d.node.style.zIndex = '';
    if (!d.moved) {
      setOpenId((cur) => (cur === comment._id ? null : comment._id));
      return;
    }
    // Screen delta → world delta. The optimistic cache update re-renders the
    // pin at exactly this spot, so it never snaps back.
    const x = d.baseX + (e.clientX - d.startX) / viewport.scale;
    const y = d.baseY + (e.clientY - d.startY) / viewport.scale;
    moveMutation.mutate({ id: comment._id, x, y });
  };

  const openComment = openId ? pins.find((c) => c._id === openId) : undefined;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {pins.map((comment) => {
        const screen = toScreen(comment.x as number, comment.y as number);
        const color = colorFor(comment.author._id);
        return (
          <button
            key={comment._id}
            type="button"
            data-comment-pin
            onPointerDown={(e) => onPinPointerDown(e, comment)}
            onPointerMove={onPinPointerMove}
            onPointerUp={(e) => onPinPointerUp(e, comment)}
            onMouseEnter={() => {
              if (dragRef.current) return; // don't steal focus mid-drag
              cancelScheduledClose();
              setOpenId(comment._id);
            }}
            onMouseLeave={() => scheduleClose(comment._id)}
            style={{ left: screen.x, top: screen.y, borderColor: color, touchAction: 'none' }}
            className={cn(
              'pointer-events-auto absolute flex size-9 -translate-x-1/2 -translate-y-full select-none items-center justify-center',
              'cursor-grab rounded-full rounded-bl-none border-2 bg-background shadow-lg transition-transform',
              'hover:scale-110 active:scale-95',
              comment.isResolved && 'opacity-50',
              openId === comment._id && 'ring-2 ring-offset-2 ring-offset-background',
            )}
          >
            <Avatar className="pointer-events-none size-7">
              <AvatarImage src={comment.author.avatarUrl} draggable={false} />
              <AvatarFallback className="text-[10px]" style={{ background: color, color: '#fff' }}>
                {initials(comment.author.name)}
              </AvatarFallback>
            </Avatar>
            {comment.isResolved && (
              <span className="absolute -right-1 -top-1 flex size-3.5 items-center justify-center rounded-full bg-emerald-500 text-white">
                <Check className="size-2.5" />
              </span>
            )}
          </button>
        );
      })}

      {/* Open thread popover */}
      <AnimatePresence>
        {openComment && (
          <ThreadCard
            key={openComment._id}
            comment={openComment}
            replies={repliesFor(openComment._id)}
            screen={toScreen(openComment.x as number, openComment.y as number)}
            isOwn={openComment.author._id === user?.id}
            onMouseEnter={cancelScheduledClose}
            onMouseLeave={() => scheduleClose(openComment._id)}
            onReply={(body) => addMutation.mutate({ body, parent: openComment._id })}
            onResolve={() =>
              resolveMutation.mutate({ id: openComment._id, isResolved: !openComment.isResolved })
            }
            onDelete={() => {
              deleteMutation.mutate(openComment._id);
              setOpenId(null);
            }}
            onDeleteReply={(id) => deleteMutation.mutate(id)}
            onClose={() => setOpenId(null)}
            currentUserId={user?.id}
          />
        )}
      </AnimatePresence>

      {/* New-pin composer */}
      {pending && (
        <NewPinComposer
          screen={toScreen(pending.x, pending.y)}
          pending={addMutation.isPending}
          onSubmit={(body) => {
            addMutation.mutate(
              { body, x: pending.x, y: pending.y },
              {
                onSuccess: () => {
                  onClearPending();
                  setTool('select');
                },
              },
            );
          }}
          onCancel={onClearPending}
        />
      )}
    </div>
  );
}

// ── Thread popover ────────────────────────────────────────
function ThreadCard({
  comment,
  replies,
  screen,
  isOwn,
  onMouseEnter,
  onMouseLeave,
  onReply,
  onResolve,
  onDelete,
  onDeleteReply,
  onClose,
  currentUserId,
}: {
  comment: Comment;
  replies: Comment[];
  screen: { x: number; y: number };
  isOwn: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onReply: (body: string) => void;
  onResolve: () => void;
  onDelete: () => void;
  onDeleteReply: (id: string) => void;
  onClose: () => void;
  currentUserId?: string;
}) {
  const [body, setBody] = useState('');
  const submit = (): void => {
    if (!body.trim()) return;
    onReply(body.trim());
    setBody('');
  };

  return (
    <motion.div
      data-thread-card
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ left: screen.x + 14, top: screen.y - 14, transformOrigin: 'bottom left' }}
      className="pointer-events-auto absolute z-20 flex max-h-[70vh] w-72 -translate-y-full flex-col overflow-hidden rounded-xl border bg-card shadow-2xl"
      initial={{ opacity: 0, scale: 0.92, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: 8 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
    >
      <div className="flex items-center gap-1 border-b px-3 py-2">
        <span className="text-xs font-semibold">Comment</span>
        <div className="ml-auto flex gap-0.5">
          <Button variant="ghost" size="icon-sm" className="size-6"
            aria-label={comment.isResolved ? 'Reopen' : 'Resolve'} onClick={onResolve}>
            {comment.isResolved ? <Undo2 className="size-3.5" /> : <Check className="size-3.5" />}
          </Button>
          {isOwn && (
            <Button variant="ghost" size="icon-sm" className="size-6" aria-label="Delete comment" onClick={onDelete}>
              <Trash2 className="size-3.5" />
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" className="size-6" aria-label="Close" onClick={onClose}>
            <X className="size-3.5" />
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 scrollbar-thin">
        <ThreadEntry comment={comment} />
        {replies.map((reply) => (
          <div key={reply._id} className="border-l-2 pl-2">
            <ThreadEntry
              comment={reply}
              onDelete={reply.author._id === currentUserId ? () => onDeleteReply(reply._id) : undefined}
            />
          </div>
        ))}
      </div>

      <div className="flex gap-1.5 border-t p-2">
        <Textarea
          placeholder="Reply…"
          value={body}
          rows={1}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          className="max-h-24 min-h-9 resize-none py-2"
        />
        <Button size="icon" aria-label="Send reply" onClick={submit} disabled={!body.trim()}>
          <Send />
        </Button>
      </div>
    </motion.div>
  );
}

function ThreadEntry({ comment, onDelete }: { comment: Comment; onDelete?: () => void }) {
  return (
    <div className="group">
      <div className="flex items-center gap-2">
        <Avatar className="size-5">
          <AvatarImage src={comment.author.avatarUrl} />
          <AvatarFallback className="text-[9px]">{initials(comment.author.name)}</AvatarFallback>
        </Avatar>
        <span className="text-xs font-medium">{comment.author.name}</span>
        <span className="text-[10px] text-muted-foreground">{formatTime(comment.createdAt)}</span>
        {onDelete && (
          <Button variant="ghost" size="icon-sm" className="ml-auto size-5 opacity-0 group-hover:opacity-100"
            aria-label="Delete reply" onClick={onDelete}>
            <Trash2 className="size-3" />
          </Button>
        )}
      </div>
      <p className="mt-1 whitespace-pre-wrap break-words text-xs">{comment.body}</p>
    </div>
  );
}

// ── New pin composer ──────────────────────────────────────
function NewPinComposer({
  screen,
  pending,
  onSubmit,
  onCancel,
}: {
  screen: { x: number; y: number };
  pending: boolean;
  onSubmit: (body: string) => void;
  onCancel: () => void;
}) {
  const [body, setBody] = useState('');

  const submit = (): void => {
    if (!body.trim()) return;
    onSubmit(body.trim());
  };

  return (
    <div
      style={{ left: screen.x, top: screen.y }}
      className="pointer-events-auto absolute z-20 -translate-y-full"
    >
      {/* pin dot at the anchor point */}
      <span className="absolute left-0 top-full size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow" />
      <div className="w-64 overflow-hidden rounded-xl border bg-card shadow-2xl">
        <Textarea
          autoFocus
          placeholder="Add a comment…"
          value={body}
          rows={2}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          className="max-h-32 min-h-16 resize-none rounded-none border-0 focus-visible:ring-0"
        />
        <div className="flex justify-end gap-1.5 border-t p-2">
          <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
          <Button size="sm" onClick={submit} disabled={!body.trim() || pending}>
            <Send className="mr-1 size-3.5" /> Comment
          </Button>
        </div>
      </div>
    </div>
  );
}
