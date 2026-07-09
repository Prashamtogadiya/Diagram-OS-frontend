/**
 * Keyboard shortcuts reference — lists every tool hotkey and action
 * shortcut wired up in useCanvasShortcuts.ts / Toolbar.tsx so users don't
 * have to guess. Opened from the zoom dock's help menu.
 */
import {
  ArrowUpRight, BringToFront, Circle, ClipboardPaste, Code2, Columns3, Copy, CopyPlus, Diamond,
  Eraser, Frame, GitBranch, Grid3X3, Group, Hand, Highlighter, Lock, MessageCircle, Minus, Move,
  MousePointer2, PaintBucket, Pencil, RectangleHorizontal, Redo2, SendToBack, Shapes, Sparkles,
  Spline, Square, StickyNote, Trash2, Triangle, Type, Undo2, Ungroup, ZoomIn,
  type LucideIcon,
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/kbd';
import { modKey } from '@/lib/platform';

interface ShortcutEntry {
  icon: LucideIcon | null;
  label: string;
  keys: string[];
}

const TOOL_SHORTCUTS: ShortcutEntry[] = [
  { icon: MousePointer2, label: 'Select', keys: ['V'] },
  { icon: Hand, label: 'Hand (pan)', keys: ['H'] },
  { icon: Square, label: 'Rectangle', keys: ['R'] },
  { icon: Circle, label: 'Ellipse', keys: ['O'] },
  { icon: Diamond, label: 'Diamond', keys: ['D'] },
  { icon: Triangle, label: 'Triangle', keys: ['⇧', 'T'] },
  { icon: Minus, label: 'Line', keys: ['L'] },
  { icon: ArrowUpRight, label: 'Arrow', keys: ['A'] },
  { icon: Pencil, label: 'Pencil', keys: ['P'] },
  { icon: Highlighter, label: 'Highlighter', keys: ['⇧', 'P'] },
  { icon: Sparkles, label: 'Vanishing highlighter', keys: ['⇧', 'H'] },
  { icon: PaintBucket, label: 'Paint fill', keys: ['B'] },
  { icon: Type, label: 'Text', keys: ['T'] },
  { icon: StickyNote, label: 'Sticky note', keys: ['S'] },
  { icon: Frame, label: 'Frame', keys: ['F'] },
  { icon: Code2, label: 'Code block', keys: ['⇧', 'C'] },
  { icon: Spline, label: 'Connector', keys: ['C'] },
  { icon: Eraser, label: 'Eraser', keys: ['E'] },
  { icon: MessageCircle, label: 'Comment', keys: ['M'] },
  { icon: RectangleHorizontal, label: 'Flowchart: Process', keys: ['1'] },
  { icon: GitBranch, label: 'Flowchart: Decision', keys: ['2'] },
  { icon: Circle, label: 'Flowchart: Start / End', keys: ['3'] },
  { icon: Shapes, label: 'Flowchart: Input / Output', keys: ['4'] },
  { icon: Columns3, label: 'Swimlane', keys: ['5'] },
];

const ACTION_SHORTCUTS: ShortcutEntry[] = [
  { icon: Undo2, label: 'Undo', keys: [modKey, 'Z'] },
  { icon: Redo2, label: 'Redo', keys: [modKey, '⇧', 'Z'] },
  { icon: Copy, label: 'Copy', keys: [modKey, 'C'] },
  { icon: ClipboardPaste, label: 'Paste', keys: [modKey, 'V'] },
  { icon: CopyPlus, label: 'Duplicate', keys: [modKey, 'D'] },
  { icon: MousePointer2, label: 'Select all', keys: [modKey, 'A'] },
  { icon: Group, label: 'Group', keys: [modKey, 'G'] },
  { icon: Ungroup, label: 'Ungroup', keys: [modKey, '⇧', 'G'] },
  { icon: Trash2, label: 'Delete selection', keys: ['Del'] },
  { icon: Lock, label: 'Lock selection', keys: [modKey, '⇧', 'L'] },
  { icon: Grid3X3, label: 'Toggle grid', keys: [modKey, "'"] },
  { icon: BringToFront, label: 'Bring forward', keys: [']'] },
  { icon: SendToBack, label: 'Send backward', keys: ['['] },
  { icon: ZoomIn, label: 'Reset zoom to 100%', keys: [modKey, '0'] },
  { icon: Move, label: 'Nudge selection (hold ⇧ for 10px)', keys: ['↑', '↓', '←', '→'] },
  { icon: MousePointer2, label: 'Deselect / back to Select', keys: ['Esc'] },
];

function ShortcutRow({ icon: Icon, label, keys }: ShortcutEntry) {
  return (
    <div className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-accent">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md border bg-muted/50">
        {Icon ? <Icon className="size-3.5" /> : <span className="size-3.5" />}
      </span>
      <span className="flex-1 truncate">{label}</span>
      <span className="flex shrink-0 items-center gap-1">
        {keys.map((k, i) => <Kbd key={i}>{k}</Kbd>)}
      </span>
    </div>
  );
}

export function KeyboardShortcutsDialog({ open, onOpenChange }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] max-w-lg overflow-hidden p-0">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>Keyboard shortcuts</DialogTitle>
        </DialogHeader>
        <div className="max-h-[calc(80vh-4.5rem)] overflow-y-auto p-3 scrollbar-thin">
          <h4 className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tools</h4>
          <div className="mb-3">
            {TOOL_SHORTCUTS.map((s) => <ShortcutRow key={s.label} {...s} />)}
          </div>
          <h4 className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Actions</h4>
          <div>
            {ACTION_SHORTCUTS.map((s) => <ShortcutRow key={s.label} {...s} />)}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
