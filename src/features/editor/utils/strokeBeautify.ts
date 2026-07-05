/**
 * Stroke beautification — post-processes a finished freehand stroke.
 *
 * Two outcomes:
 * - The stroke is recognized as a primitive (line / rect / ellipse /
 *   diamond / triangle) and the caller converts the element to that type.
 * - It stays handwriting: jitter is smoothed and redundant points dropped
 *   so the tension curve renders a clean, "proper" line.
 *
 * Recognition is classic sketch-recognition geometry (resample →
 * Ramer-Douglas-Peucker corner detection → template scoring). Everything
 * is pure and O(n) in the stroke's point count, and runs exactly once on
 * pointer-up — nothing happens per frame.
 */

interface Pt {
  x: number;
  y: number;
}

export type BeautifyResult =
  /** Convert to a bbox-driven shape; coords are element-relative. */
  | { kind: 'shape'; type: 'rect' | 'ellipse' | 'diamond' | 'triangle'; x: number; y: number; width: number; height: number }
  /** Convert to a straight line segment; coords are element-relative. */
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number }
  /** Keep as handwriting with cleaned-up points. */
  | { kind: 'stroke'; points: number[] };

const RESAMPLE_N = 64;
/**
 * Strokes with a smaller bbox diagonal are handwriting, never shapes.
 * Sized above typical letter height so writing "o" or "l" doesn't snap
 * to an ellipse/line (deliberate shapes are almost always drawn larger).
 */
const MIN_SHAPE_DIAG = 48;
/** Minimum chord for a stroke to become a straight line element. */
const MIN_LINE_CHORD = 64;
/** Vertices flatter than this (degrees) are wobble, not corners. */
const CORNER_MAX_ANGLE = 152;
/** Mean normalized radial deviation an ellipse fit may have. */
const ELLIPSE_TOLERANCE = 0.15;
/** Lines within this many degrees of an axis snap onto it. */
const AXIS_SNAP_DEG = 7;

const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

const toPts = (flat: number[]): Pt[] => {
  const pts: Pt[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) pts.push({ x: flat[i], y: flat[i + 1] });
  return pts;
};

const toFlat = (pts: Pt[]): number[] => pts.flatMap((p) => [p.x, p.y]);

const pathLength = (pts: Pt[]): number => {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += dist(pts[i - 1], pts[i]);
  return total;
};

/** Distance from `p` to the segment a→b. */
const perpDist = (p: Pt, a: Pt, b: Pt): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/** Redistribute the stroke into `n` evenly spaced points. */
const resample = (pts: Pt[], n: number): Pt[] => {
  const total = pathLength(pts);
  if (total === 0) return pts.slice(0, 1);
  const step = total / (n - 1);
  const out: Pt[] = [pts[0]];
  let acc = 0;
  let prev = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const cur = pts[i];
    let d = dist(prev, cur);
    while (acc + d >= step && d > 0) {
      const t = (step - acc) / d;
      const q = { x: prev.x + t * (cur.x - prev.x), y: prev.y + t * (cur.y - prev.y) };
      out.push(q);
      prev = q;
      d = dist(prev, cur);
      acc = 0;
    }
    acc += d;
    prev = cur;
  }
  while (out.length < n) out.push(pts[pts.length - 1]);
  return out;
};

/** Ramer-Douglas-Peucker polyline simplification (iterative). */
const rdp = (pts: Pt[], epsilon: number): Pt[] => {
  if (pts.length < 3) return pts.slice();
  const keep = new Array<boolean>(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [lo, hi] = stack.pop() as [number, number];
    let maxDist = 0;
    let idx = -1;
    for (let i = lo + 1; i < hi; i++) {
      const d = perpDist(pts[i], pts[lo], pts[hi]);
      if (d > maxDist) {
        maxDist = d;
        idx = i;
      }
    }
    if (idx !== -1 && maxDist > epsilon) {
      keep[idx] = true;
      stack.push([lo, idx], [idx, hi]);
    }
  }
  return pts.filter((_, i) => keep[i]);
};

interface Corner {
  p: Pt;
  /** Interior angle in degrees — small means sharp. */
  angle: number;
}

/** Corners of a closed stroke: RDP vertices, deduped, wobble filtered. */
const findCorners = (rs: Pt[], diag: number): Corner[] => {
  let poly = rdp(rs, diag * 0.05);
  // The stroke's endpoints nearly coincide on a closed shape — drop the
  // duplicate so the polygon wraps cleanly.
  if (poly.length > 3 && dist(poly[0], poly[poly.length - 1]) < diag * 0.15) {
    poly = poly.slice(0, -1);
  }
  // Merge vertices that RDP split across a single sloppy corner.
  const merged: Pt[] = [];
  for (const p of poly) {
    const last = merged[merged.length - 1];
    if (!last || dist(last, p) > diag * 0.12) merged.push({ ...p });
    else {
      last.x = (last.x + p.x) / 2;
      last.y = (last.y + p.y) / 2;
    }
  }
  if (merged.length > 3 && dist(merged[0], merged[merged.length - 1]) <= diag * 0.12) {
    merged.pop();
  }
  if (merged.length < 3) return [];

  return merged
    .map((p, i) => {
      const prev = merged[(i - 1 + merged.length) % merged.length];
      const next = merged[(i + 1) % merged.length];
      const ux = prev.x - p.x;
      const uy = prev.y - p.y;
      const vx = next.x - p.x;
      const vy = next.y - p.y;
      const mag = Math.hypot(ux, uy) * Math.hypot(vx, vy);
      const cos = mag === 0 ? -1 : Math.max(-1, Math.min(1, (ux * vx + uy * vy) / mag));
      return { p, angle: (Math.acos(cos) * 180) / Math.PI };
    })
    .filter((c) => c.angle < CORNER_MAX_ANGLE);
};

