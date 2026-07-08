/**
 * Keyboard shortcuts reference — lists every tool hotkey and action
 * shortcut wired up in useCanvasShortcuts.ts / Toolbar.tsx so users don't
 * have to guess. Opened from the zoom dock's help menu.
 */
import {
  ArrowUpRight, Circle, ClipboardPaste, Copy, CopyPlus, Diamond, Eraser, Frame, Grid3X3,
  Group, Hand, Lock, MessageCircle, Minus, MousePointer2, PaintBucket, Pencil, Redo2,
  Spline, Square, StickyNote, Trash2, Type, Undo2, Ungroup,
  type LucideIcon,
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/kbd';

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
  { icon: Minus, label: 'Line', keys: ['L'] },
  { icon: ArrowUpRight, label: 'Arrow', keys: ['A'] },
  { icon: Pencil, label: 'Pencil', keys: ['P'] },
  { icon: PaintBucket, label: 'Paint fill', keys: ['B'] },
  { icon: Type, label: 'Text', keys: ['T'] },
  { icon: StickyNote, label: 'Sticky note', keys: ['S'] },
  { icon: Frame, label: 'Frame', keys: ['F'] },
  { icon: Spline, label: 'Connector', keys: ['C'] },
  { icon: Eraser, label: 'Eraser', keys: ['E'] },
  { icon: MessageCircle, label: 'Comment', keys: ['M'] },
];

const ACTION_SHORTCUTS: ShortcutEntry[] = [
  { icon: Undo2, label: 'Undo', keys: ['⌘', 'Z'] },
  { icon: Redo2, label: 'Redo', keys: ['⌘', '⇧', 'Z'] },
  { icon: Copy, label: 'Copy', keys: ['⌘', 'C'] },
  { icon: ClipboardPaste, label: 'Paste', keys: ['⌘', 'V'] },
  { icon: CopyPlus, label: 'Duplicate', keys: ['⌘', 'D'] },
  { icon: MousePointer2, label: 'Select all', keys: ['⌘', 'A'] },
  { icon: Group, label: 'Group', keys: ['⌘', 'G'] },
  { icon: Ungroup, label: 'Ungroup', keys: ['⌘', '⇧', 'G'] },
  { icon: Trash2, label: 'Delete selection', keys: ['Del'] },
  { icon: Lock, label: 'Lock selection', keys: ['⌘', '⇧', 'L'] },
  { icon: Grid3X3, label: 'Toggle grid', keys: ['⌘', "'"] },
  { icon: null, label: 'Bring forward', keys: [']'] },
  { icon: null, label: 'Send backward', keys: ['['] },
  { icon: null, label: 'Reset zoom to 100%', keys: ['⌘', '0'] },
  { icon: null, label: 'Nudge selection (hold ⇧ for 10px)', keys: ['↑', '↓', '←', '→'] },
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
