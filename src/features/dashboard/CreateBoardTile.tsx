/**
 * "Create a board" grid tile — a dashed dropzone-style card with a
 * centered plus icon, matching the create-project affordance used across
 * the dashboard's board grid. Mirrors BoardCard's aspect-video thumbnail +
 * label structure exactly so both tiles come out the same height in the
 * grid, edge-to-edge with no boxed background.
 */
import { Plus } from 'lucide-react';

export function CreateBoardTile({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group -m-2 flex flex-col rounded-xl p-2 text-left transition-colors duration-300 ease-out hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex aspect-video w-full items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 transition-colors group-hover:border-primary group-hover:bg-primary/5">
        <Plus className="size-8 text-muted-foreground/50 transition-colors group-hover:text-primary" />
      </div>
      <div className="space-y-1.5 px-0.5 py-2.5">
        <h3 className="text-sm font-semibold">Create New Project</h3>
        <p className="text-xs text-muted-foreground">Start from a blank board</p>
      </div>
    </button>
  );
}
