/**
 * Request-flow simulation planner.
 *
 * Turns the smart-connector graph into an ordered set of "hops": a request
 * enters at the source nodes (no incoming connector) and propagates outward
 * wave by wave, so client → gateway → service → db animates in sequence.
 *
 * Pure and side-effect free — it reads a snapshot of elements and returns a
 * plan. Live positions are resolved per frame by the renderer, so dragging a
 * node mid-simulation reroutes its tokens for free (same as connectors).
 */
import { CONNECTOR_KINDS } from '@/constants/library';
import type { CanvasElement, ConnectorKind } from '@/types/element';

/** Milliseconds a token takes to traverse a single connector. */
export const EDGE_MS = 900;

export interface FlowEdge {
  connectorId: string;
  from: string;
  to: string;
  kind: ConnectorKind;
  color: string;
  /** BFS distance of the edge's source from the nearest request origin. */
  wave: number;
}

export interface FlowPlan {
  edges: FlowEdge[];
  maxWave: number;
  /** Total loop duration; one wave animates per EDGE_MS window. */
  totalMs: number;
}

const kindColor = (kind: ConnectorKind | undefined): string =>
  CONNECTOR_KINDS.find((k) => k.kind === kind)?.color ?? CONNECTOR_KINDS[0].color;

/**
 * Build a wave-ordered flow plan from the current scene.
 *
 * @param elements  Snapshot of all canvas elements.
 * @param startId   Optional element to force as the sole request origin
 *                  (e.g. the user's current selection). Ignored if it has no
 *                  outgoing connectors.
 */
export function buildFlowPlan(elements: CanvasElement[], startId?: string): FlowPlan {
  const byId = new Map(elements.map((el) => [el.id, el]));

  // Valid connectors only: both endpoints must still exist.
  const conns = elements.filter(
    (el) =>
      el.type === 'connector' &&
      el.data.from != null &&
      el.data.to != null &&
      byId.has(el.data.from) &&
      byId.has(el.data.to),
  );

  if (conns.length === 0) return { edges: [], maxWave: 0, totalMs: 0 };

  // Adjacency + in-degree over node ids.
  const out = new Map<string, CanvasElement[]>();
  const indeg = new Map<string, number>();
  const nodes = new Set<string>();
  for (const c of conns) {
    const f = c.data.from as string;
    const t = c.data.to as string;
    nodes.add(f);
    nodes.add(t);
    const list = out.get(f);
    if (list) list.push(c);
    else out.set(f, [c]);
    indeg.set(t, (indeg.get(t) ?? 0) + 1);
    if (!indeg.has(f)) indeg.set(f, 0);
  }

  // Origins: an explicit start (if it emits), else all nodes with no
  // incoming edge, else — for a pure cycle — an arbitrary node so the
  // request still has somewhere to begin.
  let sources: string[];
  const explicitStart = Boolean(startId && out.has(startId));
  if (explicitStart) {
    sources = [startId as string];
  } else {
    sources = [...nodes].filter((id) => (indeg.get(id) ?? 0) === 0);
    if (sources.length === 0) sources = [[...nodes][0]];
  }

  // BFS: an edge's wave is its source node's distance from an origin. A
  // node's level is fixed on first visit, so cycles terminate.
  const level = new Map<string, number>();
  const queue: string[] = [];
  for (const s of sources) {
    level.set(s, 0);
    queue.push(s);
  }

  const edges: FlowEdge[] = [];
  const seen = new Set<string>();
  const push = (c: CanvasElement, wave: number): void => {
    seen.add(c.id);
    edges.push({
      connectorId: c.id,
      from: c.data.from as string,
      to: c.data.to as string,
      kind: c.data.kind ?? 'http',
      color: kindColor(c.data.kind),
      wave,
    });
  };

  for (let qi = 0; qi < queue.length; qi += 1) {
    const node = queue[qi];
    const lvl = level.get(node) ?? 0;
    for (const c of out.get(node) ?? []) {
      if (seen.has(c.id)) continue;
      push(c, lvl);
      const to = c.data.to as string;
      if (!level.has(to)) {
        level.set(to, lvl + 1);
        queue.push(to);
      }
    }
  }

  // With no explicit origin, any connector unreachable from a source
  // (a disconnected component) still animates, anchored to its source's
  // known level or wave 0 — so nothing sits dead. When the user picked a
  // start node, upstream/unrelated edges are intentionally left out so the
  // trace reads as "the request from here".
  if (!explicitStart) {
    for (const c of conns) {
      if (!seen.has(c.id)) push(c, level.get(c.data.from as string) ?? 0);
    }
  }

  const maxWave = edges.reduce((m, e) => Math.max(m, e.wave), 0);
  return { edges, maxWave, totalMs: (maxWave + 1) * EDGE_MS };
}
