/**
 * Dashboard: filterable board grid with a sidebar of views (recent,
 * starred, archived), folders and tags.
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Archive, Folder, LayoutGrid, PenTool, Plus, Star, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { boardsApi } from '@/services/api/boards.api';
import { BoardCard } from './BoardCard';
import { CreateBoardDialog } from './CreateBoardDialog';
import { CreateBoardTile } from './CreateBoardTile';
import { TopNav } from './TopNav';

type View = 'recent' | 'starred' | 'archived';

const VIEW_LABELS: Record<View, string> = {
  recent: 'All Boards',
  starred: 'Starred',
  archived: 'Archived',
};

export function DashboardPage() {
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<View>('recent');
  const [folder, setFolder] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const createOpen = params.get('create') === '1';

  const { data: boards = [], isLoading } = useQuery({
    queryKey: ['boards', view === 'archived'],
    queryFn: () => boardsApi.list(view === 'archived'),
  });

  const folders = useMemo(
    () => [...new Set(boards.map((b) => b.folder).filter((f): f is string => Boolean(f)))],
    [boards],
  );
  const tags = useMemo(() => [...new Set(boards.flatMap((b) => b.tags))], [boards]);

  const visible = useMemo(() => {
    let list = boards;
    if (view === 'starred') list = list.filter((b) => b.isStarred);
    if (view === 'archived') list = list.filter((b) => b.isArchived);
    else list = list.filter((b) => !b.isArchived);
    if (folder) list = list.filter((b) => b.folder === folder);
    if (tag) list = list.filter((b) => b.tags.includes(tag));
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (b) => b.name.toLowerCase().includes(q) || b.tags.some((t) => t.toLowerCase().includes(q)),
      );
    }
    return list;
  }, [boards, view, folder, tag, search]);

  const setCreateOpen = (open: boolean): void => {
    setParams(open ? { create: '1' } : {}, { replace: true });
  };

  const viewButton = (id: View, icon: React.ReactNode, label: string, block = true) => (
    <button
      className={cn(
        'flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors',
        block ? 'w-full' : 'shrink-0 whitespace-nowrap',
        view === id && !folder && !tag ? 'bg-primary/10 font-medium text-primary' : 'hover:bg-accent',
      )}
      onClick={() => { setView(id); setFolder(null); setTag(null); }}
    >
      {icon} {label}
    </button>
  );

  return (
    <div className="flex min-h-screen">
      {/* Sidebar: full viewport height, flush against the left edge and
          pinned while the board grid scrolls underneath it. */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col overflow-y-auto border-r bg-card md:flex">
        <div className="flex items-center gap-2 p-4 font-bold">
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <PenTool className="size-3.5" />
          </span>
          <span>DiagramOS</span>
        </div>

        <div className="flex-1 space-y-5 p-3">
          <nav className="space-y-0.5">
            {viewButton('recent', <LayoutGrid className="size-4" />, 'All Boards')}
            {viewButton('starred', <Star className="size-4" />, 'Starred')}
            {viewButton('archived', <Archive className="size-4" />, 'Archived')}
          </nav>

          {folders.length > 0 && (
            <div className="border-t pt-3">
              <h4 className="mb-1 px-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Folders</h4>
              <nav className="space-y-0.5">
                {folders.map((f) => (
                  <button key={f}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors',
                      folder === f ? 'bg-primary/10 font-medium text-primary' : 'hover:bg-accent',
                    )}
                    onClick={() => setFolder(folder === f ? null : f)}>
                    <Folder className="size-4 shrink-0" /> <span className="truncate">{f}</span>
                  </button>
                ))}
              </nav>
            </div>
          )}

          {tags.length > 0 && (
            <div className="border-t pt-3">
              <h4 className="mb-1.5 px-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tags</h4>
              <div className="flex flex-wrap gap-1.5 px-2.5">
                {tags.map((t) => (
                  <button key={t}
                    className={cn(
                      'flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors',
                      tag === t ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-accent',
                    )}
                    onClick={() => setTag(tag === t ? null : t)}>
                    <Tag className="size-3" /> {t}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav search={search} onSearch={setSearch} />

        {/* Mobile view switcher: the sidebar above is desktop-only, so small
            screens get the same three views as a horizontal chip row. */}
        <nav className="flex gap-2 overflow-x-auto border-b px-4 py-2 md:hidden">
          {viewButton('recent', <LayoutGrid className="size-4" />, 'All Boards', false)}
          {viewButton('starred', <Star className="size-4" />, 'Starred', false)}
          {viewButton('archived', <Archive className="size-4" />, 'Archived', false)}
        </nav>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h1 className="text-lg font-semibold capitalize">
              {folder ?? tag ?? VIEW_LABELS[view]} <span className="text-sm font-normal text-muted-foreground">({visible.length})</span>
            </h1>
            <Button size="sm" className="md:hidden" onClick={() => setCreateOpen(true)}>
              <Plus /> New
            </Button>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-5">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-80 rounded-xl" />)}
            </div>
          ) : view === 'archived' && visible.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-20 text-center">
              <p className="text-sm text-muted-foreground">No archived boards.</p>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-5">
              {view !== 'archived' && <CreateBoardTile onClick={() => setCreateOpen(true)} />}
              {visible.map((board) => <BoardCard key={board.id} board={board} />)}
            </div>
          )}
        </main>
      </div>

      <CreateBoardDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
