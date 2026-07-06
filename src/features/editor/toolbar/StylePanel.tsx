/**
 * Right-hand style inspector for the current selection: colors, stroke,
 * size, opacity, layer order, lock — plus type-specific controls
 * (connector kind/animation, code language, ER table columns, notes).
 *
 * Multi-select edits patch each element's own style (merge, not replace)
 * so changing one property never stomps the rest.
 */
import { useState } from 'react';
import {
  AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, ChevronRight, Copy, Lock, Plus,
  SendToBack, BringToFront, SlidersHorizontal, Trash2, Unlock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { CODE_LANGUAGES, FONT_FAMILIES } from '@/constants/canvas';
import { CONNECTOR_KINDS } from '@/constants/library';
import type { CanvasElement, ConnectorKind, TableColumn } from '@/types/element';
import { useCanvasStore } from '../store/canvasStore';

const STROKE_COLORS = ['#ffffff', '#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#a855f7', '#64748b', '#1e293b'];
const FILL_COLORS = ['transparent', '#ffffff', '#eef2ff', '#e0f2fe', '#dcfce7', '#fef3c7', '#fee2e2', '#fce7f3', '#f3e8ff', '#0f172a'];

/** Types whose renderer uses style.fontSize (nodes auto-scale instead). */
const TEXTUAL = ['text', 'sticky', 'code'];
/** Types with no closed/fillable region — their renderer never reads style.fill. */
const UNFILLABLE = ['line', 'arrow', 'draw', 'connector', 'image'];
/** Types that support a selectable font + alignment. */
const FONTABLE = ['text', 'sticky'];
/** Types that expose width/height inputs (others derive their size). */
const SIZABLE = ['rect', 'ellipse', 'diamond', 'triangle', 'sticky', 'frame', 'code', 'image', 'node'];

const ALIGNMENTS = [
  { value: 'left', icon: AlignLeft },
  { value: 'center', icon: AlignCenter },
  { value: 'right', icon: AlignRight },
] as const;

export function StylePanel() {
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const elements = useCanvasStore((s) => s.elements);
  const { updateElements, deleteElements, setLocked, reorder, duplicateSelection } = useCanvasStore.getState();
  // Collapse survives selection changes — reopen from the edge tab.
  const [open, setOpen] = useState(true);

  const selection = selectedIds.map((id) => elements[id]).filter(Boolean);
  if (selection.length === 0) return null;
  const first = selection[0];

  if (!open) {
    return (
      <button
        aria-label="Open style panel"
        title="Open style panel"
        className="glass absolute right-4 top-16 z-20 flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground shadow-sm transition-colors hover:text-foreground"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal className="size-4" /> Style
      </button>
    );
  }

  const patchAll = (patch: Partial<CanvasElement>): void =>
    updateElements(selectedIds.map((id) => ({ id, patch })));

  /** Merge a style patch into each selected element's own style. */
  const patchStyle = (stylePatch: Partial<CanvasElement['style']>): void =>
    updateElements(
      selection.map((el) => ({ id: el.id, patch: { style: { ...el.style, ...stylePatch } } })),
    );

  return (
    <div className="glass absolute right-4 top-16 z-20 w-64 overflow-hidden rounded-xl">
      <div className="scrollbar-thin max-h-[calc(100vh-9.5rem)] space-y-4 overflow-y-auto overscroll-contain p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {selection.length > 1 ? `${selection.length} selected` : first.type}
          </span>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon-sm" aria-label={first.locked ? 'Unlock' : 'Lock'}
              onClick={() => setLocked(selectedIds, !first.locked)}>
              {first.locked ? <Unlock /> : <Lock />}
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Delete"
              className="text-destructive" onClick={() => deleteElements(selectedIds)}>
              <Trash2 />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Collapse style panel"
              onClick={() => setOpen(false)}>
              <ChevronRight />
            </Button>
          </div>
        </div>

        {/* Colors */}
        <ColorRow label="Stroke" colors={STROKE_COLORS} value={first.style.stroke}
          onChange={(stroke) => patchStyle({ stroke })} />
        {!UNFILLABLE.includes(first.type) && (
          <ColorRow label="Fill" colors={FILL_COLORS} value={first.style.fill}
            onChange={(fill) => patchStyle({ fill })} />
        )}

        {/* Stroke width + line style */}
        <SliderRow label="Stroke width" value={first.style.strokeWidth} min={1} max={30} step={1}
          format={(v) => `${v}px`}
          onChange={(strokeWidth) => patchStyle({ strokeWidth })} />
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Line style</Label>
          <Select value={first.style.strokeStyle}
            onValueChange={(v) => patchStyle({ strokeStyle: v as CanvasElement['style']['strokeStyle'] })}>
            <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="solid">Solid</SelectItem>
              <SelectItem value="dashed">Dashed</SelectItem>
              <SelectItem value="dotted">Dotted</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {TEXTUAL.includes(first.type) && (
          <SliderRow label="Font size" value={first.style.fontSize} min={10} max={72} step={1}
            format={(v) => `${v}px`}
            onChange={(fontSize) => patchStyle({ fontSize })} />
        )}
        {FONTABLE.includes(first.type) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Font</Label>
            <Select value={first.style.fontFamily ?? 'Inter'}
              onValueChange={(v) => patchStyle({ fontFamily: v })}>
              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FONT_FAMILIES.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    <span style={{ fontFamily: `${f.value}, sans-serif` }}>{f.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {FONTABLE.includes(first.type) && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Alignment</Label>
            <div className="flex gap-1">
              {ALIGNMENTS.map(({ value, icon: Icon }) => (
                <Button key={value} variant="outline" size="icon-sm" aria-label={`Align ${value}`}
                  className={cn('flex-1', (first.style.align ?? 'center') === value && 'border-primary text-primary')}
                  onClick={() => patchStyle({ align: value })}>
                  <Icon />
                </Button>
              ))}
            </div>
          </div>
        )}
        {(first.type === 'rect' || first.type === 'image') && (
          <SliderRow label="Corner radius" value={first.style.cornerRadius} min={0} max={48} step={1}
            format={(v) => `${v}px`}
            onChange={(cornerRadius) => patchStyle({ cornerRadius })} />
        )}

        <SliderRow label="Opacity" value={first.opacity} min={0.1} max={1} step={0.05}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(opacity) => patchAll({ opacity })} />

        {/* Exact size */}
        {selection.length === 1 && SIZABLE.includes(first.type) && (
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="W" value={Math.round(first.width)}
              onChange={(width) => patchAll({ width: Math.max(4, width) })} />
            <NumberField label="H" value={Math.round(first.height)}
              onChange={(height) => patchAll({ height: Math.max(4, height) })} />
          </div>
        )}

        {/* Actions */}
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Actions</Label>
          <Button variant="outline" size="sm" className="w-full justify-center gap-1.5"
            onClick={() => duplicateSelection()}>
            <Copy className="size-3.5" /> Duplicate
          </Button>
        </div>

        {/* Order */}
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Order</Label>
          <div className="flex gap-1">
            <Button variant="outline" size="icon-sm" aria-label="To front" onClick={() => reorder(selectedIds, 'front')}><BringToFront /></Button>
            <Button variant="outline" size="icon-sm" aria-label="Forward" onClick={() => reorder(selectedIds, 'forward')}><ArrowUp /></Button>
            <Button variant="outline" size="icon-sm" aria-label="Backward" onClick={() => reorder(selectedIds, 'backward')}><ArrowDown /></Button>
            <Button variant="outline" size="icon-sm" aria-label="To back" onClick={() => reorder(selectedIds, 'back')}><SendToBack /></Button>
          </div>
        </div>

        {/* Type-specific sections */}
        {first.type === 'connector' && <ConnectorSection element={first} />}
        {first.type === 'node' && <NodeSection element={first} />}
        {first.type === 'code' && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Language</Label>
            {/* Free text so any language label works; the common ones
                autocomplete from the datalist. */}
            <Input list="code-langs" value={first.data.language ?? ''} placeholder="typescript"
              className="h-8"
              onChange={(e) => patchAll({ data: { ...first.data, language: e.target.value } })} />
            <datalist id="code-langs">
              {CODE_LANGUAGES.map((lang) => <option key={lang} value={lang} />)}
            </datalist>
          </div>
        )}
        {first.type === 'frame' && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Presenter notes</Label>
            <Textarea rows={3} value={first.data.notes ?? ''} placeholder="Notes shown in presentation mode…"
              onChange={(e) => patchAll({ data: { ...first.data, notes: e.target.value } })} />
          </div>
        )}
        {first.type === 'table' && <TableSection element={first} />}
      </div>
    </div>
  );
}

