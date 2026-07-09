/**
 * Element construction — the single place new canvas elements are born,
 * so defaults stay consistent across toolbar, library and paste flows.
 */
import { nanoid } from '@/lib/utils';
import { DEFAULT_STYLE, STICKY_COLORS } from '@/constants/canvas';
import { libraryItem } from '@/constants/library';
import type { CanvasElement, ConnectorKind, ElementType } from '@/types/element';
import type { Tool } from '../store/canvasStore';

let zCounter = 1;
export const nextZ = (): number => zCounter++;
export const seedZ = (elements: CanvasElement[]): void => {
  zCounter = Math.max(0, ...elements.map((el) => el.zIndex)) + 1;
};

const base = (type: ElementType, x: number, y: number): CanvasElement => ({
  id: nanoid(),
  type,
  x,
  y,
  width: 0,
  height: 0,
  rotation: 0,
  zIndex: nextZ(),
  opacity: 1,
  locked: false,
  style: { ...DEFAULT_STYLE },
  data: {},
});

interface DrawPreset {
  stroke: string;
  strokeWidth: number;
}

/**
 * Map a drawing tool to the element it creates while dragging.
 * `preset` carries the user's pencil/highlighter color and weight.
 * (The brush is a paint tool — it recolors existing elements and
 * creates nothing, so it has no case here.)
 */
export const shapeForTool = (tool: Tool, x: number, y: number, preset: DrawPreset): CanvasElement | null => {
  switch (tool) {
    case 'rect':
    case 'ellipse':
    case 'diamond':
    case 'triangle':
      return base(tool, x, y);
    case 'line':
    case 'arrow':
      return { ...base(tool, x, y), data: { points: [0, 0, 0, 0] } };
    // Flowchart nodes: drag-to-size shapes carrying an editable label.
    case 'flow-process':
    case 'flow-decision':
    case 'flow-terminator':
    case 'flow-io':
      return {
        ...base(tool, x, y),
        style: { ...DEFAULT_STYLE, fontFamily: 'Inter', fontSize: 14 },
        data: { text: '' },
      };
    case 'pencil':
      return {
        ...base('draw', x, y),
        style: { ...DEFAULT_STYLE, stroke: preset.stroke, strokeWidth: preset.strokeWidth },
        data: { points: [0, 0] },
      };
    case 'highlighter':
      return {
        ...base('draw', x, y),
        opacity: 0.4,
        style: {
          ...DEFAULT_STYLE,
          stroke: preset.stroke,
          strokeWidth: Math.max(10, preset.strokeWidth * 3),
        },
        data: { points: [0, 0] },
      };
    default:
      return null;
  }
};

export const createText = (x: number, y: number): CanvasElement => ({
  ...base('text', x, y),
  width: 200,
  height: 36,
  style: { ...DEFAULT_STYLE, stroke: 'transparent' },
  data: { text: '' },
});

export const createSticky = (x: number, y: number): CanvasElement => ({
  ...base('sticky', x, y),
  width: 180,
  height: 180,
  style: {
    ...DEFAULT_STYLE,
    fill: STICKY_COLORS[Math.floor(Math.random() * STICKY_COLORS.length)],
    stroke: 'transparent',
    fontSize: 14,
  },
  data: { text: '' },
});

export const createFrame = (x: number, y: number, index: number): CanvasElement => ({
  ...base('frame', x, y),
  width: 800,
  height: 500,
  zIndex: -1000 + index, // frames sit behind content
  style: { ...DEFAULT_STYLE, stroke: '#94a3b8', fill: 'transparent', strokeWidth: 1.5 },
  data: { label: `Frame ${index}` },
});

export const createCodeBlock = (x: number, y: number): CanvasElement => ({
  ...base('code', x, y),
  width: 420,
  height: 220,
  style: { ...DEFAULT_STYLE, fontSize: 13, stroke: '#334155' },
  data: { language: 'typescript', text: '// code here' },
});

export const createImage = (x: number, y: number, src: string, width: number, height: number): CanvasElement => ({
  ...base('image', x, y),
  width,
  height,
  data: { src },
});

export const createNode = (x: number, y: number, iconKey: string): CanvasElement => {
  const item = libraryItem(iconKey);
  return {
    ...base('node', x, y),
    width: 150,
    height: 90,
    style: { ...DEFAULT_STYLE, stroke: item?.color ?? '#6366f1', fill: 'transparent' },
    data: { iconKey, label: item?.label ?? iconKey },
  };
};

export const createTable = (x: number, y: number): CanvasElement => ({
  ...base('table', x, y),
  width: 240,
  height: 160,
  style: { ...DEFAULT_STYLE, stroke: '#8b5cf6' },
  data: {
    tableName: 'users',
    columns: [
      { name: 'id', type: 'uuid', isPrimary: true, isForeign: false, isIndexed: true },
      { name: 'email', type: 'varchar', isPrimary: false, isForeign: false, isIndexed: true },
      { name: 'created_at', type: 'timestamp', isPrimary: false, isForeign: false, isIndexed: false },
    ],
  },
});

export const createConnector = (from: string, to: string, kind: ConnectorKind = 'http'): CanvasElement => ({
  ...base('connector', 0, 0),
  style: { ...DEFAULT_STYLE, strokeWidth: 2 },
  data: { from, to, kind, animated: false },
});

/** Swimlane: a titled background container split into vertical lanes. */
export const createSwimlane = (x: number, y: number, index: number): CanvasElement => ({
  ...base('swimlane', x, y),
  width: 900,
  height: 520,
  zIndex: -1000 + index, // sits behind content, like frames
  style: { ...DEFAULT_STYLE, stroke: '#94a3b8', fill: 'transparent', strokeWidth: 1.5, cornerRadius: 10 },
  data: { label: `Swimlane ${index}`, lanes: 3, text: '' },
});
