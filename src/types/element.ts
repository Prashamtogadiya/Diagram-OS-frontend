/**
 * Canvas element model — the single source of truth for what a shape is.
 * Mirrored by the backend envelope (`style`/`data` are opaque there).
 */

export type ElementType =
  | 'rect'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'line'
  | 'arrow'
  | 'draw'
  | 'text'
  | 'sticky'
  | 'frame'
  | 'image'
  | 'code'
  | 'node'
  | 'table'
  | 'connector'
  // Flowchart mode — semantic process-diagram shapes.
  | 'flow-process'
  | 'flow-decision'
  | 'flow-terminator'
  | 'flow-io'
  | 'swimlane';

/** Visual styling shared by all element types. */
export interface ElementStyle {
  stroke: string;
  fill: string;
  strokeWidth: number;
  strokeStyle: 'solid' | 'dashed' | 'dotted';
  fontSize: number;
  /** Text font family (text/sticky). Defaults to Inter when absent. */
  fontFamily?: string;
  /** Text horizontal alignment (text/sticky). Defaults to center. */
  align?: 'left' | 'center' | 'right';
  cornerRadius: number;
}

/** Semantic protocol carried by a connector. */
export type ConnectorKind =
  | 'http'
  | 'https'
  | 'websocket'
  | 'tcp'
  | 'udp'
  | 'kafka'
  | 'redis'
  | 'cron'
  | 'graphql'
  | 'grpc'
  | 'queue'
  | 'db';

/** ER-table column definition used by the database designer. */
export interface TableColumn {
  name: string;
  type: string;
  isPrimary: boolean;
  isForeign: boolean;
  isIndexed: boolean;
}

/**
 * Type-specific payload. Which fields apply depends on `type`:
 * - draw/line/arrow: `points` (flat x,y list, element-relative)
 * - text/sticky/code/frame/node: `text` / `label`
 * - code: `language`
 * - image: `src`
 * - node: `iconKey` (library id), `label` (heading), `badge` (glyph override)
 * - table: `tableName`, `columns`
 * - connector: `from`, `to` (element ids), `kind`, `animated`
 * - frame: `notes` (presenter notes)
 * - flow-* nodes: `text` (label)
 * - swimlane: `label` (title), `lanes` (column count)
 */
export interface ElementData {
  points?: number[];
  text?: string;
  label?: string;
  language?: string;
  src?: string;
  iconKey?: string;
  /** Node glyph override (defaults to the library item's badge). */
  badge?: string;
  tableName?: string;
  columns?: TableColumn[];
  from?: string;
  to?: string;
  kind?: ConnectorKind;
  animated?: boolean;
  notes?: string;
  /** Swimlane vertical-lane count. */
  lanes?: number;
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  opacity: number;
  locked: boolean;
  groupId?: string;
  style: ElementStyle;
  data: ElementData;
}

/** Camera state of the infinite canvas. */
export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

/** A collaborator present on the board (from socket presence). */
export interface Collaborator {
  userId: string;
  name: string;
  color: string;
  socketId: string;
  cursor?: { x: number; y: number };
}
