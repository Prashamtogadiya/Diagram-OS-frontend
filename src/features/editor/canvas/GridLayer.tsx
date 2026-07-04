/**
 * Dot grid rendered only across the visible viewport — cheap at any
 * zoom because the dot count is bounded by screen size.
 */
import { memo } from 'react';
import { Circle, Layer } from 'react-konva';
import { GRID_SIZE } from '@/constants/canvas';
import type { Viewport } from '@/types/element';

interface Props {
  viewport: Viewport;
  width: number;
  height: number;
  color: string;
}

function GridLayerInner({ viewport, width, height, color }: Props) {
  const { x, y, scale } = viewport;

  // Grow grid spacing when zoomed out so density stays constant.
  let step = GRID_SIZE;
  while (step * scale < 14) step *= 2;

  const worldLeft = -x / scale;
  const worldTop = -y / scale;
  const startX = Math.floor(worldLeft / step) * step;
  const startY = Math.floor(worldTop / step) * step;
  const cols = Math.ceil(width / (step * scale)) + 1;
  const rows = Math.ceil(height / (step * scale)) + 1;

  const dots: { x: number; y: number }[] = [];
  for (let i = 0; i <= cols; i++) {
    for (let j = 0; j <= rows; j++) {
      dots.push({ x: startX + i * step, y: startY + j * step });
    }
  }

  return (
    <Layer listening={false}>
      {dots.map((dot) => (
        <Circle key={`${dot.x}:${dot.y}`} x={dot.x} y={dot.y} radius={1 / scale} fill={color}
          perfectDrawEnabled={false} />
      ))}
    </Layer>
  );
}

export const GridLayer = memo(GridLayerInner);
