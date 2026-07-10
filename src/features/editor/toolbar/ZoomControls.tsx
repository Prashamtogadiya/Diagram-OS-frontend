/**
 * Zoom dock: zoom in/out, reset, zoom-to-fit, grid + snap toggles.
 */
import { useState } from 'react';
import { Grid3X3, HelpCircle, Keyboard, Magnet, Maximize, Minus, Plus, Ruler } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { CONTENT_PADDING, MAX_SCALE, MIN_SCALE } from '@/constants/canvas';
import { useCanvasStore } from '../store/canvasStore';
import { contentBounds } from '../utils/geometry';
import { KeyboardShortcutsDialog } from './KeyboardShortcutsDialog';

export function ZoomControls() {
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const viewport = useCanvasStore((s) => s.viewport);
  const gridVisible = useCanvasStore((s) => s.gridVisible);
  const snapToGrid = useCanvasStore((s) => s.snapToGrid);
  const rulersVisible = useCanvasStore((s) => s.rulersVisible);
  const { setViewport, toggleGrid, toggleSnap, toggleRulers } = useCanvasStore.getState();

  const zoomBy = (factor: number): void => {
    const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, viewport.scale * factor));
    // Zoom around screen center.
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const wx = (cx - viewport.x) / viewport.scale;
    const wy = (cy - viewport.y) / viewport.scale;
    setViewport({ x: cx - wx * scale, y: cy - wy * scale, scale });
  };

  const zoomToFit = (): void => {
    const elements = Object.values(useCanvasStore.getState().elements);
    const bounds = contentBounds(elements);
    if (!bounds) {
      setViewport({ x: 0, y: 0, scale: 1 });
      return;
    }
    const scale = Math.min(
      2,
      window.innerWidth / (bounds.width + CONTENT_PADDING * 2),
      window.innerHeight / (bounds.height + CONTENT_PADDING * 2),
    );
    setViewport({
      x: window.innerWidth / 2 - (bounds.x + bounds.width / 2) * scale,
      y: window.innerHeight / 2 - (bounds.y + bounds.height / 2) * scale,
      scale,
    });
  };

  return (
    <div className="glass absolute bottom-4 left-4 z-20 flex items-center gap-0.5 rounded-xl p-1">
      <Button variant="ghost" size="icon-sm" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.2)}>
        <Minus />
      </Button>
      <button
        className="min-w-12 rounded-md px-1 text-center text-xs font-medium tabular-nums hover:bg-accent"
        onClick={() => setViewport({ ...viewport, scale: 1 })}
        title="Reset zoom"
      >
        {Math.round(viewport.scale * 100)}%
      </button>
      <Button variant="ghost" size="icon-sm" aria-label="Zoom in" onClick={() => zoomBy(1.2)}>
        <Plus />
      </Button>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Zoom to fit" onClick={zoomToFit}>
            <Maximize />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Zoom to fit</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Toggle grid"
            className={cn(gridVisible && 'text-primary')} onClick={toggleGrid}>
            <Grid3X3 />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Toggle grid</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Snap to grid"
            className={cn(snapToGrid && 'text-primary')} onClick={toggleSnap}>
            <Magnet />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Snap to grid</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Toggle rulers"
            className={cn(rulersVisible && 'text-primary')} onClick={toggleRulers}>
            <Ruler />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Toggle rulers</TooltipContent>
      </Tooltip>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Help">
            <HelpCircle />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top">
          <DropdownMenuItem onClick={() => setShortcutsOpen(true)}>
            <Keyboard /> Keyboard shortcuts
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <KeyboardShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </div>
  );
}
