/**
 * Minimap — SVG overview of the whole scene with the current viewport
 * outlined. Click/drag to jump the camera.
 */
import { useMemo, type MouseEvent } from 'react';
import { useCanvasStore } from '../store/canvasStore';
import { contentBounds, elementBounds } from '../utils/geometry';

const MAP_W = 180;
const MAP_H = 120;

export function Minimap() {
  const elements = useCanvasStore((s) => s.elements);
  const viewport = useCanvasStore((s) => s.viewport);
  const { setViewport } = useCanvasStore.getState();

  const scene = useMemo(() => {
    const all = Object.values(elements).filter((el) => el.type !== 'connector');
    const bounds = contentBounds(all);
    if (!bounds || bounds.width === 0) return null;
    const pad = 60;
    const world = {
      x: bounds.x - pad,
      y: bounds.y - pad,
      width: bounds.width + pad * 2,
      height: bounds.height + pad * 2,
    };
    const k = Math.min(MAP_W / world.width, MAP_H / world.height);

    // Element rects only depend on the scene — prebuilt here so panning
    // (which re-renders for the camera rect) doesn't rebuild them all.
    const rects = all.map((el) => {
      const b = elementBounds(el);
      return (
        <rect key={el.id} x={(b.x - world.x) * k} y={(b.y - world.y) * k}
          width={Math.max(2, b.width * k)} height={Math.max(2, b.height * k)}
          rx={1} fill={el.style.stroke === 'transparent' ? '#94a3b8' : el.style.stroke}
          opacity={0.6} />
      );
    });
    return { world, k, rects };
  }, [elements]);

  if (!scene) return null;
  const { world, k, rects } = scene;

  const project = (wx: number, wy: number) => ({
    x: (wx - world.x) * k,
    y: (wy - world.y) * k,
  });

  // Current camera rectangle in world coords.
  const viewW = window.innerWidth / viewport.scale;
  const viewH = window.innerHeight / viewport.scale;
  const viewPos = project(-viewport.x / viewport.scale, -viewport.y / viewport.scale);

  const jumpTo = (e: MouseEvent<SVGSVGElement>): void => {
    const rect = e.currentTarget.getBoundingClientRect();
    const wx = (e.clientX - rect.left) / k + world.x;
    const wy = (e.clientY - rect.top) / k + world.y;
    setViewport({
      ...viewport,
      x: -wx * viewport.scale + window.innerWidth / 2,
      y: -wy * viewport.scale + window.innerHeight / 2,
    });
  };

  return (
    <div className="glass absolute bottom-4 right-4 z-10 hidden rounded-lg p-1.5 md:block">
      <svg width={MAP_W} height={MAP_H} onMouseDown={jumpTo} className="cursor-pointer">
        {rects}
        <rect x={viewPos.x} y={viewPos.y} width={viewW * k} height={viewH * k}
          fill="rgba(99,102,241,0.1)" stroke="#6366f1" strokeWidth={1.5} rx={2} />
      </svg>
    </div>
  );
}
