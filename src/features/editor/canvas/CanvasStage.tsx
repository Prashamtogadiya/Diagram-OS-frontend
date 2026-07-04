/**
 * CanvasStage — the infinite canvas orchestrator.
 *
 * Owns: camera (pan/zoom), pointer tools (draw/select/erase/connect),
 * marquee selection, drag-move with alignment guides + grid snapping,
 * viewport culling, and the transformer for resize/rotate.
 *
 * Rendering is delegated to ElementRenderer / ConnectorRenderer; state
 * lives in the canvas store.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layer, Line, Rect, Stage, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { MAX_SCALE, MIN_SCALE, ZOOM_STEP } from '@/constants/canvas';
import { getSocket } from '@/services/socket';
import type { CanvasElement } from '@/types/element';
import { useCanvasStore } from '../store/canvasStore';
import {
  createCodeBlock,
  createConnector,
  createFrame,
  createSticky,
  createText,
  shapeForTool,
} from '../utils/elementFactory';
import { elementBounds, rectsIntersect, snap, toWorld, type Rect as RectT } from '../utils/geometry';
import { ElementRenderer, type ElementHandlers } from './ElementRenderer';
import { ConnectorRenderer } from './ConnectorRenderer';
import { GridLayer } from './GridLayer';
import { TextEditOverlay } from './TextEditOverlay';
import { CursorOverlay } from './CursorOverlay';

const GUIDE_THRESHOLD = 6;
const CULL_PADDING = 300;

interface DrawingRef {
  id: string;
  startX: number;
  startY: number;
}

interface CanvasStageProps {
  readOnly: boolean;
  /** Owned by EditorPage so the top bar can export the stage to PNG. */
  stageRef: React.RefObject<Konva.Stage | null>;
}