/** Swatch row + custom color well (styled native picker, no browser chrome). */
function ColorRow({ label, colors, value, onChange }: {
  label: string;
  colors: string[];
  value: string;
  onChange: (color: string) => void;
}) {
  const isPreset = colors.includes(value);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <span className="font-mono text-[10px] text-muted-foreground">{value}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {colors.map((color) => (
          <button key={color} aria-label={`${label} ${color}`} title={color}
            className={`size-6 rounded-md border transition-transform hover:scale-110 ${
              value === color ? 'border-ring ring-2 ring-ring/40' : 'border-border/60'
            }`}
            style={color === 'transparent'
              ? { background: 'repeating-conic-gradient(#cbd5e1 0 25%, transparent 0 50%) 0 0/8px 8px' }
              : { background: color }}
            onClick={() => onChange(color)} />
        ))}
        <label className={`relative size-6 cursor-pointer rounded-md ${!isPreset ? 'ring-2 ring-ring/40' : ''}`}
          title="Custom color">
          <span className="pointer-events-none absolute inset-0 rounded-md"
            style={{ background: 'conic-gradient(#ef4444,#f59e0b,#22c55e,#0ea5e9,#a855f7,#ef4444)' }} />
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white drop-shadow-sm">+</span>
          <input type="color" aria-label={`Custom ${label.toLowerCase()} color`}
            className="ui-color-input absolute inset-0 size-full opacity-0"
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#6366f1'}
            onChange={(e) => onChange(e.target.value)} />
        </label>
      </div>
    </div>
  );
}

