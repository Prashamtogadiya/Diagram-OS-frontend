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
  Minus,
  MousePointer2,
  PaintBucket,
  Pencil,
  Spline,
  Square,
  StickyNote,
  Triangle,
  Type,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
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
  ],
];

export function Toolbar() {
  const tool = useCanvasStore((s) => s.tool);
  const setTool = useCanvasStore((s) => s.setTool);

  return (
    <div className="glass absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-xl p-1.5">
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
