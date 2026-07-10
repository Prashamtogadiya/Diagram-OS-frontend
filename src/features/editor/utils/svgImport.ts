/**
 * SVG → diagram import.
 *
 * Parses pasted SVG markup into editable canvas elements (rect / ellipse /
 * line / polyline / path / text). Parsing goes through `DOMParser` in
 * `image/svg+xml` mode, which builds a *detached, inert* document — scripts
 * never run and nothing touches the live page. We only ever read geometry
 * and presentation attributes, so pasted SVG cannot execute anything.
 * Input is bounded (element cap) to stay safe against pathological paste.
 */
import { nanoid } from '@/lib/utils';
import { DEFAULT_STYLE } from '@/constants/canvas';
import { nextZ } from './elementFactory';
import type { CanvasElement, ElementType } from '@/types/element';

const MAX_ELEMENTS = 2000;

export interface SvgImportResult {
  elements: CanvasElement[];
  count: number;
}

const num = (v: string | null, fallback = 0): number => {
  const n = parseFloat(v ?? '');
  return Number.isFinite(n) ? n : fallback;
};

/** `none` / empty → transparent; otherwise the raw color string. */
const color = (v: string | null | undefined, fallback: string): string => {
  if (v == null || v === '') return fallback;
  const t = v.trim().toLowerCase();
  return t === 'none' ? 'transparent' : v.trim();
};

/** Read a presentation value from either the attribute or the `style=""`. */
const styleProp = (el: Element, prop: string): string | undefined => {
  const attr = el.getAttribute(prop);
  if (attr != null) return attr;
  const style = el.getAttribute('style');
  if (!style) return undefined;
  const m = style.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i'));
  return m ? m[1].trim() : undefined;
};

const styleFor = (el: Element): CanvasElement['style'] => ({
  ...DEFAULT_STYLE,
  stroke: color(styleProp(el, 'stroke'), '#333333'),
  fill: color(styleProp(el, 'fill'), 'transparent'),
  strokeWidth: num(styleProp(el, 'stroke-width') ?? null, 1) || 1,
  cornerRadius: 0,
});

const make = (
  type: ElementType,
  x: number,
  y: number,
  width: number,
  height: number,
  style: CanvasElement['style'],
  data: CanvasElement['data'],
): CanvasElement => ({
  id: nanoid(),
  type,
  x,
  y,
  width,
  height,
  rotation: 0,
  zIndex: nextZ(),
  opacity: 1,
  locked: false,
  style,
  data,
});

/** Pull the numbers out of a `points="x,y x,y"` list, element-relative. */
const relativePoints = (raw: string, ox: number, oy: number): { pts: number[]; minX: number; minY: number; maxX: number; maxY: number } => {
  const nums = (raw.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number).filter(Number.isFinite);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    minX = Math.min(minX, nums[i]);
    maxX = Math.max(maxX, nums[i]);
    minY = Math.min(minY, nums[i + 1]);
    maxY = Math.max(maxY, nums[i + 1]);
  }
  const pts: number[] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    pts.push(nums[i] - ox, nums[i + 1] - oy);
  }
  return { pts, minX, minY, maxX, maxY };
};

/**
 * Flatten a path `d` into a polyline. Only anchor points are kept: line
 * commands are followed exactly, and curve/arc commands (C/S/Q/T/A) collapse
 * to their endpoint. Enough to preserve the shape's outline for editing.
 */
const flattenPath = (d: string): { x: number; y: number }[] => {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const pts: { x: number; y: number }[] = [];
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  let i = 0;
  const next = (): number => Number(tokens[i++]);
  // args consumed per command letter (upper-case count; endpoint offset).
  const spec: Record<string, { args: number; end: number }> = {
    m: { args: 2, end: 0 }, l: { args: 2, end: 0 }, t: { args: 2, end: 0 },
    h: { args: 1, end: 0 }, v: { args: 1, end: 0 },
    s: { args: 4, end: 2 }, q: { args: 4, end: 2 },
    c: { args: 6, end: 4 }, a: { args: 7, end: 5 },
  };
  let cmd = '';
  while (i < tokens.length) {
    const t = tokens[i];
    if (/[a-zA-Z]/.test(t)) {
      cmd = t;
      i += 1;
      if (cmd === 'Z' || cmd === 'z') {
        cx = startX;
        cy = startY;
        pts.push({ x: cx, y: cy });
        continue;
      }
    }
    const lower = cmd.toLowerCase();
    const rel = cmd === lower;
    const s = spec[lower];
    if (!s) break; // unknown command — stop rather than loop forever
    if (lower === 'h') {
      const v = next();
      cx = rel ? cx + v : v;
    } else if (lower === 'v') {
      const v = next();
      cy = rel ? cy + v : v;
    } else {
      const args: number[] = [];
      for (let k = 0; k < s.args; k += 1) args.push(next());
      const ex = args[s.end];
      const ey = args[s.end + 1];
      cx = rel ? cx + ex : ex;
      cy = rel ? cy + ey : ey;
    }
    if (lower === 'm') {
      startX = cx;
      startY = cy;
      cmd = rel ? 'l' : 'L'; // subsequent implicit pairs are line-tos
    }
    pts.push({ x: cx, y: cy });
  }
  return pts;
};

