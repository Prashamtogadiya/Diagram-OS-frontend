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
import { Arrow, Layer, Line, Rect, Stage, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { FONT_FAMILIES, MAX_SCALE, MIN_SCALE, ZOOM_STEP } from '@/constants/canvas';
import { getSocket } from '@/services/socket';
import type { CanvasElement } from '@/types/element';
import { useCanvasStore } from '../store/canvasStore';
import {
  createCodeBlock,
  createConnector,
  createFrame,
  createSticky,
  createSwimlane,
  createText,
  shapeForTool,
} from '../utils/elementFactory';
import { anchorToward, elementBounds, rectsIntersect, snap, toWorld, type Rect as RectT } from '../utils/geometry';
import { beautifyStroke } from '../utils/strokeBeautify';
import { convertSelectionToText } from '../utils/handwritingToText';
import { ElementRenderer, type ElementHandlers } from './ElementRenderer';
import { ConnectorRenderer } from './ConnectorRenderer';
import { FlowSimulationLayer } from './FlowSimulationLayer';
import { FadingInkLayer, type FadingInkHandle } from './FadingInkLayer';
import { GridLayer } from './GridLayer';
import { TextEditOverlay } from './TextEditOverlay';
import { CursorOverlay } from './CursorOverlay';
import { cursorForTool, ROTATE_CURSOR } from './cursors';
import { useCssVar } from './useCssVar';

const FREEHAND_TOOLS = ['pencil', 'brush', 'highlighter'] as const;
const isFreehand = (tool: string): boolean => (FREEHAND_TOOLS as readonly string[]).includes(tool);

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
  /** Comment tool: a click on the canvas drops a pin at this world point. */
  onPlaceComment?: (point: { x: number; y: number }) => void;
}

