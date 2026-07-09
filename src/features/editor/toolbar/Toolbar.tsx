/**
 * Floating bottom toolbar — tool switching with tooltips + shortcut hints.
 */
import {
  ArrowUpRight,
  Circle,
  Code2,
  Diamond,
  Eraser,
  Frame,
  Hand,
  Highlighter,
  MessageCircle,
  Minus,
  MousePointer2,
  PaintBucket,
  Pencil,
  Redo2,
  Sparkles,
  Spline,
  Square,
  StickyNote,
  Triangle,
  Type,
  Undo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { modKey } from '@/lib/platform';
import { cn } from '@/lib/utils';
import { useCanvasStore, type Tool } from '../store/canvasStore';

interface ToolDef {
  tool: Tool;
  icon: React.ReactNode;
  label: string;
  shortcut: string;
}

const GROUPS: ToolDef[][] = [
  [
    { tool: 'select', icon: <MousePointer2 />, label: 'Select', shortcut: 'V' },
    { tool: 'hand', icon: <Hand />, label: 'Hand', shortcut: 'H' },
  ],
  [
    { tool: 'rect', icon: <Square />, label: 'Rectangle', shortcut: 'R' },
    { tool: 'ellipse', icon: <Circle />, label: 'Ellipse', shortcut: 'O' },
    { tool: 'diamond', icon: <Diamond />, label: 'Diamond', shortcut: 'D' },
    { tool: 'triangle', icon: <Triangle />, label: 'Triangle', shortcut: '' },
    { tool: 'line', icon: <Minus />, label: 'Line', shortcut: 'L' },
    { tool: 'arrow', icon: <ArrowUpRight />, label: 'Arrow', shortcut: 'A' },
  ],
  [
    { tool: 'pencil', icon: <Pencil />, label: 'Pencil', shortcut: 'P' },
    { tool: 'highlighter', icon: <Highlighter />, label: 'Highlighter', shortcut: '' },
    { tool: 'fade', icon: <Sparkles />, label: 'Vanishing highlighter', shortcut: '' },
    { tool: 'brush', icon: <PaintBucket />, label: 'Paint fill', shortcut: 'B' },
  ],
  [
    { tool: 'text', icon: <Type />, label: 'Text', shortcut: 'T' },
    { tool: 'sticky', icon: <StickyNote />, label: 'Sticky note', shortcut: 'S' },
    { tool: 'frame', icon: <Frame />, label: 'Frame', shortcut: 'F' },
    { tool: 'code', icon: <Code2 />, label: 'Code block', shortcut: '' },
  ],
  [
    { tool: 'connector', icon: <Spline />, label: 'Connector', shortcut: 'C' },
    { tool: 'eraser', icon: <Eraser />, label: 'Eraser', shortcut: 'E' },
    { tool: 'comment', icon: <MessageCircle />, label: 'Comment', shortcut: 'M' },
  ],
];

export function Toolbar() {
  const tool = useCanvasStore((s) => s.tool);
  const setTool = useCanvasStore((s) => s.setTool);
  const canUndo = useCanvasStore((s) => s.past.length > 0);
  const canRedo = useCanvasStore((s) => s.future.length > 0);
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);

  return (
    <div className="glass absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-xl p-1.5">
      <div className="flex items-center gap-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Undo" className="rounded-lg"
              disabled={!canUndo} onClick={undo}>
              <Undo2 />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Undo <Kbd className="bg-background/20 text-background">{modKey}Z</Kbd></TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Redo" className="rounded-lg"
              disabled={!canRedo} onClick={redo}>
              <Redo2 />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Redo <Kbd className="bg-background/20 text-background">{modKey}⇧Z</Kbd></TooltipContent>
        </Tooltip>
      </div>
      <Separator orientation="vertical" className="mx-1 h-6" />

      {GROUPS.map((group, gi) => (
        <div key={gi} className="flex items-center gap-0.5">
          {gi > 0 && <Separator orientation="vertical" className="mx-1 h-6" />}
          {group.map((def) => (
            <Tooltip key={def.tool}>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={def.label}
                  className={cn(
                    'rounded-lg',
                    tool === def.tool && 'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground',
                  )}
                  onClick={() => setTool(def.tool)}
                >
                  {def.icon}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">
                {def.label}
                {def.shortcut && <Kbd className="bg-background/20 text-background">{def.shortcut}</Kbd>}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      ))}
    </div>
  );
}
