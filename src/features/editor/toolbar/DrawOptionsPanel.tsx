/**
 * Options for the active drawing tool (pencil / highlighter / paint):
 * color palette + custom picker, and stroke weight with light/medium/bold
 * presets. Replaces the selection StylePanel while one of these tools is
 * active — the two never show at once.
 */
import { ColorPicker } from '@/components/ui/color-picker';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useCanvasStore } from '../store/canvasStore';

const COLORS = [
  '#ffffff', '#1e293b', '#64748b', '#6366f1', '#0ea5e9', '#10b981',
  '#f59e0b', '#facc15', '#ef4444', '#ec4899', '#a855f7',
];

const WEIGHTS = [
  { label: 'Light', width: 2 },
  { label: 'Medium', width: 4 },
  { label: 'Bold', width: 8 },
];

export function DrawOptionsPanel() {
  const tool = useCanvasStore((s) => s.tool);
  const preset = useCanvasStore((s) => s.drawPreset);
  const autoBeautify = useCanvasStore((s) => s.autoBeautify);
  const { setDrawPreset, toggleBeautify } = useCanvasStore.getState();

  const isPaint = tool === 'brush';
  const title = isPaint ? 'Paint fill' : tool === 'fade' ? 'Vanishing highlighter' : tool;

  return (
    <div className="glass absolute right-4 top-16 z-20 w-56 space-y-4 rounded-xl p-4">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </span>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">{isPaint ? 'Fill color' : 'Color'}</Label>
          <span className="font-mono text-[10px] text-muted-foreground">{preset.stroke}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {COLORS.map((color) => (
            <button key={color} aria-label={`Color ${color}`} title={color}
              className={`size-6 rounded-md border transition-transform hover:scale-110 ${
                preset.stroke === color ? 'border-ring ring-2 ring-ring/40' : 'border-border/60'
              }`}
              style={{ background: color }}
              onClick={() => setDrawPreset({ stroke: color })} />
          ))}
          <ColorPicker value={preset.stroke} onChange={(stroke) => setDrawPreset({ stroke })}>
            <button type="button" aria-label="Custom color" title="Custom color"
              className={`relative size-6 cursor-pointer rounded-md ${
                !COLORS.includes(preset.stroke) ? 'ring-2 ring-ring/40' : ''
              }`}>
              <span className="pointer-events-none absolute inset-0 rounded-md"
                style={{ background: 'conic-gradient(#ef4444,#f59e0b,#22c55e,#0ea5e9,#a855f7,#ef4444)' }} />
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white drop-shadow-sm">+</span>
            </button>
          </ColorPicker>
        </div>
      </div>

      {!isPaint && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Weight</Label>
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              {preset.strokeWidth}px
            </span>
          </div>
          <div className="flex gap-1">
            {WEIGHTS.map((w) => (
              <button key={w.label} type="button"
                className={`flex-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                  preset.strokeWidth === w.width
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border text-muted-foreground hover:border-primary/50'
                }`}
                onClick={() => setDrawPreset({ strokeWidth: w.width })}>
                {w.label}
              </button>
            ))}
          </div>
          <input type="range" className="ui-slider" min={1} max={20} step={1}
            value={preset.strokeWidth}
            onChange={(e) => setDrawPreset({ strokeWidth: Number(e.target.value) })} />
        </div>
      )}

      {tool === 'pencil' && (
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="text-xs text-muted-foreground">Auto-perfect</Label>
            <p className="text-[10px] leading-snug text-muted-foreground/70">
              Snap strokes to shapes, smooth writing
            </p>
          </div>
          <Switch checked={autoBeautify} onCheckedChange={toggleBeautify}
            aria-label="Toggle auto-perfect strokes" />
        </div>
      )}

      <p className="text-[11px] leading-snug text-muted-foreground">
        {isPaint
          ? 'Click any shape to fill it. Lines and strokes get recolored.'
          : tool === 'fade'
            ? 'Temporary ink — each stroke fades away from start to end after you lift the pen.'
            : 'Draw freely — the tool stays active between strokes.'}
      </p>
    </div>
  );
}
