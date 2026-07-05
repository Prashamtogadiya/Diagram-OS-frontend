/**
 * Handwriting → text conversion for pencil strokes.
 *
 * Recognition is stroke-based (not pixel OCR): the selected `draw`
 * elements are sent as ordered ink traces to Google's Input Tools
 * handwriting endpoint — the same engine behind Google's handwriting
 * keyboards. Stroke order + direction make it far more tolerant of messy
 * writing than image OCR, it needs no API key, and the request is a
 * single small JSON POST. Requires network; callers surface a toast when
 * offline or blocked.
 *
 * The recognized word replaces the strokes with a `text` element that
 * keeps the ink's position, size (font scaled to the ink bbox) and color.
 */
import { toast } from 'sonner';
import { DEFAULT_STYLE, TEXT_PADDING } from '@/constants/canvas';
import type { CanvasElement } from '@/types/element';
import { useCanvasStore } from '../store/canvasStore';
import { createText } from './elementFactory';

const ENDPOINT = 'https://inputtools.google.com/request?itc=en-t-i0-handwrit&app=diagramos';
const TIMEOUT_MS = 8000;

/** One ink trace: [xs, ys, ts] as the endpoint expects. */
type InkStroke = [number[], number[], number[]];

interface InkRequest {
  strokes: InkStroke[];
  width: number;
  height: number;
}

/** Call the recognizer; resolves to candidate strings (best first). */
const recognizeInk = async ({ strokes, width, height }: InkRequest): Promise<string[]> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        options: 'enable_pre_space',
        requests: [{
          writing_guide: { writing_area_width: Math.ceil(width), writing_area_height: Math.ceil(height) },
          pre_context: '',
          max_num_results: 5,
          max_completions: 0,
          language: 'en',
          ink: strokes,
        }],
      }),
    });
    if (!res.ok) throw new Error(`recognizer HTTP ${res.status}`);
    const data: unknown = await res.json();
    // Shape: ["SUCCESS", [["instance_id", ["best", "alt", …], …]]]
    if (!Array.isArray(data) || data[0] !== 'SUCCESS') throw new Error('recognizer refused request');
    const candidates = (data as [string, [string, string[]][]])[1]?.[0]?.[1];
    return Array.isArray(candidates) ? candidates.filter((c) => typeof c === 'string' && c.trim()) : [];
  } finally {
    clearTimeout(timer);
  }
};

/** Text width in px for the Inter font Konva renders with. */
const measureText = (text: string, fontSize: number): number => {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return text.length * fontSize * 0.6;
  ctx.font = `${fontSize}px Inter, sans-serif`;
  return ctx.measureText(text).width;
};

export type ConvertOutcome = 'converted' | 'no-strokes' | 'unrecognized' | 'failed';

/**
 * Convert the currently selected pencil strokes into a text element.
 * Reads/writes the canvas store directly; shows result toasts itself.
 */
export const convertSelectionToText = async (): Promise<ConvertOutcome> => {
  const state = useCanvasStore.getState();
  const inkEls = state.selectedIds
    .map((id) => state.elements[id])
    .filter((el): el is CanvasElement => Boolean(el) && el.type === 'draw' && !el.locked)
    // zIndex is creation order — the order the strokes were written in,
    // which the recognizer relies on.
    .sort((a, b) => a.zIndex - b.zIndex);

  if (inkEls.length === 0) {
    toast.info('Select pencil strokes first, then convert.');
    return 'no-strokes';
  }

  // Absolute-space bbox of all ink.
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of inkEls) {
    const pts = el.data.points ?? [];
    for (let i = 0; i + 1 < pts.length; i += 2) {
      minX = Math.min(minX, el.x + pts[i]);
      maxX = Math.max(maxX, el.x + pts[i]);
      minY = Math.min(minY, el.y + pts[i + 1]);
      maxY = Math.max(maxY, el.y + pts[i + 1]);
    }
  }
  if (!Number.isFinite(minX)) return 'no-strokes';
  const bboxW = Math.max(1, maxX - minX);
  const bboxH = Math.max(1, maxY - minY);

  // Normalize coords so the writing area lands in the size range the
  // engine sees from real handwriting inputs, whatever the canvas zoom.
  const k = Math.min(256 / bboxH, 2000 / bboxW);

  // Pointer timestamps aren't stored; synthesize a plausible pen rhythm
  // (16ms per point, 120ms pen lift between strokes).
  let t = 0;
  const strokes: InkStroke[] = inkEls.map((el) => {
    const pts = el.data.points ?? [];
    const xs: number[] = [];
    const ys: number[] = [];
    const ts: number[] = [];
    for (let i = 0; i + 1 < pts.length; i += 2) {
      xs.push(Math.round((el.x + pts[i] - minX) * k));
      ys.push(Math.round((el.y + pts[i + 1] - minY) * k));
      ts.push(t);
      t += 16;
    }
    t += 120;
    return [xs, ys, ts];
  });

  let candidates: string[];
  try {
    candidates = await recognizeInk({ strokes, width: bboxW * k, height: bboxH * k });
  } catch {
    toast.error('Handwriting recognition needs an internet connection.');
    return 'failed';
  }

  const text = candidates[0]?.trim();
  if (!text) {
    toast.error("Couldn't read that — try converting one word at a time.");
    return 'unrecognized';
  }

  // Same visual size: font scaled to the ink height, same color, same spot.
  const fontSize = Math.min(160, Math.max(12, Math.round(bboxH * 0.85)));
  const color = inkEls[0].style.stroke;
  const textEl: CanvasElement = {
    ...createText(minX - TEXT_PADDING, minY - TEXT_PADDING),
    width: Math.ceil(measureText(text, fontSize) + fontSize * 0.25 + TEXT_PADDING * 2),
    height: Math.ceil(fontSize * 1.3 + TEXT_PADDING * 2),
    style: { ...DEFAULT_STYLE, stroke: color, fill: 'transparent', fontSize },
    data: { text },
  };

  // One history entry: undo restores the handwriting in a single step.
  const store = useCanvasStore.getState();
  store.commitHistory();
  store.deleteElements(inkEls.map((el) => el.id), { skipHistory: true });
  store.upsertElements([textEl], { skipHistory: true });
  store.setSelection([textEl.id]);
  return 'converted';
};
