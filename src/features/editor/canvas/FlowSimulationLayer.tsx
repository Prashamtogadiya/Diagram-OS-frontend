/**
 * Request-flow simulation overlay.
 *
 * Animates glowing tokens along the smart-connector graph so a static
 * architecture becomes a live request trace. Tokens are positioned
 * imperatively inside one requestAnimationFrame loop (like the animated
 * connector dashes) — no React re-render per frame — and the whole loop
 * only exists while playback is active, so an idle board costs nothing.
 *
 * The layer never listens for pointer events, so it can't interfere with
 * editing, selection or any tool.
 */
import { memo, useEffect, useRef, useState } from 'react';
import { Circle, Group, Layer } from 'react-konva';
import type Konva from 'konva';
import { useCanvasStore } from '../store/canvasStore';
import { useFlowStore } from '../store/flowStore';
import { connectorGeometry, pointOnCubic } from '../utils/geometry';
import { buildFlowPlan, EDGE_MS, type FlowEdge } from '../utils/flowSimulation';

/** Smooth accel/decel so tokens ease into and out of each hop. */
const easeInOut = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function FlowSimulationLayerInner() {
  const active = useFlowStore((s) => s.active);
  const [edges, setEdges] = useState<FlowEdge[]>([]);
  const layerRef = useRef<Konva.Layer>(null);
  const tokenRefs = useRef<Map<string, Konva.Group>>(new Map());

  // Read speed live inside the loop without restarting it.
  const speed = useFlowStore((s) => s.speed);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    if (!active) {
      setEdges([]);
      return;
    }
    // Plan once, from the scene snapshot at play time. A single selected
    // element becomes the forced request origin.
    const snapshot = Object.values(useCanvasStore.getState().elements);
    const selected = useCanvasStore.getState().selectedIds;
    const plan = buildFlowPlan(snapshot, selected.length === 1 ? selected[0] : undefined);
    setEdges(plan.edges);
    if (plan.edges.length === 0 || plan.totalMs === 0) return;

    const startedAt = performance.now();
    let raf = 0;
    const tick = (now: number): void => {
      const state = useCanvasStore.getState();
      const scale = state.viewport.scale || 1;
      const cycle = ((now - startedAt) * speedRef.current) % plan.totalMs;

      for (const edge of plan.edges) {
        const node = tokenRefs.current.get(edge.connectorId);
        if (!node) continue;
        const from = state.elements[edge.from];
        const to = state.elements[edge.to];
        const localT = (cycle - edge.wave * EDGE_MS) / EDGE_MS;
        // Off-window or an endpoint deleted mid-run → token is hidden.
        if (!from || !to || localT < 0 || localT > 1) {
          node.opacity(0);
          continue;
        }
        const g = connectorGeometry(from, to);
        const p = pointOnCubic(g.start, g.c1, g.c2, g.end, easeInOut(localT));
        node.position(p);
        node.scale({ x: 1 / scale, y: 1 / scale }); // constant on-screen size
        node.opacity(Math.sin(localT * Math.PI)); // fade in at start, out at end
      }
      layerRef.current?.batchDraw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  if (edges.length === 0) return null;

  return (
    <Layer ref={layerRef} listening={false}>
      {edges.map((edge) => (
        <Group
          key={edge.connectorId}
          opacity={0}
          ref={(node) => {
            if (node) tokenRefs.current.set(edge.connectorId, node);
            else tokenRefs.current.delete(edge.connectorId);
          }}
        >
          <Circle radius={12} fill={edge.color} opacity={0.22} />
          <Circle radius={5} fill={edge.color} shadowColor={edge.color} shadowBlur={12} shadowOpacity={0.9} />
          <Circle radius={2} fill="#ffffff" />
        </Group>
      ))}
    </Layer>
  );
}

export const FlowSimulationLayer = memo(FlowSimulationLayerInner);
