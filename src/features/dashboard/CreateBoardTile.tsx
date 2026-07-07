/**
 * Large "create a board" grid tile — a dashed dropzone-style card with a
 * centered plus icon, matching the create-project affordance used across
 * the dashboard's board grid.
 */
import { Plus } from 'lucide-react';

export function CreateBoardTile({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group flex h-52 flex-col gap-2 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex flex-1 items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 transition-colors group-hover:border-primary group-hover:bg-primary/5">
        <Plus className="size-8 text-muted-foreground/50 transition-colors group-hover:text-primary" />
      </div>
      <span className="text-sm font-semibold">Create New Project</span>
    </button>
  );
}