export function CanvasStage({ readOnly, stageRef }: CanvasStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const drawingRef = useRef<DrawingRef | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const lastCursorEmit = useRef(0);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [marquee, setMarquee] = useState<RectT | null>(null);
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);

  const elements = useCanvasStore((s) => s.elements);
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const tool = useCanvasStore((s) => s.tool);
  const viewport = useCanvasStore((s) => s.viewport);
  const gridVisible = useCanvasStore((s) => s.gridVisible);
  const snapEnabled = useCanvasStore((s) => s.snapToGrid);
  const {
    setViewport,
    setSelection,
    setTool,
    upsertElements,
    updateElements,
    deleteElements,
    setEditingId,
    commitHistory,
  } = useCanvasStore.getState();

  const isPanTool = tool === 'hand' || spaceDown;

  // ── Resize + space-pan key tracking ─────────────────────
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      setSize({ width: el.clientWidth, height: el.clientHeight }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const isTyping = (): boolean => {
      const tag = document.activeElement?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA';
    };
    const down = (e: KeyboardEvent): void => {
      if (e.code === 'Space' && !isTyping()) setSpaceDown(true);
    };
    const up = (e: KeyboardEvent): void => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // ── Camera ──────────────────────────────────────────────
  const handleWheel = useCallback(
    (e: KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      const vp = useCanvasStore.getState().viewport;

      if (e.evt.ctrlKey || e.evt.metaKey) {
        // Zoom toward the pointer.
        const pointer = stageRef.current?.getPointerPosition();
        if (!pointer) return;
        const direction = e.evt.deltaY > 0 ? 1 / ZOOM_STEP : ZOOM_STEP;
        const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, vp.scale * direction));
        const world = toWorld(vp, pointer.x, pointer.y);
        setViewport({ x: pointer.x - world.x * scale, y: pointer.y - world.y * scale, scale });
      } else {
        setViewport({ ...vp, x: vp.x - e.evt.deltaX, y: vp.y - e.evt.deltaY });
      }
    },
    [setViewport],
  );

  // ── Pointer position helpers ────────────────────────────
  const worldPointer = useCallback((): { x: number; y: number } | null => {
    const pointer = stageRef.current?.getPointerPosition();
    if (!pointer) return null;
    return toWorld(useCanvasStore.getState().viewport, pointer.x, pointer.y);
  }, []);

  // ── Stage (empty space) interactions ────────────────────
  const handleStagePointerDown = useCallback(
    (e: KonvaEventObject<PointerEvent>) => {
      if (e.target !== stageRef.current || readOnly || isPanTool) return;
      const point = worldPointer();
      if (!point) return;
      const x = snap(point.x, snapEnabled);
      const y = snap(point.y, snapEnabled);

      if (tool === 'select') {
        setSelection([]);
        setMarquee({ x: point.x, y: point.y, width: 0, height: 0 });
        return;
      }

      // Click-to-place elements
      const placed =
        tool === 'text' ? createText(x, y)
        : tool === 'sticky' ? createSticky(x, y)
        : tool === 'code' ? createCodeBlock(x, y)
        : tool === 'frame'
          ? createFrame(x, y, Object.values(useCanvasStore.getState().elements).filter((el) => el.type === 'frame').length + 1)
          : null;

      if (placed) {
        upsertElements([placed]);
        setSelection([placed.id]);
        setTool('select');
        if (placed.type === 'text' || placed.type === 'sticky') setEditingId(placed.id);
        return;
      }

      // Drag-to-size shapes and freehand strokes
      const shape = shapeForTool(tool, x, y);
      if (shape) {
        upsertElements([shape]);
        drawingRef.current = { id: shape.id, startX: x, startY: y };
      }
    },
    [tool, readOnly, isPanTool, snapEnabled, worldPointer, upsertElements, setSelection, setTool, setEditingId],
  );

  const handleStagePointerMove = useCallback(() => {
    const point = worldPointer();
    if (!point) return;

    // Presence cursor (throttled)
    const now = Date.now();
    if (now - lastCursorEmit.current > 50) {
      lastCursorEmit.current = now;
      const socket = getSocket();
      if (socket.connected) {
        socket.emit('cursor:move', { x: point.x, y: point.y, socketId: socket.id });
      }
    }

    if (marquee) {
      setMarquee({ ...marquee, width: point.x - marquee.x, height: point.y - marquee.y });
      return;
    }

    const drawing = drawingRef.current;
    if (!drawing) return;
    const el = useCanvasStore.getState().elements[drawing.id];
    if (!el) return;

    if (el.type === 'draw') {
      updateElements(
        [{ id: el.id, patch: { data: { points: [...(el.data.points ?? []), point.x - el.x, point.y - el.y] } } }],
        { skipHistory: true },
      );
    } else if (el.type === 'line' || el.type === 'arrow') {
      const endX = snap(point.x, snapEnabled) - el.x;
      const endY = snap(point.y, snapEnabled) - el.y;
      updateElements([{ id: el.id, patch: { data: { points: [0, 0, endX, endY] } } }], { skipHistory: true });
    } else {
      updateElements(
        [{ id: el.id, patch: { width: snap(point.x, snapEnabled) - el.x, height: snap(point.y, snapEnabled) - el.y } }],
        { skipHistory: true },
      );
    }
  }, [marquee, snapEnabled, worldPointer, updateElements]);

  const handleStagePointerUp = useCallback(() => {
    if (marquee) {
      const box: RectT = {
        x: Math.min(marquee.x, marquee.x + marquee.width),
        y: Math.min(marquee.y, marquee.y + marquee.height),
        width: Math.abs(marquee.width),
        height: Math.abs(marquee.height),
      };
      if (box.width > 4 || box.height > 4) {
        const hit = Object.values(useCanvasStore.getState().elements)
          .filter((el) => !el.locked && el.type !== 'connector' && rectsIntersect(box, elementBounds(el)))
          .map((el) => el.id);
        setSelection(hit);
      }
      setMarquee(null);
    }

    const drawing = drawingRef.current;
    if (drawing) {
      const el = useCanvasStore.getState().elements[drawing.id];
      // A bare click with a shape tool: give the shape a sensible default size.
      if (el && el.type !== 'draw' && Math.abs(el.width) < 4 && Math.abs(el.height) < 4) {
        updateElements([{ id: el.id, patch: { width: 140, height: 100 } }], { skipHistory: true });
      }
      drawingRef.current = null;
      setSelection([drawing.id]);
      setTool('select');
    }
  }, [marquee, setSelection, setTool, updateElements]);

  // ── Element interactions ────────────────────────────────
  const handleElementPointerDown = useCallback(
    (el: CanvasElement, e: KonvaEventObject<PointerEvent>) => {
      if (readOnly) return;

      if (tool === 'eraser') {
        deleteElements([el.id]);
        return;
      }

      if (tool === 'connector') {
        e.cancelBubble = true;
        if (!pendingFrom) {
          setPendingFrom(el.id);
        } else if (pendingFrom !== el.id) {
          upsertElements([createConnector(pendingFrom, el.id)]);
          setPendingFrom(null);
          setTool('select');
        }
        return;
      }

      if (tool !== 'select' || el.locked) return;
      e.cancelBubble = true;

      const current = useCanvasStore.getState().selectedIds;
      // Group membership expands the selection.
      const groupIds = el.groupId
        ? Object.values(useCanvasStore.getState().elements)
            .filter((other) => other.groupId === el.groupId)
            .map((other) => other.id)
        : [el.id];

      if (e.evt.shiftKey) {
        setSelection([...new Set([...current, ...groupIds])]);
      } else if (!current.includes(el.id)) {
        setSelection(groupIds);
      }
    },
    [tool, readOnly, pendingFrom, deleteElements, upsertElements, setSelection, setTool],
  );

  const handleDblClick = useCallback(
    (el: CanvasElement) => {
      if (readOnly || el.locked) return;
      if (['text', 'sticky', 'code', 'frame', 'node', 'table'].includes(el.type)) {
        setEditingId(el.id);
      }
    },
    [readOnly, setEditingId],
  );

  const handleDragStart = useCallback(
    (el: CanvasElement) => {
      commitHistory();
      dragOriginRef.current = { x: el.x, y: el.y };
    },
    [commitHistory],
  );

  const handleDragMove = useCallback(
    (el: CanvasElement, node: Konva.Node) => {
      const state = useCanvasStore.getState();

      // Alignment guides: snap to other elements' centers.
      const b = elementBounds({ ...el, x: node.x(), y: node.y() });
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      const v: number[] = [];
      const h: number[] = [];
      for (const other of Object.values(state.elements)) {
        if (other.id === el.id || other.type === 'connector' || state.selectedIds.includes(other.id)) continue;
        const ob = elementBounds(other);
        const ocx = ob.x + ob.width / 2;
        const ocy = ob.y + ob.height / 2;
        if (Math.abs(ocx - cx) < GUIDE_THRESHOLD) {
          v.push(ocx);
          node.x(node.x() + (ocx - cx));
        }
        if (Math.abs(ocy - cy) < GUIDE_THRESHOLD) {
          h.push(ocy);
          node.y(node.y() + (ocy - cy));
        }
      }
      setGuides({ v: v.slice(0, 1), h: h.slice(0, 1) });

      // Move the rest of the selection live.
      const origin = dragOriginRef.current;
      if (origin && state.selectedIds.length > 1 && state.selectedIds.includes(el.id)) {
        const dx = node.x() - el.x;
        const dy = node.y() - el.y;
        state.updateElements(
          state.selectedIds
            .filter((id) => id !== el.id)
            .map((id) => {
              const other = state.elements[id];
              return { id, patch: { x: other.x + dx, y: other.y + dy } };
            }),
          { skipHistory: true },
        );
        // Keep the dragged element's store position in sync too.
        state.updateElements([{ id: el.id, patch: { x: node.x(), y: node.y() } }], { skipHistory: true });
      }
    },
    [],
  );

  const handleDragEnd = useCallback(
    (el: CanvasElement, node: Konva.Node) => {
      setGuides({ v: [], h: [] });
      dragOriginRef.current = null;
      const x = snap(node.x(), snapEnabled);
      const y = snap(node.y(), snapEnabled);
      node.position({ x, y });
      updateElements([{ id: el.id, patch: { x, y } }], { skipHistory: true });
    },
    [snapEnabled, updateElements],
  );

  const handlers: ElementHandlers = useMemo(
    () => ({
      onPointerDown: handleElementPointerDown,
      onDblClick: handleDblClick,
      onDragStart: handleDragStart,
      onDragMove: handleDragMove,
      onDragEnd: handleDragEnd,
    }),
    [handleElementPointerDown, handleDblClick, handleDragStart, handleDragMove, handleDragEnd],
  );

  // ── Transformer attachment ──────────────────────────────
  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    if (!transformer || !stage) return;
    const nodes = selectedIds
      .map((id) => stage.findOne(`#${id}`))
      .filter((n): n is Konva.Node => Boolean(n));
    transformer.nodes(nodes);
  }, [selectedIds, elements]);

  const handleTransformEnd = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const state = useCanvasStore.getState();
    const updates = state.selectedIds.flatMap((id) => {
      const node = stage.findOne(`#${id}`);
      const el = state.elements[id];
      if (!node || !el) return [];
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();
      node.scale({ x: 1, y: 1 });

      const patch: Partial<CanvasElement> = {
        x: node.x(),
        y: node.y(),
        rotation: node.rotation(),
        width: Math.max(4, el.width * scaleX),
        height: Math.max(4, el.height * scaleY),
      };
      // Point-based shapes scale their geometry instead of width/height.
      if (el.data.points) {
        patch.data = { points: el.data.points.map((v, i) => (i % 2 === 0 ? v * scaleX : v * scaleY)) };
        patch.width = el.width;
        patch.height = el.height;
      }
      return [{ id, patch }];
    });
    state.commitHistory();
    state.updateElements(updates, { skipHistory: true });
  }, []);

  // ── Viewport culling ────────────────────────────────────
  const { visibleElements, connectors } = useMemo(() => {
    const all = Object.values(elements);
    const view: RectT = {
      x: -viewport.x / viewport.scale - CULL_PADDING,
      y: -viewport.y / viewport.scale - CULL_PADDING,
      width: size.width / viewport.scale + CULL_PADDING * 2,
      height: size.height / viewport.scale + CULL_PADDING * 2,
    };
    const shapes = all
      .filter((el) => el.type !== 'connector' && rectsIntersect(view, elementBounds(el)))
      .sort((a, b) => a.zIndex - b.zIndex);
    const conns = all.filter((el) => el.type === 'connector');
    return { visibleElements: shapes, connectors: conns };
  }, [elements, viewport, size]);

  const cursorClass = isPanTool
    ? 'cursor-grab active:cursor-grabbing'
    : tool === 'select'
      ? 'cursor-default'
      : tool === 'eraser'
        ? 'cursor-cell'
        : 'cursor-crosshair';

  return (
    <div ref={containerRef} className={`absolute inset-0 overflow-hidden bg-canvas ${cursorClass}`}>
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        x={viewport.x}
        y={viewport.y}
        scaleX={viewport.scale}
        scaleY={viewport.scale}
        draggable={isPanTool}
        onDragEnd={(e) => {
          if (e.target === stageRef.current) {
            setViewport({ ...useCanvasStore.getState().viewport, x: e.target.x(), y: e.target.y() });
          }
        }}
        onWheel={handleWheel}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
      >
        {gridVisible && (
          <GridLayer viewport={viewport} width={size.width} height={size.height}
            color="var(--canvas-grid)" />
        )}

        <Layer>
          {connectors.map((connector) => (
            <ConnectorRenderer key={connector.id} connector={connector}
              from={connector.data.from ? elements[connector.data.from] : undefined}
              to={connector.data.to ? elements[connector.data.to] : undefined}
              onPointerDown={handleElementPointerDown} />
          ))}
          {visibleElements.map((el) => (
            <ElementRenderer key={el.id} element={el} handlers={handlers}
              draggable={tool === 'select' && !readOnly} />
          ))}
        </Layer>

        <Layer listening={tool === 'select'}>
          {marquee && (
            <Rect x={marquee.x} y={marquee.y} width={marquee.width} height={marquee.height}
              fill="rgba(99,102,241,0.08)" stroke="#6366f1" strokeWidth={1 / viewport.scale} />
          )}
          {guides.v.map((x) => (
            <Line key={`v${x}`} points={[x, -100000, x, 100000]} stroke="#f43f5e"
              strokeWidth={1 / viewport.scale} dash={[4, 4]} listening={false} />
          ))}
          {guides.h.map((y) => (
            <Line key={`h${y}`} points={[-100000, y, 100000, y]} stroke="#f43f5e"
              strokeWidth={1 / viewport.scale} dash={[4, 4]} listening={false} />
          ))}
          {!readOnly && (
            <Transformer ref={transformerRef} onTransformEnd={handleTransformEnd}
              rotateEnabled anchorSize={8} anchorCornerRadius={2}
              borderStroke="#6366f1" anchorStroke="#6366f1" anchorFill="white"
              ignoreStroke padding={4} />
          )}
        </Layer>
      </Stage>

      <CursorOverlay />
      <TextEditOverlay />

      {pendingFrom && (
        <div className="glass absolute left-1/2 top-4 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-medium">
          Select a target element to connect
        </div>
      )}
    </div>
  );
}
