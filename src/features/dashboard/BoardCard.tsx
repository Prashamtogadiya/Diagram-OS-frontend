/**
 * Board card in the dashboard grid: preview strip, metadata, star
 * toggle and a management menu (rename, duplicate, archive, delete…).
 */
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Archive, ArchiveRestore, Copy, ImageUp, Loader2, MoreHorizontal, Pencil, Star, Trash2, LayoutTemplate,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/services/api/client';
import { boardsApi } from '@/services/api/boards.api';
import type { Board } from '@/types/api';
import { BoardThumbnail } from './BoardThumbnail';

export function BoardCard({ board }: { board: Board }) {
  const queryClient = useQueryClient();
  const [renameOpen, setRenameOpen] = useState(false);
  const [name, setName] = useState(board.name);
  const [imageReady, setImageReady] = useState(false);
  const thumbnailInputRef = useRef<HTMLInputElement>(null);

  const invalidate = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['boards'] });
  };
  const onError = (err: unknown): void => {
    toast.error(apiErrorMessage(err));
  };

  const star = useMutation({ mutationFn: () => boardsApi.star(board.id), onSuccess: invalidate, onError });
  const duplicate = useMutation({
    mutationFn: () => boardsApi.duplicate(board.id),
    onSuccess: () => { invalidate(); toast.success('Board duplicated'); },
    onError,
  });
  const archive = useMutation({
    mutationFn: () => boardsApi.archive(board.id, !board.isArchived),
    onSuccess: invalidate,
    onError,
  });
  const remove = useMutation({
    mutationFn: () => boardsApi.remove(board.id),
    onSuccess: () => { invalidate(); toast.success('Board deleted'); },
    onError,
  });
  const rename = useMutation({
    mutationFn: () => boardsApi.update(board.id, { name: name.trim() }),
    onSuccess: () => { invalidate(); setRenameOpen(false); },
    onError,
  });
  const saveTemplate = useMutation({
    mutationFn: () => boardsApi.saveAsTemplate({ boardId: board.id, name: board.name }),
    onSuccess: () => toast.success('Saved as template'),
    onError,
  });
  const uploadThumbnail = useMutation({
    mutationFn: (file: File) => boardsApi.uploadThumbnail(board.id, file),
    onSuccess: () => { invalidate(); toast.success('Thumbnail updated'); },
    onError,
  });

  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      className="group relative -m-2 rounded-xl p-2 transition-colors duration-300 ease-out hover:bg-accent">
      <Link to={`/board/${board.id}`} className="block">
        <div className="relative aspect-video w-full overflow-hidden rounded-xl">
          <BoardThumbnail board={board} onReady={() => setImageReady(true)} />
          {uploadThumbnail.isPending && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40">
              <Loader2 className="size-5 animate-spin text-white" />
            </div>
          )}
        </div>
        {/* Title/metadata only writes in once the thumbnail above has
            actually painted, so cards reveal image-first like a video
            thumbnail loading before its title. */}
        <motion.div
          className="space-y-1.5 px-0.5 py-2.5"
          initial={{ opacity: 0, y: 6 }}
          animate={imageReady ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        >
          <div className="flex items-center gap-2">
            <h3 className="flex-1 truncate text-sm font-semibold">{board.name}</h3>
            {board.isArchived && <Badge variant="secondary">Archived</Badge>}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            Edited {new Date(board.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            {board.folder && ` · ${board.folder}`}
          </p>
          {board.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {board.tags.slice(0, 3).map((tag) => (
                <Badge key={tag} variant="outline" className="text-[10px]">{tag}</Badge>
              ))}
            </div>
          )}
        </motion.div>
      </Link>

      <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
        <Button variant="secondary" size="icon-sm" aria-label="Star board"
          className={cn('backdrop-blur', board.isStarred && 'opacity-100')}
          onClick={() => star.mutate()}>
          <Star className={cn(board.isStarred && 'fill-amber-400 text-amber-400')} />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size="icon-sm" aria-label="Board menu" className="backdrop-blur">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setRenameOpen(true)}><Pencil /> Rename</DropdownMenuItem>
            <DropdownMenuItem onClick={() => thumbnailInputRef.current?.click()}>
              <ImageUp /> Change thumbnail
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => duplicate.mutate()}><Copy /> Duplicate</DropdownMenuItem>
            <DropdownMenuItem onClick={() => saveTemplate.mutate()}><LayoutTemplate /> Save as template</DropdownMenuItem>
            <DropdownMenuItem onClick={() => archive.mutate()}>
              {board.isArchived ? <><ArchiveRestore /> Restore</> : <><Archive /> Archive</>}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => remove.mutate()}>
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {board.isStarred && (
        <Star className="absolute right-2 top-2 size-4 fill-amber-400 text-amber-400 group-hover:opacity-0" />
      )}

      <input
        ref={thumbnailInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) uploadThumbnail.mutate(file);
          e.target.value = '';
        }}
      />

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Rename board</DialogTitle></DialogHeader>
          <Input value={name} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && rename.mutate()} />
          <DialogFooter>
            <Button onClick={() => rename.mutate()} disabled={!name.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
