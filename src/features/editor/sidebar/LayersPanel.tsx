/**
 * Layer list — every element ordered top-to-bottom with select, lock
 * and delete affordances.
 */
import { Lock, LockOpen, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useCanvasStore } from '../store/canvasStore';
import { elementBounds } from '../utils/geometry';
import type { CanvasElement } from '@/types/element';

const labelFor = (el: CanvasElement): string =>
  el.data.label ?? el.data.tableName ?? (el.data.text ? el.data.text.slice(0, 24) : el.type);

export function LayersPanel() {
  const elements = useCanvasStore((s) => s.elements);
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const { setSelection, setLocked, deleteElements, setViewport } = useCanvasStore.getState();

  const ordered = Object.values(elements).sort((a, b) => b.zIndex - a.zIndex);

  /** Double-click: pan the camera so the element sits at screen center. */
  const jumpTo = (el: CanvasElement): void => {
    const { scale } = useCanvasStore.getState().viewport;
    const b = elementBounds(el);
    setViewport({
      x: window.innerWidth / 2 - (b.x + b.width / 2) * scale,
      y: window.innerHeight / 2 - (b.y + b.height / 2) * scale,
      scale,
    });
  };

  return (
    <div className="h-full overflow-y-auto overscroll-contain scrollbar-thin">
      <div className="space-y-0.5 p-3">
        {ordered.length === 0 && (
          <p className="py-8 text-center text-xs text-muted-foreground">Canvas is empty</p>
        )}
        {ordered.map((el) => (
          <div
            key={el.id}
            className={cn(
              'group flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs',
              selectedIds.includes(el.id) ? 'bg-primary/10 text-primary' : 'hover:bg-accent',
            )}
            onClick={() => setSelection([el.id])}
            onDoubleClick={() => jumpTo(el)}
            title="Double-click to jump to element"
          >
            <span className="size-2 shrink-0 rounded-full" style={{ background: el.style.stroke === 'transparent' ? '#94a3b8' : el.style.stroke }} />
            <span className="flex-1 truncate">{labelFor(el)}</span>
            <span className="text-[10px] uppercase text-muted-foreground">{el.type}</span>
            <Button variant="ghost" size="icon-sm" aria-label="Toggle lock"
              className={cn('size-5 opacity-0 group-hover:opacity-100', el.locked && 'opacity-100')}
              onClick={(e) => { e.stopPropagation(); setLocked([el.id], !el.locked); }}>
              {el.locked ? <Lock className="size-3" /> : <LockOpen className="size-3" />}
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Delete element"
              className="size-5 opacity-0 group-hover:opacity-100"
              onClick={(e) => { e.stopPropagation(); deleteElements([el.id]); }}>
              <Trash2 className="size-3" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
