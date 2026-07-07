/**
 * Ephemeral "vanishing highlighter" ink. Strokes drawn with the fade tool
 * live only here — never in the element store — so they cost nothing in
 * history, autosave or realtime sync. After a brief hold each stroke
 * erases itself progressively from its start toward its end.
 *
 * The component owns its own state + requestAnimationFrame loop, so only
 * this (tiny) Konva layer re-renders while ink is fading — the rest of the
 * canvas stays still. CanvasStage drives it through an imperative handle.
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Layer, Line } from 'react-konva';

export interface FadingInkHandle {
  /** Begin a new stroke with the given colour + width. */
  begin: (color: string, width: number) => void;
  /** Append a world-space point to the active stroke. */
  push: (x: number, y: number) => void;
  /** Finish the active stroke — it now starts its hold-then-fade timeline. */
  commit: () => void;
  /** Abandon the active stroke without committing (e.g. tool switch). */
  cancel: () => void;
}

interface Stroke {
  id: number;
  points: number[];
  color: string;
  width: number;
  born: number;
}

const HOLD_MS = 450; // stay fully drawn before erasing
const ERASE_MS = 400; // duration of the start→end wipe (total life ~0.85s)
const LIFETIME = HOLD_MS + ERASE_MS;
const OPACITY = 0.3; // highlighter translucency
const MIN_STEP = 2; // drop points closer than this (world px)

/**
 * Return the stroke's points with a leading `cut` fraction (0..1) removed,
 * measured by arc length so the wipe advances at a steady visual speed.
 * The cut edge is interpolated so the tail never snaps between vertices.
 */
const trimFromStart = (pts: number[], cut: number): number[] => {
  if (cut <= 0) return pts;
  if (cut >= 1 || pts.length < 4) return [];

  const segs: number[] = [];
  let total = 0;
  for (let i = 2; i < pts.length; i += 2) {
    const d = Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
    segs.push(d);
    total += d;
  }

  const target = total * cut;
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    if (acc + segs[i] >= target) {
      const t = segs[i] === 0 ? 0 : (target - acc) / segs[i];
      const x0 = pts[i * 2];
      const y0 = pts[i * 2 + 1];
      const x1 = pts[i * 2 + 2];
      const y1 = pts[i * 2 + 3];
      return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, ...pts.slice((i + 1) * 2)];
    }
    acc += segs[i];
  }
  return [];
};

export const FadingInkLayer = forwardRef<FadingInkHandle>(function FadingInkLayer(_props, ref) {
  const [draft, setDraft] = useState<{ points: number[]; color: string; width: number } | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  // Bumped every animation frame to re-render the fading tails.
  const [, setTick] = useState(0);
  const idRef = useRef(0);
  const rafRef = useRef(0);

  useImperativeHandle(ref, () => ({
    begin: (color, width) => setDraft({ points: [], color, width }),
    push: (x, y) =>
      setDraft((d) => {
        if (!d) return d;
        const n = d.points.length;
        if (n >= 2 && Math.hypot(x - d.points[n - 2], y - d.points[n - 1]) < MIN_STEP) return d;
        return { ...d, points: [...d.points, x, y] };
      }),
    commit: () =>
      setDraft((d) => {
        if (d && d.points.length >= 4) {
          setStrokes((prev) => [
            ...prev,
            { id: idRef.current++, points: d.points, color: d.color, width: d.width, born: performance.now() },
          ]);
        }
        return null;
      }),
    cancel: () => setDraft(null),
  }));

  // Drive the fade while any committed strokes are alive; the loop stops
  // itself (and is torn down) once the list drains.
  useEffect(() => {
    if (strokes.length === 0) return;
    const step = (): void => {
      const now = performance.now();
      setStrokes((prev) => {
        const alive = prev.filter((s) => now - s.born < LIFETIME);
        return alive.length === prev.length ? prev : alive;
      });
      setTick((t) => (t + 1) % 1_000_000);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [strokes.length]);

  const renderStroke = useCallback((points: number[], color: string, width: number, key: string) => {
    if (points.length < 4) return null;
    return (
      <Line
        key={key}
        points={points}
        stroke={color}
        strokeWidth={width}
        opacity={OPACITY}
        lineCap="round"
        lineJoin="round"
        tension={0.4}
        listening={false}
        perfectDrawEnabled={false}
      />
    );
  }, []);

  const now = performance.now();

  return (
    <Layer listening={false}>
      {strokes.map((s) => {
        const elapsed = now - s.born;
        const visible =
          elapsed < HOLD_MS ? s.points : trimFromStart(s.points, (elapsed - HOLD_MS) / ERASE_MS);
        return renderStroke(visible, s.color, s.width, `s${s.id}`);
      })}
      {draft && renderStroke(draft.points, draft.color, draft.width, 'draft')}
    </Layer>
  );
});