export function CanvasStage({ readOnly, stageRef, onPlaceComment }: CanvasStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const drawingRef = useRef<DrawingRef | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const lastCursorEmit = useRef(0);
  // Vanishing highlighter: ephemeral ink drawn straight into its own layer.
  const fadeInkRef = useRef<FadingInkHandle>(null);
  const fadeActiveRef = useRef(false);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [marquee, setMarquee] = useState<RectT | null>(null);
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);
  const [convertingInk, setConvertingInk] = useState(false);
  // Connector authoring: live wire from the pending source to the cursor,
  // plus the element currently under the cursor (snap + highlight target).
  const [connectCursor, setConnectCursor] = useState<{ x: number; y: number } | null>(null);
  const [connectTarget, setConnectTarget] = useState<string | null>(null);
  // Eraser: ids swept this stroke, faded then removed in one commit on up.
  const eraseIdsRef = useRef<Set<string>>(new Set());
  const [eraseIds, setEraseIds] = useState<Set<string>>(new Set());

  const elements = useCanvasStore((s) => s.elements);
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const editingId = useCanvasStore((s) => s.editingId);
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

  // Canvas 2D can't resolve var() — feed Konva the computed theme colors.
  const accentColor = useCssVar('--primary', '#6366f1');
  const gridColor = useCssVar('--canvas-grid', '#e2e8f0');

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

  // Preload the text fonts, then redraw once they're ready — Konva paints
  // to canvas and won't re-lay-out text when a webfont arrives late, so a
  // board saved with a custom font would otherwise show a fallback.
  useEffect(() => {
    if (!('fonts' in document)) return;
    Promise.all(FONT_FAMILIES.map((f) => document.fonts.load(`16px "${f.value}"`)))
      .then(() => stageRef.current?.batchDraw())
      .catch(() => {});
  }, [stageRef]);

  // Switching tools abandons any in-progress connector wire or eraser
  // sweep so stale previews never linger. Resetting transient UI state on
  // an external (tool) change is exactly what this effect is for.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (tool !== 'connector') {
      setPendingFrom(null);
      setConnectCursor(null);
      setConnectTarget(null);
    }
    if (tool !== 'eraser' && eraseIdsRef.current.size > 0) {
      eraseIdsRef.current = new Set();
      setEraseIds(new Set());
    }
    if (tool !== 'fade' && fadeActiveRef.current) {
      fadeActiveRef.current = false;
      fadeInkRef.current?.cancel();
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [tool]);

  // ── Camera ──────────────────────────────────────────────
  // Wheel events fire far faster than frames (trackpads: 100+/s). Deltas
  // accumulate and apply once per animation frame — one store update, one
  // redraw per frame instead of per event.
  const wheelPending = useRef({ dx: 0, dy: 0, zoom: 1, raf: 0 });

  const flushWheel = useCallback(() => {
    const pending = wheelPending.current;
    pending.raf = 0;
    const vp = useCanvasStore.getState().viewport;

    if (pending.zoom !== 1) {
      const pointer = stageRef.current?.getPointerPosition();
      if (pointer) {
        const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, vp.scale * pending.zoom));
        const world = toWorld(vp, pointer.x, pointer.y);
        setViewport({ x: pointer.x - world.x * scale, y: pointer.y - world.y * scale, scale });
      }
    } else {
      setViewport({ ...vp, x: vp.x - pending.dx, y: vp.y - pending.dy });
    }
    pending.dx = 0;
    pending.dy = 0;
    pending.zoom = 1;
  }, [setViewport]);

  const handleWheel = useCallback(
    (e: KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      const pending = wheelPending.current;

      if (e.evt.ctrlKey || e.evt.metaKey) {
        pending.zoom *= e.evt.deltaY > 0 ? 1 / ZOOM_STEP : ZOOM_STEP;
      } else {
        pending.dx += e.evt.deltaX;
        pending.dy += e.evt.deltaY;
      }
      if (!pending.raf) pending.raf = requestAnimationFrame(flushWheel);
    },
    [flushWheel],
  );

  // ── Pointer position helpers ────────────────────────────
  const worldPointer = useCallback((): { x: number; y: number } | null => {
    const pointer = stageRef.current?.getPointerPosition();
    if (!pointer) return null;
    return toWorld(useCanvasStore.getState().viewport, pointer.x, pointer.y);
  }, []);

  // Resolve the element id under a Konva event target (walks up to the
  // nearest node carrying an element id; null over empty canvas).
  const elementIdFromTarget = useCallback((target: Konva.Node): string | null => {
    let node: Konva.Node | null = target === stageRef.current ? null : target;
    while (node && !node.id()) node = node.getParent();
    const id = node?.id();
    return id && useCanvasStore.getState().elements[id] ? id : null;
  }, []);

  // ── Stage (empty space) interactions ────────────────────
  const handleStagePointerDown = useCallback(
    (e: KonvaEventObject<PointerEvent>) => {
      if (readOnly || isPanTool) return;
      // Right-click is reserved for the context menu — never clear the
      // selection or start a tool action, or the menu opens on nothing.
      if (e.evt.button === 2) return;
      // Comment tool: drop a pin wherever the user clicks (canvas or over
      // an element). The pin composer/thread is an HTML overlay, so hand
      // the world point up to EditorPage and do nothing else here.
      if (tool === 'comment') {
        const point = worldPointer();
        if (point) onPlaceComment?.(point);
        return;
      }
      // Connector authoring is click-on-element only; a click on empty
      // canvas cancels an in-progress wire (element clicks are handled in
      // handleElementPointerDown).
      if (tool === 'connector') {
        if (e.target === stageRef.current) {
          setPendingFrom(null);
          setConnectCursor(null);
          setConnectTarget(null);
        }
        return;
      }
      // Selection only starts on empty canvas; drawing tools start anywhere.
      if (tool === 'select' && e.target !== stageRef.current) return;
      const point = worldPointer();
      if (!point) return;

      // Vanishing highlighter: draw straight into the ephemeral ink layer,
      // never the element store (no history / autosave / sync).
      if (tool === 'fade') {
        const { drawPreset } = useCanvasStore.getState();
        fadeInkRef.current?.begin(drawPreset.stroke, Math.max(10, drawPreset.strokeWidth * 3));
        fadeInkRef.current?.push(point.x, point.y);
        fadeActiveRef.current = true;
        return;
      }
      // Freehand strokes follow the cursor exactly — grid snapping would
      // offset the stroke start and make lines feel jumpy.
      const x = isFreehand(tool) ? point.x : snap(point.x, snapEnabled);
      const y = isFreehand(tool) ? point.y : snap(point.y, snapEnabled);

      if (tool === 'select') {
        setSelection([]);
        setMarquee({ x: point.x, y: point.y, width: 0, height: 0 });
        return;
      }

      // Click-to-place elements
      const placed =
        tool === 'sticky' ? createSticky(x, y)
        : tool === 'code' ? createCodeBlock(x, y)
        : tool === 'frame'
          ? createFrame(x, y, Object.values(useCanvasStore.getState().elements).filter((el) => el.type === 'frame').length + 1)
        : tool === 'swimlane'
          ? createSwimlane(x, y, Object.values(useCanvasStore.getState().elements).filter((el) => el.type === 'swimlane').length + 1)
          : null;

      if (placed) {
        upsertElements([placed]);
        setSelection([placed.id]);
        setTool('select');
        if (placed.type === 'sticky') setEditingId(placed.id);
        return;
      }

      // Drag-to-size shapes, text boxes and freehand strokes.
      // Text starts at zero size: drag sets the box, a bare click falls
      // back to a default-sized box on pointer-up.
      const shape = tool === 'text'
        ? { ...createText(x, y), width: 0, height: 0 }
        : shapeForTool(tool, x, y, useCanvasStore.getState().drawPreset);
      if (shape) {
        upsertElements([shape]);
        drawingRef.current = { id: shape.id, startX: x, startY: y };
      }
    },
    [tool, readOnly, isPanTool, snapEnabled, worldPointer, upsertElements, setSelection, setTool, setEditingId, onPlaceComment],
  );

  const handleStagePointerMove = useCallback((e: KonvaEventObject<PointerEvent>) => {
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

    // Vanishing highlighter: keep feeding the ephemeral stroke.
    if (tool === 'fade') {
      if (fadeActiveRef.current && e.evt.buttons === 1) fadeInkRef.current?.push(point.x, point.y);
      return;
    }

    // Connector authoring: run a live wire from the pending source to the
    // cursor, snapping/highlighting whatever element sits under it.
    if (tool === 'connector') {
      if (pendingFrom) {
        setConnectCursor(point);
        const id = elementIdFromTarget(e.target);
        setConnectTarget(id && id !== pendingFrom ? id : null);
      }
      return;
    }

    // Drag-erase (Excalidraw-style): sweeping marks elements as faded;
    // they're removed together on pointer-up so undo restores the batch.
    if (tool === 'eraser' && !readOnly && e.evt.buttons === 1) {
      const id = elementIdFromTarget(e.target);
      if (id && !eraseIdsRef.current.has(id)) {
        eraseIdsRef.current.add(id);
        setEraseIds(new Set(eraseIdsRef.current));
      }
      return;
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
      const points = el.data.points ?? [0, 0];
      // Skip sub-pixel moves — fewer points means smoother tension curves
      // and lighter elements without visibly changing the stroke.
      const lastX = el.x + points[points.length - 2];
      const lastY = el.y + points[points.length - 1];
      const minStep = 1.5 / useCanvasStore.getState().viewport.scale;
      if (Math.hypot(point.x - lastX, point.y - lastY) < minStep) return;
      updateElements(
        [{ id: el.id, patch: { data: { points: [...points, point.x - el.x, point.y - el.y] } } }],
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
  }, [marquee, tool, readOnly, snapEnabled, worldPointer, updateElements, pendingFrom, elementIdFromTarget]);

  const handleStagePointerUp = useCallback(() => {
    // Vanishing highlighter: hand the finished stroke to the ink layer,
    // which runs its own hold-then-erase animation.
    if (fadeActiveRef.current) {
      fadeActiveRef.current = false;
      fadeInkRef.current?.commit();
      return;
    }

    // Commit an eraser sweep as one deletion (one history entry, one
    // broadcast to collaborators).
    if (eraseIdsRef.current.size > 0) {
      const ids = [...eraseIdsRef.current];
      eraseIdsRef.current = new Set();
      setEraseIds(new Set());
      deleteElements(ids);
      return;
    }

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
      drawingRef.current = null;
      const el = useCanvasStore.getState().elements[drawing.id];

      if (el?.type === 'draw') {
        // Normalize the stroke: shift points into positive space and store
        // real bounds so selection/transform behaves like any other shape.
        let points = el.data.points ?? [0, 0];
        if (points.length <= 2) points = [0, 0, 0.1, 0]; // bare click → dot

        // Auto-beautify pencil strokes: convert to a recognized primitive,
        // or clean up handwriting. Runs once here — never during the drag.
        const state = useCanvasStore.getState();
        if (state.autoBeautify && state.tool === 'pencil' && points.length >= 6) {
          const result = beautifyStroke(points);
          if (result.kind === 'shape') {
            updateElements([{
              id: el.id,
              patch: {
                type: result.type,
                x: el.x + result.x,
                y: el.y + result.y,
                width: result.width,
                height: result.height,
                data: { points: undefined },
              },
            }], { skipHistory: true });
            return; // pencil stays active, same as raw strokes
          }
          if (result.kind === 'line') {
            updateElements([{
              id: el.id,
              patch: {
                type: 'line',
                x: el.x + result.x1,
                y: el.y + result.y1,
                width: 0,
                height: 0,
                data: { points: [0, 0, result.x2 - result.x1, result.y2 - result.y1] },
              },
            }], { skipHistory: true });
            return;
          }
          points = result.points;
        }

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let i = 0; i < points.length; i += 2) {
          minX = Math.min(minX, points[i]);
          maxX = Math.max(maxX, points[i]);
          minY = Math.min(minY, points[i + 1]);
          maxY = Math.max(maxY, points[i + 1]);
        }
        updateElements([{
          id: el.id,
          patch: {
            x: el.x + minX,
            y: el.y + minY,
            width: maxX - minX,
            height: maxY - minY,
            data: { points: points.map((v, i) => (i % 2 === 0 ? v - minX : v - minY)) },
          },
        }], { skipHistory: true });
        // Keep the tool active — sketching is a multi-stroke activity.
        return;
      }

      if (el && !el.data.points) {
        // Normalize a drag toward the top/left so width/height stay
        // positive — negative sizes break selection and transform math.
        let { x, y, width, height } = el;
        if (width < 0) { x += width; width = -width; }
        if (height < 0) { y += height; height = -height; }

        if (el.type === 'text') {
          // Bare click → default box. A dragged box also sets the font
          // size from its height, so a big box means big text.
          let fontSize = el.style.fontSize;
          if (height >= 24) fontSize = Math.min(96, Math.max(12, Math.round(height * 0.55)));
          if (width < 20) width = 240;
          if (height < 24) height = Math.max(32, fontSize * 1.5);
          updateElements([{
            id: el.id,
            patch: { x, y, width, height, style: { ...el.style, fontSize } },
          }], { skipHistory: true });
          setSelection([el.id]);
          setEditingId(el.id);
          setTool('select');
          return;
        }

        // A bare click with a shape tool: sensible default size.
        if (width < 4 && height < 4) { width = 140; height = 100; }
        updateElements([{ id: el.id, patch: { x, y, width, height } }], { skipHistory: true });
      }
      setSelection([drawing.id]);
      setTool('select');
    }
  }, [marquee, setSelection, setTool, setEditingId, updateElements, deleteElements]);

  // ── Element interactions ────────────────────────────────
  const handleElementPointerDown = useCallback(
    (el: CanvasElement, e: KonvaEventObject<PointerEvent>) => {
      if (readOnly) return;

      // Right-click: select the target (so the context menu — e.g. Convert
      // to text — acts on it) but run no tool action.
      if (e.evt.button === 2) {
        if (tool === 'select' && !el.locked && !useCanvasStore.getState().selectedIds.includes(el.id)) {
          setSelection([el.id]);
        }
        return;
      }

      if (tool === 'eraser') {
        // Mark for deletion; the stroke commits on pointer-up (works for a
        // single click too, which fires a pointer-up right after).
        e.cancelBubble = true;
        if (!eraseIdsRef.current.has(el.id)) {
          eraseIdsRef.current.add(el.id);
          setEraseIds(new Set(eraseIdsRef.current));
        }
        return;
      }

      if (tool === 'brush') {
        // Paint: recolor the clicked element with the active color —
        // fill for closed shapes, stroke for lines and freehand.
        e.cancelBubble = true;
        const { drawPreset } = useCanvasStore.getState();
        const fillable = ['rect', 'ellipse', 'diamond', 'triangle', 'sticky', 'frame', 'node', 'flow-process', 'flow-decision', 'flow-terminator', 'flow-io', 'swimlane'].includes(el.type);
        updateElements([{
          id: el.id,
          patch: {
            style: fillable
              ? { ...el.style, fill: drawPreset.stroke }
              : { ...el.style, stroke: drawPreset.stroke },
          },
        }]);
        return; // tool stays active — paint several elements in a row
      }

      if (tool === 'connector') {
        e.cancelBubble = true;
        if (!pendingFrom) {
          setPendingFrom(el.id);
          setConnectCursor(null);
          setConnectTarget(null);
        } else if (pendingFrom !== el.id) {
          const connector = createConnector(pendingFrom, el.id);
          upsertElements([connector]);
          // Clear the in-progress wire, then drop into select with the new
          // connector selected so the StylePanel (protocol, animate, style)
          // opens right away.
          setPendingFrom(null);
          setConnectCursor(null);
          setConnectTarget(null);
          setTool('select');
          setSelection([connector.id]);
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
    [tool, readOnly, pendingFrom, upsertElements, setSelection, setTool],
  );

  const handleDblClick = useCallback(
    (el: CanvasElement) => {
      if (readOnly || el.locked) return;
      if (['text', 'sticky', 'code', 'frame', 'node', 'table', 'flow-process', 'flow-decision', 'flow-terminator', 'flow-io', 'swimlane'].includes(el.type)) {
        setEditingId(el.id);
      }
    },
    [readOnly, setEditingId],
  );

  // Double-click on empty canvas: drop a text box and start typing.
  const handleStageDblClick = useCallback(
    (e: KonvaEventObject<MouseEvent>) => {
      if (readOnly || tool !== 'select' || e.target !== stageRef.current) return;
      const point = worldPointer();
      if (!point) return;
      const text = createText(point.x, point.y - 14);
      upsertElements([text]);
      setSelection([text.id]);
      setEditingId(text.id);
    },
    [readOnly, tool, worldPointer, upsertElements, setSelection, setEditingId],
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
        patch.width = Math.abs(el.width * scaleX);
        patch.height = Math.abs(el.height * scaleY);
      }
      // Text follows the element's size — resizing a note doubles the
      // note, not just its empty space.
      if (['text', 'sticky', 'code'].includes(el.type)) {
        const factor = (Math.abs(scaleX) + Math.abs(scaleY)) / 2;
        patch.style = {
          ...el.style,
          fontSize: Math.min(200, Math.max(6, Math.round(el.style.fontSize * factor * 10) / 10)),
        };
      }
      return [{ id, patch }];
    });
    state.commitHistory();
    state.updateElements(updates, { skipHistory: true });
  }, []);

  // ── Viewport culling ────────────────────────────────────
  // Sorting only depends on the scene; the per-frame work during pan/zoom
  // is just the visibility filter.
  const { sorted, connectors } = useMemo(() => {
    const all = Object.values(elements);
    return {
      sorted: all.filter((el) => el.type !== 'connector').sort((a, b) => a.zIndex - b.zIndex),
      connectors: all.filter((el) => el.type === 'connector'),
    };
  }, [elements]);

  const visibleElements = useMemo(() => {
    const view: RectT = {
      x: -viewport.x / viewport.scale - CULL_PADDING,
      y: -viewport.y / viewport.scale - CULL_PADDING,
      width: size.width / viewport.scale + CULL_PADDING * 2,
      height: size.height / viewport.scale + CULL_PADDING * 2,
    };
    return sorted.filter((el) => rectsIntersect(view, elementBounds(el)));
  }, [sorted, viewport, size]);

  // Handwriting → text: offered whenever the selection holds pencil ink.
  const inkSelected = useMemo(
    () => selectedIds.some((id) => elements[id]?.type === 'draw' && !elements[id].locked),
    [selectedIds, elements],
  );

  const handleConvertInk = useCallback(async () => {
    if (convertingInk) return;
    setConvertingInk(true);
    try {
      await convertSelectionToText();
    } finally {
      setConvertingInk(false);
    }
  }, [convertingInk]);

  // A text box being sized renders no visible geometry yet — draw a
  // dashed outline so the drag has live feedback.
  const sizing = drawingRef.current ? elements[drawingRef.current.id] : undefined;
  const textPreview = sizing?.type === 'text' ? sizing : null;

  // Live connector wire: bezier from the pending source's border to the
  // cursor (or, when hovering a valid target, to that element's border).
  const connectPreview = useMemo(() => {
    if (tool !== 'connector' || !pendingFrom) return null;
    const fromEl = elements[pendingFrom];
    if (!fromEl) return null;
    const targetEl = connectTarget ? elements[connectTarget] : undefined;
    const fromB = elementBounds(fromEl);
    const fromCenter = { x: fromB.x + fromB.width / 2, y: fromB.y + fromB.height / 2 };
    const endCenter = targetEl
      ? (() => {
          const tb = elementBounds(targetEl);
          return { x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 };
        })()
      : connectCursor;
    if (!endCenter) return null;
    const start = anchorToward(fromEl, endCenter);
    const end = targetEl ? anchorToward(targetEl, fromCenter) : endCenter;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const reach = Math.min(140, Math.max(40, Math.hypot(dx, dy) * 0.4));
    const horizontal = Math.abs(dx) >= Math.abs(dy);
    const c1 = horizontal
      ? { x: start.x + Math.sign(dx || 1) * reach, y: start.y }
      : { x: start.x, y: start.y + Math.sign(dy || 1) * reach };
    const c2 = horizontal
      ? { x: end.x - Math.sign(dx || 1) * reach, y: end.y }
      : { x: end.x, y: end.y - Math.sign(dy || 1) * reach };
    return {
      points: [start.x, start.y, c1.x, c1.y, c2.x, c2.y, end.x, end.y],
      source: fromB,
      target: targetEl ? elementBounds(targetEl) : null,
    };
  }, [tool, pendingFrom, connectTarget, connectCursor, elements]);

  const cursorClass = isPanTool ? 'cursor-grab active:cursor-grabbing' : '';
  // Elements only capture pointer events for tools that target them —
  // otherwise (pencil/brush/shapes/…) strokes must start on top of
  // existing elements without being swallowed.
  const elementsInteractive =
    tool === 'select' || tool === 'eraser' || tool === 'connector' || tool === 'brush';

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 overflow-hidden bg-canvas ${cursorClass}`}
      style={isPanTool ? undefined : { cursor: cursorForTool(tool) }}
    >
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
        onDblClick={handleStageDblClick}
      >
        {gridVisible && (
          <GridLayer viewport={viewport} width={size.width} height={size.height}
            color={gridColor} />
        )}

        <Layer listening={elementsInteractive}>
          {connectors.map((connector) => (
            <ConnectorRenderer key={connector.id} connector={connector}
              from={connector.data.from ? elements[connector.data.from] : undefined}
              to={connector.data.to ? elements[connector.data.to] : undefined}
              onPointerDown={handleElementPointerDown} />
          ))}
          {visibleElements.map((el) =>
            // Plain text hides while its overlay editor is open (the overlay
            // is transparent, so both would show at once).
            el.id === editingId && el.type === 'text' ? null : (
              <ElementRenderer key={el.id} element={el} handlers={handlers}
                draggable={tool === 'select' && !readOnly}
                dimmed={eraseIds.has(el.id)} />
            ),
          )}
        </Layer>

        <FlowSimulationLayer />

        <FadingInkLayer ref={fadeInkRef} />

        <Layer listening={tool === 'select'}>
          {connectPreview && (
            <>
              <Rect x={connectPreview.source.x} y={connectPreview.source.y}
                width={connectPreview.source.width} height={connectPreview.source.height}
                stroke={accentColor} strokeWidth={1.5 / viewport.scale} cornerRadius={6}
                dash={[6, 4]} listening={false} />
              {connectPreview.target && (
                <Rect x={connectPreview.target.x} y={connectPreview.target.y}
                  width={connectPreview.target.width} height={connectPreview.target.height}
                  stroke={accentColor} fill={accentColor} opacity={0.12}
                  strokeWidth={2 / viewport.scale} cornerRadius={6} listening={false} />
              )}
              <Arrow bezier points={connectPreview.points} stroke={accentColor} fill={accentColor}
                strokeWidth={2 / viewport.scale} dash={[8, 6]} pointerLength={10} pointerWidth={9}
                opacity={0.9} listening={false} />
            </>
          )}
          {marquee && (
            <>
              <Rect x={marquee.x} y={marquee.y} width={marquee.width} height={marquee.height}
                fill={accentColor} opacity={0.08} listening={false} />
              <Rect x={marquee.x} y={marquee.y} width={marquee.width} height={marquee.height}
                stroke={accentColor} strokeWidth={1 / viewport.scale} listening={false} />
            </>
          )}
          {textPreview && (
            <Rect x={textPreview.x} y={textPreview.y}
              width={textPreview.width} height={textPreview.height}
              stroke={accentColor} dash={[6, 4]} strokeWidth={1 / viewport.scale}
              listening={false} />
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
              rotateEnabled flipEnabled={false}
              anchorSize={10} anchorCornerRadius={5} anchorStrokeWidth={1.5}
              borderStroke={accentColor} anchorStroke={accentColor} anchorFill="#ffffff"
              borderStrokeWidth={1.5} rotateAnchorOffset={28}
              rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
              rotationSnapTolerance={6}
              // Built-in cursor for the rotate handle; Konva resets it on
              // mouseout, so it never leaks into normal canvas use.
              rotateAnchorCursor={ROTATE_CURSOR}
              ignoreStroke padding={5}
              anchorStyleFunc={(anchor) => {
                // Grab target is much larger than the visible handle, so
                // resizing doesn't demand pixel-perfect aim.
                anchor.hitFunc((ctx, shape) => {
                  const pad = 8;
                  ctx.beginPath();
                  ctx.rect(-pad, -pad, shape.width() + pad * 2, shape.height() + pad * 2);
                  ctx.closePath();
                  ctx.fillStrokeShape(shape);
                });
              }} />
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

      {!readOnly && tool === 'select' && inkSelected && (
        <button type="button" onClick={handleConvertInk} disabled={convertingInk}
          className="glass absolute left-1/2 top-4 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs
            font-medium transition-opacity hover:opacity-80 disabled:opacity-60">
          {convertingInk ? 'Converting handwriting…' : 'Convert handwriting to text'}
        </button>
      )}
    </div>
  );
}