/** Mean distance from corners to their nearest unused template target. */
const templateScore = (corners: Corner[], targets: Pt[]): number => {
  const used = new Set<number>();
  let total = 0;
  for (const c of corners) {
    let best = Infinity;
    let bestIdx = -1;
    for (let i = 0; i < targets.length; i++) {
      if (used.has(i)) continue;
      const d = dist(c.p, targets[i]);
      if (d < best) {
        best = d;
        bestIdx = i;
      }
    }
    used.add(bestIdx);
    total += best;
  }
  return total / corners.length;
};

/** Mean radial deviation of the stroke from the bbox-inscribed ellipse. */
const ellipseError = (rs: Pt[], x: number, y: number, w: number, h: number): number => {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = Math.max(1, w / 2);
  const ry = Math.max(1, h / 2);
  let total = 0;
  for (const p of rs) {
    total += Math.abs(Math.hypot((p.x - cx) / rx, (p.y - cy) / ry) - 1);
  }
  return total / rs.length;
};

/** Light Gaussian smoothing + collinear point pruning for handwriting. */
const smoothPoints = (pts: Pt[], diag: number): number[] => {
  if (pts.length < 5) return toFlat(pts);
  let cur = pts;
  for (let pass = 0; pass < 2; pass++) {
    cur = cur.map((p, i) => {
      if (i === 0 || i === cur.length - 1) return p;
      const a = cur[i - 1];
      const b = cur[i + 1];
      return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
    });
  }
  // Drop points the tension curve doesn't need — lighter elements, and
  // fewer micro-kinks for the curve to reproduce.
  return toFlat(rdp(cur, Math.max(0.25, diag * 0.004)));
};

/**
 * Analyze a finished stroke (flat element-relative [x0,y0,x1,y1,…]).
 * Never throws; the worst case is a smoothed copy of the input.
 */
export const beautifyStroke = (flat: number[]): BeautifyResult => {
  const pts = toPts(flat);
  if (pts.length < 3) return { kind: 'stroke', points: flat };

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const width = maxX - minX;
  const height = maxY - minY;
  const diag = Math.hypot(width, height);
  const len = pathLength(pts);

  if (diag >= MIN_SHAPE_DIAG && len > 0) {
    const rs = resample(pts, RESAMPLE_N);
    const first = rs[0];
    const last = rs[rs.length - 1];
    const gap = dist(first, last);
    const chord = gap;

    // Straight line: the path barely deviates from its chord and doesn't
    // double back on itself.
    if (chord >= MIN_LINE_CHORD && chord > 0.85 * len) {
      let maxDev = 0;
      for (const p of rs) maxDev = Math.max(maxDev, perpDist(p, first, last));
      if (maxDev <= Math.max(4, chord * 0.045)) {
        let { x: x2, y: y2 } = last;
        const angle = (Math.atan2(Math.abs(y2 - first.y), Math.abs(x2 - first.x)) * 180) / Math.PI;
        if (angle < AXIS_SNAP_DEG) y2 = first.y;
        else if (angle > 90 - AXIS_SNAP_DEG) x2 = first.x;
        return { kind: 'line', x1: first.x, y1: first.y, x2, y2 };
      }
    }

    // Closed shape: the pen returned near its starting point.
    if (gap < len * 0.22 && gap < diag * 0.35) {
      const corners = findCorners(rs, diag);
      const shape = { x: minX, y: minY, width, height };

      if (corners.length === 3) {
        return { kind: 'shape', type: 'triangle', ...shape };
      }

      if (corners.length === 4) {
        const rectTargets: Pt[] = [
          { x: minX, y: minY }, { x: maxX, y: minY },
          { x: maxX, y: maxY }, { x: minX, y: maxY },
        ];
        const diamondTargets: Pt[] = [
          { x: minX + width / 2, y: minY }, { x: maxX, y: minY + height / 2 },
          { x: minX + width / 2, y: maxY }, { x: minX, y: minY + height / 2 },
        ];
        const rectScore = templateScore(corners, rectTargets);
        const diamondScore = templateScore(corners, diamondTargets);
        if (Math.min(rectScore, diamondScore) < diag * 0.18) {
          return { kind: 'shape', type: rectScore <= diamondScore ? 'rect' : 'diamond', ...shape };
        }
      }

      // Ellipse: tiered fit. A near-perfect radial fit wins outright (flat
      // ellipses legitimately produce sharp-looking vertices at their
      // ends); a looser fit additionally requires no sharp corner, which
      // keeps sloppy rectangles out — a square's mean radial error is
      // deceptively low.
      const err = ellipseError(rs, minX, minY, width, height);
      const hasSharpCorner = corners.some((c) => c.angle < 100);
      if (err < 0.08 || (!hasSharpCorner && err < ELLIPSE_TOLERANCE)) {
        return { kind: 'shape', type: 'ellipse', ...shape };
      }
    }
  }

  return { kind: 'stroke', points: smoothPoints(pts, diag) };
};