/**
 * Parse SVG markup into canvas elements laid out at `(originX, originY)`.
 * @throws if the input is not valid SVG or has no drawable shapes.
 */
export function importSvg(svg: string, originX: number, originY: number): SvgImportResult {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  if (doc.querySelector('parsererror') || !doc.querySelector('svg')) {
    throw new Error('Not valid SVG markup');
  }

  const nodes = Array.from(doc.querySelectorAll('rect,circle,ellipse,line,polyline,polygon,path,text'));
  const elements: CanvasElement[] = [];

  // First pass: collect the shapes' own bounding box so the whole drawing
  // can be re-anchored to the requested origin.
  const boxes: { minX: number; minY: number }[] = [];

  for (const el of nodes) {
    if (elements.length >= MAX_ELEMENTS) break;
    const style = styleFor(el);
    const tag = el.tagName.toLowerCase();

    if (tag === 'rect') {
      const x = num(el.getAttribute('x'));
      const y = num(el.getAttribute('y'));
      const w = num(el.getAttribute('width'));
      const h = num(el.getAttribute('height'));
      if (w <= 0 || h <= 0) continue;
      style.cornerRadius = num(el.getAttribute('rx'));
      elements.push(make('rect', x, y, w, h, style, {}));
      boxes.push({ minX: x, minY: y });
    } else if (tag === 'circle') {
      const cx = num(el.getAttribute('cx'));
      const cy = num(el.getAttribute('cy'));
      const r = num(el.getAttribute('r'));
      if (r <= 0) continue;
      elements.push(make('ellipse', cx - r, cy - r, r * 2, r * 2, style, {}));
      boxes.push({ minX: cx - r, minY: cy - r });
    } else if (tag === 'ellipse') {
      const cx = num(el.getAttribute('cx'));
      const cy = num(el.getAttribute('cy'));
      const rx = num(el.getAttribute('rx'));
      const ry = num(el.getAttribute('ry'));
      if (rx <= 0 || ry <= 0) continue;
      elements.push(make('ellipse', cx - rx, cy - ry, rx * 2, ry * 2, style, {}));
      boxes.push({ minX: cx - rx, minY: cy - ry });
    } else if (tag === 'line') {
      const x1 = num(el.getAttribute('x1'));
      const y1 = num(el.getAttribute('y1'));
      const x2 = num(el.getAttribute('x2'));
      const y2 = num(el.getAttribute('y2'));
      const minX = Math.min(x1, x2);
      const minY = Math.min(y1, y2);
      elements.push(
        make('line', minX, minY, Math.abs(x2 - x1), Math.abs(y2 - y1), style, {
          points: [x1 - minX, y1 - minY, x2 - minX, y2 - minY],
        }),
      );
      boxes.push({ minX, minY });
    } else if (tag === 'polyline' || tag === 'polygon') {
      const raw = el.getAttribute('points') ?? '';
      const { pts, minX, minY, maxX, maxY } = relativePoints(raw, 0, 0);
      if (pts.length < 4) continue;
      const local = pts.map((v, idx) => v - (idx % 2 === 0 ? minX : minY));
      if (tag === 'polygon' && (local[0] !== local[local.length - 2] || local[1] !== local[local.length - 1])) {
        local.push(local[0], local[1]); // close the ring
      }
      elements.push(make('draw', minX, minY, maxX - minX, maxY - minY, style, { points: local }));
      boxes.push({ minX, minY });
    } else if (tag === 'path') {
      const pts = flattenPath(el.getAttribute('d') ?? '');
      if (pts.length < 2) continue;
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const flat = pts.flatMap((p) => [p.x - minX, p.y - minY]);
      elements.push(make('draw', minX, minY, Math.max(...xs) - minX, Math.max(...ys) - minY, style, { points: flat }));
      boxes.push({ minX, minY });
    } else if (tag === 'text') {
      const x = num(el.getAttribute('x'));
      const y = num(el.getAttribute('y'));
      const text = (el.textContent ?? '').trim();
      if (!text) continue;
      const fontSize = num(styleProp(el, 'font-size') ?? null, 16) || 16;
      const textStyle = { ...style, stroke: 'transparent', fill: color(styleProp(el, 'fill'), '#333333'), fontSize };
      // SVG text `y` is the baseline; shift up so the box top aligns.
      elements.push(make('text', x, y - fontSize, Math.max(40, text.length * fontSize * 0.6), fontSize * 1.4, textStyle, { text }));
      boxes.push({ minX: x, minY: y - fontSize });
    }
  }

  if (elements.length === 0) throw new Error('No importable shapes found in the SVG');

  // Re-anchor: translate the whole set so its top-left lands at the origin.
  const minX = Math.min(...boxes.map((b) => b.minX));
  const minY = Math.min(...boxes.map((b) => b.minY));
  const dx = originX - minX;
  const dy = originY - minY;
  for (const el of elements) {
    el.x += dx;
    el.y += dy;
  }

  return { elements, count: elements.length };
}
