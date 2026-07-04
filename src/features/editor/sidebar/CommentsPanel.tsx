/**
 * Comment threads: top-level comments with replies, resolve toggles
 * and deletion. Realtime broadcast via the board socket.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CornerDownRight, Send, Trash2, Undo2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { boardsApi } from '@/services/api/boards.api';
import { getSocket } from '@/services/socket';
import { useAuthStore } from '@/store/authStore';
import type { Comment } from '@/types/api';

export function CommentsPanel({ boardId }: { boardId: string }) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);

  const { data: comments = [] } = useQuery({
    queryKey: ['comments', boardId],
    queryFn: () => boardsApi.comments(boardId),
  });

  const invalidate = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['comments', boardId] });
  };

  const addMutation = useMutation({
    mutationFn: (input: { body: string; parent?: string }) => boardsApi.addComment(boardId, input),
    onSuccess: (comment) => {
      invalidate();
      getSocket().emit('comment:new', comment);
      setBody('');
      setReplyTo(null);
    },
  });

  const resolveMutation = useMutation({
    mutationFn: ({ id, isResolved }: { id: string; isResolved: boolean }) =>
      boardsApi.resolveComment(boardId, id, isResolved),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => boardsApi.deleteComment(boardId, id),
    onSuccess: invalidate,
  });

  const topLevel = comments.filter((c) => !c.parent);
  const repliesFor = (id: string): Comment[] => comments.filter((c) => c.parent === id);

  const submit = (): void => {
    if (!body.trim()) return;
    addMutation.mutate({ body: body.trim(), parent: replyTo ?? undefined });
  };

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-3 p-3">
          {topLevel.length === 0 && (
            <p className="py-8 text-center text-xs text-muted-foreground">No comments yet</p>
          )}
          {topLevel.map((comment) => (
            <div key={comment._id}
              className={cn('rounded-lg border p-2.5', comment.isResolved && 'opacity-55')}>
              <CommentRow comment={comment} isOwn={comment.author._id === user?.id}
                onResolve={() => resolveMutation.mutate({ id: comment._id, isResolved: !comment.isResolved })}
                onDelete={() => deleteMutation.mutate(comment._id)} />
              {repliesFor(comment._id).map((reply) => (
                <div key={reply._id} className="ml-4 mt-2 border-l-2 pl-2">
                  <CommentRow comment={reply} isOwn={reply.author._id === user?.id}
                    onDelete={() => deleteMutation.mutate(reply._id)} />
                </div>
              ))}
              <button
                className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary"
                onClick={() => setReplyTo(comment._id)}>
                <CornerDownRight className="size-3" /> Reply
              </button>
            </div>
          ))}
        </div>
      </ScrollArea>

      <div className="border-t p-3">
        {replyTo && (
          <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
            Replying to a thread
            <button onClick={() => setReplyTo(null)} className="hover:text-foreground">Cancel</button>
          </div>
        )}
        <div className="flex gap-1.5">
          <Input placeholder="Write a comment…" value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()} />
          <Button size="icon" aria-label="Send comment" onClick={submit} disabled={addMutation.isPending}>
            <Send />
          </Button>
        </div>
      </div>
    </div>
  );
}

function CommentRow({
  comment,
  isOwn,
  onResolve,
  onDelete,
}: {
  comment: Comment;
  isOwn: boolean;
  onResolve?: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group">
      <div className="flex items-center gap-2">
        <Avatar className="size-5">
          <AvatarImage src={comment.author.avatarUrl} />
          <AvatarFallback className="text-[9px]">{comment.author.name.slice(0, 2).toUpperCase()}</AvatarFallback>
        </Avatar>
        <span className="text-xs font-medium">{comment.author.name}</span>
        <span className="text-[10px] text-muted-foreground">
          {new Date(comment.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </span>
        <span className="ml-auto flex gap-0.5 opacity-0 group-hover:opacity-100">
          {onResolve && (
            <Button variant="ghost" size="icon-sm" className="size-5"
              aria-label={comment.isResolved ? 'Reopen' : 'Resolve'} onClick={onResolve}>
              {comment.isResolved ? <Undo2 className="size-3" /> : <Check className="size-3" />}
            </Button>
          )}
          {isOwn && (
            <Button variant="ghost" size="icon-sm" className="size-5" aria-label="Delete comment" onClick={onDelete}>
              <Trash2 className="size-3" />
            </Button>
          )}
        </span>
      </div>
      <p className="mt-1 whitespace-pre-wrap text-xs">{comment.body}</p>
    </div>
  );
}
