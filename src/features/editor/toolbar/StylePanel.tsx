/**
 * Right-hand style inspector for the current selection: colors, stroke,
 * opacity, layer order, lock — plus type-specific controls (connector
 * kind/animation, code language, ER table columns, frame notes).
 */
import { ArrowDown, ArrowUp, Lock, Plus, SendToBack, BringToFront, Trash2, Unlock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { CODE_LANGUAGES } from '@/constants/canvas';
import { CONNECTOR_KINDS } from '@/constants/library';
import type { CanvasElement, ConnectorKind, TableColumn } from '@/types/element';
import { useCanvasStore } from '../store/canvasStore';

const STROKE_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#64748b', '#1e293b'];
const FILL_COLORS = ['transparent', '#eef2ff', '#e0f2fe', '#dcfce7', '#fef3c7', '#fee2e2', '#fce7f3', '#f1f5f9'];

export function StylePanel() {
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const elements = useCanvasStore((s) => s.elements);
  const { updateElements, deleteElements, setLocked, reorder } = useCanvasStore.getState();

  const selection = selectedIds.map((id) => elements[id]).filter(Boolean);
  if (selection.length === 0) return null;
  const first = selection[0];

  const patchAll = (patch: Partial<CanvasElement>): void =>
    updateElements(selectedIds.map((id) => ({ id, patch })));

  return (
    <div className="glass absolute right-4 top-16 z-20 w-60 rounded-xl">
      <ScrollArea className="max-h-[calc(100vh-10rem)]">
        <div className="space-y-4 p-4">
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
            </div>
          </div>

          {/* Colors */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Stroke</Label>
            <div className="flex flex-wrap gap-1.5">
              {STROKE_COLORS.map((color) => (
                <button key={color} aria-label={`Stroke ${color}`}
                  className={`size-6 rounded-md border-2 transition-transform hover:scale-110 ${first.style.stroke === color ? 'border-ring' : 'border-transparent'}`}
                  style={{ background: color }}
                  onClick={() => patchAll({ style: { ...first.style, stroke: color } })} />
              ))}
            </div>
            <Label className="text-xs text-muted-foreground">Fill</Label>
            <div className="flex flex-wrap gap-1.5">
              {FILL_COLORS.map((color) => (
                <button key={color} aria-label={`Fill ${color}`}
                  className={`size-6 rounded-md border-2 transition-transform hover:scale-110 ${first.style.fill === color ? 'border-ring' : 'border-border'}`}
                  style={color === 'transparent'
                    ? { background: 'repeating-conic-gradient(#cbd5e1 0 25%, white 0 50%) 0 0/8px 8px' }
                    : { background: color }}
                  onClick={() => patchAll({ style: { ...first.style, fill: color } })} />
              ))}
            </div>
          </div>

          {/* Stroke width / style / opacity */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Width</Label>
              <Input type="number" min={1} max={30} value={first.style.strokeWidth}
                className="h-8"
                onChange={(e) => patchAll({ style: { ...first.style, strokeWidth: Number(e.target.value) || 1 } })} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Style</Label>
              <Select value={first.style.strokeStyle}
                onValueChange={(v) => patchAll({ style: { ...first.style, strokeStyle: v as CanvasElement['style']['strokeStyle'] } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="solid">Solid</SelectItem>
                  <SelectItem value="dashed">Dashed</SelectItem>
                  <SelectItem value="dotted">Dotted</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Opacity — {Math.round(first.opacity * 100)}%</Label>
            <input type="range" min={0.1} max={1} step={0.05} value={first.opacity}
              className="w-full accent-[var(--primary)]"
              onChange={(e) => patchAll({ opacity: Number(e.target.value) })} />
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
          {first.type === 'code' && (
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Language</Label>
              <Select value={first.data.language ?? 'typescript'}
                onValueChange={(v) => patchAll({ data: { ...first.data, language: v } })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CODE_LANGUAGES.map((lang) => (
                    <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
      </ScrollArea>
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
          <SelectTrigger><SelectValue /></SelectTrigger>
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
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">Animate request flow</Label>
          <Switch checked={element.data.animated ?? false} onCheckedChange={(v) => patch({ animated: v })} />
        </div>
      </div>
    </>
  );
}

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
          <div key={i} className="space-y-1 rounded-md border p-2">
            <div className="flex gap-1">
              <Input value={col.name} className="h-7 text-xs" onChange={(e) => patchColumn(i, { name: e.target.value })} />
              <Input value={col.type} className="h-7 w-20 text-xs" onChange={(e) => patchColumn(i, { type: e.target.value })} />
              <Button variant="ghost" size="icon-sm" aria-label="Remove column"
                onClick={() => setColumns(columns.filter((_, j) => j !== i))}>
                <Trash2 className="size-3" />
              </Button>
            </div>
            <div className="flex gap-3 text-[11px] text-muted-foreground">
              {(['isPrimary', 'isForeign', 'isIndexed'] as const).map((flag) => (
                <label key={flag} className="flex items-center gap-1">
                  <input type="checkbox" checked={col[flag]} onChange={(e) => patchColumn(i, { [flag]: e.target.checked })} />
                  {flag === 'isPrimary' ? 'PK' : flag === 'isForeign' ? 'FK' : 'IDX'}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
