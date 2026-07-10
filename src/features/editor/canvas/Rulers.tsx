/**
 * Ruler bars — top + left edge guides that track the viewport transform and
 * show world coordinates plus the live cursor position. Purely visual: the
 * whole overlay is `pointer-events-none`, so it never intercepts canvas input.
 *
 * Tick spacing is chosen adaptively (a "nice" 1/2/5 step) so labels stay
 * legible from full zoom-out to close-up.
 */
import { useEffect, useState } from 'react';
import { useCanvasStore } from '../store/canvasStore';

const RULER = 22; // px thickness of each bar

/** Round a raw world-units-per-tick up to the nearest 1/2/5 × 10ⁿ. */
const niceStep = (scale: number): number => {
  const raw = 80 / scale; // aim for ~80 px between major ticks
  const pow = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / pow;
  const nice = norm >= 5 ? 5 : norm >= 2 ? 2 : 1;
  return nice * pow;
};

interface Tick {
  screen: number;
  label: number;
}

/** Visible major ticks along one axis, in screen coordinates. */
const ticksFor = (origin: number, scale: number, extent: number, step: number): Tick[] => {
  const firstWorld = Math.ceil((-origin / scale) / step) * step;
  const out: Tick[] = [];
  for (let w = firstWorld; w * scale + origin <= extent; w += step) {
    const screen = w * scale + origin;
    if (screen >= RULER) out.push({ screen, label: Math.round(w) });
    if (out.length > 400) break; // hard safety bound
  }
  return out;
};

export function Rulers() {
  const rulersVisible = useCanvasStore((s) => s.rulersVisible);
  const viewport = useCanvasStore((s) => s.viewport);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  useEffect(() => {
    const onResize = (): void => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Track the pointer, throttled to one update per frame.
  useEffect(() => {
    if (!rulersVisible) return;
    let raf = 0;
    let last = { x: 0, y: 0 };
    const onMove = (e: PointerEvent): void => {
      last = { x: e.clientX, y: e.clientY };
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          setCursor(last);
        });
      }
    };
    window.addEventListener('pointermove', onMove);
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [rulersVisible]);

  if (!rulersVisible) return null;

  const step = niceStep(viewport.scale);
  const xTicks = ticksFor(viewport.x, viewport.scale, size.w, step);
  const yTicks = ticksFor(viewport.y, viewport.scale, size.h, step);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none text-[9px] tabular-nums text-muted-foreground">
      {/* Corner square */}
      <div
        className="absolute left-0 top-0 border-b border-r border-border bg-card/90 backdrop-blur-sm"
        style={{ width: RULER, height: RULER }}
      />

      {/* Top ruler */}
      <div
        className="absolute left-0 top-0 border-b border-border bg-card/90 backdrop-blur-sm"
        style={{ height: RULER, right: 0 }}
      >
        {xTicks.map((t) => (
          <div key={t.screen} className="absolute top-0 h-full" style={{ left: t.screen }}>
            <div className="absolute bottom-0 h-1.5 w-px bg-border" />
            <span className="absolute left-1 top-0.5">{t.label}</span>
          </div>
        ))}
        {cursor && cursor.x >= RULER && (
          <div className="absolute top-0 h-full w-px bg-primary/70" style={{ left: cursor.x }} />
        )}
      </div>

      {/* Left ruler */}
      <div
        className="absolute left-0 top-0 border-r border-border bg-card/90 backdrop-blur-sm"
        style={{ width: RULER, bottom: 0 }}
      >
        {yTicks.map((t) => (
          <div key={t.screen} className="absolute left-0 w-full" style={{ top: t.screen }}>
            <div className="absolute right-0 h-px w-1.5 bg-border" />
            <span className="absolute left-0.5 top-0.5 leading-none">{t.label}</span>
          </div>
        ))}
        {cursor && cursor.y >= RULER && (
          <div className="absolute left-0 h-px w-full bg-primary/70" style={{ top: cursor.y }} />
        )}
      </div>
    </div>
  );
}
