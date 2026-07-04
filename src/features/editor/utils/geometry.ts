/**
 * Geometry helpers for the canvas engine: viewport transforms, bounds,
 * hit-testing and grid snapping.
 */
import { GRID_SIZE } from '@/constants/canvas';
import type { CanvasElement, Viewport } from '@/types/element';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Screen (pointer) coordinates -> world coordinates. */
export const toWorld = (viewport: Viewport, screenX: number, screenY: number) => ({
  x: (screenX - viewport.x) / viewport.scale,
  y: (screenY - viewport.y) / viewport.scale,
});

export const snap = (value: number, enabled: boolean): number =>
  enabled ? Math.round(value / GRID_SIZE) * GRID_SIZE : value;

/** Axis-aligned bounds of an element (ignores rotation — good enough for culling/selection). */
export const elementBounds = (el: CanvasElement): Rect => {
  if ((el.type === 'line' || el.type === 'arrow' || el.type === 'draw') && el.data.points) {
    const xs = el.data.points.filter((_, i) => i % 2 === 0);
    const ys = el.data.points.filter((_, i) => i % 2 === 1);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    return {
      x: el.x + minX,
      y: el.y + minY,
      width: Math.max(...xs) - minX,
      height: Math.max(...ys) - minY,
    };
  }
  return { x: el.x, y: el.y, width: Math.abs(el.width), height: Math.abs(el.height) };
};

export const rectsIntersect = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

export const rectContains = (outer: Rect, inner: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

/** Bounding box around a set of elements; null when empty. */
export const contentBounds = (elements: CanvasElement[]): Rect | null => {
  if (elements.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const b = elementBounds(el);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
};

/** Anchor point on an element's border facing a target point. */
export const anchorToward = (el: CanvasElement, target: { x: number; y: number }) => {
  const b = elementBounds(el);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const dx = target.x - cx;
  const dy = target.y - cy;
  if (Math.abs(dx) * b.height > Math.abs(dy) * b.width) {
    return { x: dx > 0 ? b.x + b.width : b.x, y: cy };
  }
  return { x: cx, y: dy > 0 ? b.y + b.height : b.y };
};
