/**
 * New-board dialog: name, optional folder/tags — or start from a template.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutTemplate, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiErrorMessage } from '@/services/api/client';
import { boardsApi } from '@/services/api/boards.api';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateBoardDialog({ open, onOpenChange }: Props) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [folder, setFolder] = useState('');
  const [tags, setTags] = useState('');

  const { data: templates = [] } = useQuery({
    queryKey: ['templates'],
    queryFn: boardsApi.templates,
    enabled: open,
  });

  const create = useMutation({
    mutationFn: () =>
      boardsApi.create({
        name: name.trim(),
        folder: folder.trim() || undefined,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      }),
    onSuccess: (board) => {
      void queryClient.invalidateQueries({ queryKey: ['boards'] });
      onOpenChange(false);
      navigate(`/board/${board.id}`);
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });

  const fromTemplate = useMutation({
    mutationFn: (templateId: string) => boardsApi.instantiateTemplate(templateId),
    onSuccess: (board) => {
      void queryClient.invalidateQueries({ queryKey: ['boards'] });
      onOpenChange(false);
      navigate(`/board/${board.id}`);
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a board</DialogTitle>
          <DialogDescription>Start blank or from a template.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="board-name">Name</Label>
            <Input id="board-name" autoFocus placeholder="Payment service architecture"
              value={name} onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && name.trim() && create.mutate()} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="board-folder">Folder</Label>
              <Input id="board-folder" placeholder="Backend" value={folder}
                onChange={(e) => setFolder(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="board-tags">Tags (comma-separated)</Label>
              <Input id="board-tags" placeholder="api, v2" value={tags}
                onChange={(e) => setTags(e.target.value)} />
            </div>
          </div>

          {templates.length > 0 && (
            <div className="space-y-1.5">
              <Label>Templates</Label>
              <div className="grid max-h-32 grid-cols-2 gap-2 overflow-y-auto">
                {templates.map((template) => (
                  <button key={template._id}
                    className="flex items-center gap-2 rounded-md border p-2 text-left text-xs hover:border-primary hover:text-primary"
                    onClick={() => fromTemplate.mutate(template._id)}>
                    <LayoutTemplate className="size-3.5 shrink-0" />
                    <span className="truncate">{template.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button onClick={() => create.mutate()} disabled={!name.trim() || create.isPending}>
            {create.isPending && <Loader2 className="animate-spin" />} Create board
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