/** Labeled slider with a live value readout. */
function SliderRow({ label, value, min, max, step, format, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          {format(value)}
        </span>
      </div>
      <input type="range" className="ui-slider" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

/** Compact labeled number input (W/H). */
function NumberField({ label, value, onChange }: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-1.5 rounded-md border bg-background/50 px-2">
      <span className="text-[10px] font-semibold text-muted-foreground">{label}</span>
      <Input type="number" value={value}
        className="h-7 border-0 bg-transparent p-0 text-xs shadow-none focus-visible:ring-0"
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(n);
        }} />
    </div>
  );
}

/** Connector protocol + animation controls. */
function ConnectorSection({ element }: { element: CanvasElement }) {
  const { updateElements } = useCanvasStore.getState();
  const patch = (data: Partial<CanvasElement['data']>): void =>
    updateElements([{ id: element.id, patch: { data: { ...element.data, ...data } } }]);

  return (
    <>
      <Separator />
      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Protocol</Label>
        <Select value={element.data.kind ?? 'http'} onValueChange={(v) => patch({ kind: v as ConnectorKind })}>
          <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
          <SelectContent>
            {CONNECTOR_KINDS.map((k) => (
              <SelectItem key={k.kind} value={k.kind}>
                <span className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{ background: k.color }} />
                  {k.label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Custom label</Label>
          <Input value={element.data.label ?? ''} placeholder="(uses protocol name)" className="h-8"
            onChange={(e) => patch({ label: e.target.value })} />
        </div>
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">Animate request flow</Label>
          <Switch checked={element.data.animated ?? false} onCheckedChange={(v) => patch({ animated: v })} />
        </div>
      </div>
    </>
  );
}

/** Node heading (glyph) + label editing. */
function NodeSection({ element }: { element: CanvasElement }) {
  const { updateElements } = useCanvasStore.getState();
  const patch = (data: Partial<CanvasElement['data']>): void =>
    updateElements([{ id: element.id, patch: { data: { ...element.data, ...data } } }]);

  return (
    <>
      <Separator />
      <div className="space-y-2">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Heading</Label>
          <Input value={element.data.badge ?? ''} placeholder="e.g. S3" className="h-8"
            onChange={(e) => patch({ badge: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Label</Label>
          <Input value={element.data.label ?? ''} placeholder="e.g. Object Storage" className="h-8"
            onChange={(e) => patch({ label: e.target.value })} />
        </div>
      </div>
    </>
  );
}

const COLUMN_FLAGS = [
  { key: 'isPrimary', label: 'PK' },
  { key: 'isForeign', label: 'FK' },
  { key: 'isIndexed', label: 'IDX' },
] as const;

/** ER table column editor. */
function TableSection({ element }: { element: CanvasElement }) {
  const { updateElements } = useCanvasStore.getState();
  const columns = element.data.columns ?? [];

  const setColumns = (next: TableColumn[]): void =>
    updateElements([{ id: element.id, patch: { data: { ...element.data, columns: next } } }]);

  const patchColumn = (index: number, patch: Partial<TableColumn>): void =>
    setColumns(columns.map((c, i) => (i === index ? { ...c, ...patch } : c)));

  return (
    <>
      <Separator />
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">Columns</Label>
          <Button variant="ghost" size="icon-sm" aria-label="Add column"
            onClick={() => setColumns([...columns, { name: 'column', type: 'varchar', isPrimary: false, isForeign: false, isIndexed: false }])}>
            <Plus />
          </Button>
        </div>
        {columns.map((col, i) => (
          <div key={i} className="space-y-1.5 rounded-md border p-2">
            <div className="flex gap-1">
              <Input value={col.name} className="h-7 text-xs" onChange={(e) => patchColumn(i, { name: e.target.value })} />
              <Input value={col.type} className="h-7 w-20 text-xs" onChange={(e) => patchColumn(i, { type: e.target.value })} />
              <Button variant="ghost" size="icon-sm" aria-label="Remove column"
                onClick={() => setColumns(columns.filter((_, j) => j !== i))}>
                <Trash2 className="size-3" />
              </Button>
            </div>
            <div className="flex gap-1">
              {COLUMN_FLAGS.map(({ key, label }) => (
                <button key={key} type="button"
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                    col[key]
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border text-muted-foreground hover:border-primary/50'
                  }`}
                  onClick={() => patchColumn(i, { [key]: !col[key] })}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
