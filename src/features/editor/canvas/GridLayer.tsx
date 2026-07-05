/**
 * Dot grid rendered only across the visible viewport. A single custom
 * Shape draws every dot in one canvas pass — thousands of dots cost one
 * draw call instead of thousands of React/Konva nodes, which is what
 * keeps pan/zoom at 60fps.
 */
import { memo } from 'react';
import { Layer, Shape } from 'react-konva';
import type Konva from 'konva';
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

  const sceneFunc = (ctx: Konva.Context): void => {
    const worldLeft = -x / scale;
    const worldTop = -y / scale;
    const startX = Math.floor(worldLeft / step) * step;
    const startY = Math.floor(worldTop / step) * step;
    const cols = Math.ceil(width / (step * scale)) + 1;
    const rows = Math.ceil(height / (step * scale)) + 1;
    const r = 1 / scale; // ~1px dots regardless of zoom

    ctx.setAttr('fillStyle', color);
    for (let i = 0; i <= cols; i++) {
      for (let j = 0; j <= rows; j++) {
        ctx.fillRect(startX + i * step - r, startY + j * step - r, r * 2, r * 2);
      }
    }
  };

  return (
    <Layer listening={false}>
      <Shape sceneFunc={sceneFunc} perfectDrawEnabled={false} />
    </Layer>
  );
}

export const GridLayer = memo(GridLayerInner);
