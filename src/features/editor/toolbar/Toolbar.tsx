/**
 * Floating bottom toolbar.
 *
 * A compact primary bar holds the everyday tools. Secondary tools (extra
 * shapes, highlighter/fade/paint, frame/code, and the whole flowchart
 * family) live in a tray that expands from the caret at the end of the bar,
 * so the default bar stays clean. The tray's open state is remembered per
 * device. Every tool — visible or trayed — has a keyboard shortcut, so the
 * tray is a visual declutter, never a speed cost.
 */
import { useState } from 'react';
import {
  ArrowUpRight,
  ChevronUp,
  Circle,
  Code2,
  Columns3,
  Diamond,
  Eraser,
  Frame,
  GitBranch,
  Hand,
  Highlighter,
  MessageCircle,
  Minus,
  MousePointer2,
  PaintBucket,
  Pencil,
  RectangleHorizontal,
  Redo2,
  Shapes,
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

// ── Primary bar (always visible) ──────────────────────────────────────
const NAV: ToolDef[] = [
  { tool: 'select', icon: <MousePointer2 />, label: 'Select', shortcut: 'V' },
  { tool: 'hand', icon: <Hand />, label: 'Hand', shortcut: 'H' },
];

const PRIMARY_SHAPES: ToolDef[] = [
  { tool: 'rect', icon: <Square />, label: 'Rectangle', shortcut: 'R' },
  { tool: 'ellipse', icon: <Circle />, label: 'Ellipse', shortcut: 'O' },
  { tool: 'diamond', icon: <Diamond />, label: 'Diamond', shortcut: 'D' },
  { tool: 'line', icon: <Minus />, label: 'Line', shortcut: 'L' },
  { tool: 'arrow', icon: <ArrowUpRight />, label: 'Arrow', shortcut: 'A' },
];

const PRIMARY_CREATE: ToolDef[] = [
  { tool: 'pencil', icon: <Pencil />, label: 'Pencil', shortcut: 'P' },
  { tool: 'text', icon: <Type />, label: 'Text', shortcut: 'T' },
  { tool: 'sticky', icon: <StickyNote />, label: 'Sticky note', shortcut: 'S' },
];

const ACTIONS: ToolDef[] = [
  { tool: 'connector', icon: <Spline />, label: 'Connector', shortcut: 'C' },
  { tool: 'eraser', icon: <Eraser />, label: 'Eraser', shortcut: 'E' },
  { tool: 'comment', icon: <MessageCircle />, label: 'Comment', shortcut: 'M' },
];

// ── Tray (revealed by the caret) ──────────────────────────────────────
const TRAY_SHAPES: ToolDef[] = [
  { tool: 'triangle', icon: <Triangle />, label: 'Triangle', shortcut: '⇧T' },
];

const TRAY_DRAW: ToolDef[] = [
  { tool: 'highlighter', icon: <Highlighter />, label: 'Highlighter', shortcut: '⇧P' },
  { tool: 'fade', icon: <Sparkles />, label: 'Vanishing highlighter', shortcut: '⇧H' },
  { tool: 'brush', icon: <PaintBucket />, label: 'Paint fill', shortcut: 'B' },
];

const TRAY_CONTENT: ToolDef[] = [
  { tool: 'frame', icon: <Frame />, label: 'Frame', shortcut: 'F' },
  { tool: 'code', icon: <Code2 />, label: 'Code block', shortcut: '⇧C' },
];

const TRAY_FLOW: ToolDef[] = [
  { tool: 'flow-process', icon: <RectangleHorizontal />, label: 'Process', shortcut: '1' },
  { tool: 'flow-decision', icon: <GitBranch />, label: 'Decision', shortcut: '2' },
  { tool: 'flow-terminator', icon: <Circle />, label: 'Start / End', shortcut: '3' },
  { tool: 'flow-io', icon: <Shapes />, label: 'Input / Output', shortcut: '4' },
  { tool: 'swimlane', icon: <Columns3 />, label: 'Swimlane', shortcut: '5' },
];

const TRAY_GROUPS = [TRAY_SHAPES, TRAY_DRAW, TRAY_CONTENT, TRAY_FLOW];
const TRAY_TOOLS = new Set<Tool>(TRAY_GROUPS.flat().map((d) => d.tool));

const TRAY_STORAGE_KEY = 'elemenz:toolbar-tray';

const ACTIVE_CLS =
  'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground';

function ToolButton({
  def,
  active,
  onSelect,
}: {
  def: ToolDef;
  active: boolean;
  onSelect: (tool: Tool) => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={def.label}
          className={cn('rounded-lg', active && ACTIVE_CLS)}
          onClick={() => onSelect(def.tool)}
        >
          {def.icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">
        {def.label}
        {def.shortcut && <Kbd className="bg-background/20 text-background">{def.shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

const VDivider = () => <Separator orientation="vertical" className="mx-1 h-6" />;

export function Toolbar() {
  const tool = useCanvasStore((s) => s.tool);
  const setTool = useCanvasStore((s) => s.setTool);
  const canUndo = useCanvasStore((s) => s.past.length > 0);
  const canRedo = useCanvasStore((s) => s.future.length > 0);
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);

  const [trayOpen, setTrayOpen] = useState(() => {
    try {
      return localStorage.getItem(TRAY_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggleTray = (): void =>
    setTrayOpen((open) => {
      const next = !open;
      try {
        localStorage.setItem(TRAY_STORAGE_KEY, next ? '1' : '0');
      } catch {
        /* storage unavailable — tray still toggles for this session */
      }
      return next;
    });

  // The current tool lives in the tray → flag the caret so the user can
  // find it even while the tray is collapsed.
  const trayActive = TRAY_TOOLS.has(tool);

  const renderList = (defs: ToolDef[]) =>
    defs.map((def) => (
      <ToolButton key={def.tool} def={def} active={tool === def.tool} onSelect={setTool} />
    ));

  return (
    <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2">
      {trayOpen && (
        <div className="glass flex items-center gap-0.5 rounded-xl p-1.5 duration-150 animate-in fade-in slide-in-from-bottom-1">
          {TRAY_GROUPS.map((group, i) => (
            <div key={i} className="flex items-center gap-0.5">
              {i > 0 && <VDivider />}
              {renderList(group)}
            </div>
          ))}
        </div>
      )}

      <div className="glass flex items-center gap-0.5 rounded-xl p-1.5">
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
        <VDivider />

        <div className="flex items-center gap-0.5">{renderList(NAV)}</div>
        <VDivider />

        <div className="flex items-center gap-0.5">{renderList(PRIMARY_SHAPES)}</div>
        <VDivider />

        <div className="flex items-center gap-0.5">{renderList(PRIMARY_CREATE)}</div>
        <VDivider />

        <div className="flex items-center gap-0.5">{renderList(ACTIONS)}</div>
        <VDivider />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={trayOpen ? 'Hide more tools' : 'More tools'}
              aria-expanded={trayOpen}
              className={cn(
                'rounded-lg',
                trayActive && !trayOpen && 'text-primary ring-1 ring-primary/40',
                trayOpen && 'text-primary',
              )}
              onClick={toggleTray}
            >
              <ChevronUp className={cn('transition-transform duration-200', trayOpen && 'rotate-180')} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">{trayOpen ? 'Hide more tools' : 'More tools'}</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
