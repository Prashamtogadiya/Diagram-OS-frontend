/**
 * Version history: save labeled snapshots, inspect a diff summary,
 * restore a previous scene.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, RotateCcw, GitCompare } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { boardsApi } from '@/services/api/boards.api';
import { useCanvasStore } from '../store/canvasStore';

export function VersionsPanel({ boardId }: { boardId: string }) {
  const queryClient = useQueryClient();
  const [label, setLabel] = useState('');
  const [diff, setDiff] = useState<{ id: string; text: string } | null>(null);

  const { data: versions = [] } = useQuery({
    queryKey: ['versions', boardId],
    queryFn: () => boardsApi.versions(boardId),
  });

  const saveMutation = useMutation({
    mutationFn: () => boardsApi.createVersion(boardId, label.trim() || 'Snapshot'),
    onSuccess: () => {
      setLabel('');
      void queryClient.invalidateQueries({ queryKey: ['versions', boardId] });
      toast.success('Version saved');
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (versionId: string) => boardsApi.restoreVersion(boardId, versionId),
    onSuccess: (elements) => {
      useCanvasStore.getState().loadScene(boardId, elements);
      void queryClient.invalidateQueries({ queryKey: ['versions', boardId] });
      toast.success('Version restored');
    },
  });

  const showDiff = async (versionId: string): Promise<void> => {
    const d = await boardsApi.diffVersion(boardId, versionId);
    setDiff({ id: versionId, text: `+${d.added} added · −${d.removed} removed · ~${d.changed} changed` });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-1.5 border-b p-3">
        <Input placeholder="Version label…" value={label} onChange={(e) => setLabel(e.target.value)} />
        <Button size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
          Save
        </Button>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-2 p-3">
          {versions.length === 0 && (
            <p className="py-8 text-center text-xs text-muted-foreground">No versions saved yet</p>
          )}
          {versions.map((version) => (
            <div key={version._id} className="rounded-lg border p-2.5">
              <div className="flex items-center gap-2">
                <History className="size-3.5 text-muted-foreground" />
                <span className="flex-1 truncate text-xs font-medium">{version.label}</span>
                <span className="text-[10px] text-muted-foreground">{version.elementCount} obj</span>
              </div>
              <div className="mt-1 text-[10px] text-muted-foreground">
                {version.author.name} · {new Date(version.createdAt).toLocaleString()}
              </div>
              {diff?.id === version._id && (
                <div className="mt-1.5 rounded bg-accent px-2 py-1 font-mono text-[10px]">{diff.text}</div>
              )}
              <div className="mt-1.5 flex gap-1">
                <Button variant="outline" size="sm" className="h-6 flex-1 text-[11px]"
                  onClick={() => void showDiff(version._id)}>
                  <GitCompare className="size-3" /> Diff
                </Button>
                <Button variant="outline" size="sm" className="h-6 flex-1 text-[11px]"
                  onClick={() => restoreMutation.mutate(version._id)} disabled={restoreMutation.isPending}>
                  <RotateCcw className="size-3" /> Restore
                </Button>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
