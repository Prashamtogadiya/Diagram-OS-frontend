/**
 * Renders a single canvas element as Konva nodes. Memoized — an element
 * only re-renders when its own object reference changes, which is what
 * keeps large boards fast.
 */
import { memo } from 'react';
import { Rect, Ellipse, Line, Arrow, Text, Group, Image as KonvaImage } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { libraryItem } from '@/constants/library';
import { TEXT_PADDING } from '@/constants/canvas';
import { useImage } from './useImage';
import type { CanvasElement } from '@/types/element';

export interface ElementHandlers {
  onPointerDown: (el: CanvasElement, e: KonvaEventObject<PointerEvent>) => void;
  onDblClick: (el: CanvasElement) => void;
  onDragStart: (el: CanvasElement) => void;
  onDragMove: (el: CanvasElement, node: Konva.Node) => void;
  onDragEnd: (el: CanvasElement, node: Konva.Node) => void;
}

interface Props {
  element: CanvasElement;
  draggable: boolean;
  handlers: ElementHandlers;
  /** Eraser preview: element is marked for deletion, render it faded. */
  dimmed?: boolean;
}

export const dashFor = (style: CanvasElement['style']): number[] | undefined =>
  style.strokeStyle === 'dashed' ? [10, 6] : style.strokeStyle === 'dotted' ? [2, 5] : undefined;

/** Konva props shared by every element type. */
const commonProps = (el: CanvasElement, draggable: boolean, handlers: ElementHandlers, dimmed = false) => ({
  id: el.id,
  x: el.x,
  y: el.y,
  rotation: el.rotation,
  opacity: dimmed ? el.opacity * 0.3 : el.opacity,
  draggable: draggable && !el.locked,
  perfectDrawEnabled: false,
  onPointerDown: (e: KonvaEventObject<PointerEvent>) => handlers.onPointerDown(el, e),
  onDblClick: () => handlers.onDblClick(el),
  onDblTap: () => handlers.onDblClick(el),
  onDragStart: () => handlers.onDragStart(el),
  onDragMove: (e: KonvaEventObject<DragEvent>) => handlers.onDragMove(el, e.target),
  onDragEnd: (e: KonvaEventObject<DragEvent>) => handlers.onDragEnd(el, e.target),
});

const ImageElement = ({ element, draggable, handlers, dimmed }: Props) => {
  const image = useImage(element.data.src);
  const { style } = element;
  // Before the image loads, show a fixed placeholder outline; once loaded,
  // the border follows the same stroke/width/line-style fields shapes use.
  const stroke = image ? (style.stroke === 'transparent' ? undefined : style.stroke) : '#94a3b8';
  const dash = image ? dashFor(style) : [6, 4];
  return (
    <KonvaImage
      {...commonProps(element, draggable, handlers, dimmed)}
      image={image ?? undefined}
      width={element.width}
      height={element.height}
      cornerRadius={element.style.cornerRadius}
      stroke={stroke}
      strokeWidth={image ? style.strokeWidth : 1.5}
      dash={dash}
    />
  );
};

const ROW_HEIGHT = 26;
const TABLE_HEADER = 32;

function ElementRendererInner({ element: el, draggable, handlers, dimmed }: Props) {
  const { style } = el;
  const common = commonProps(el, draggable, handlers, dimmed);
  const stroke = style.stroke;
  const fill = style.fill === 'transparent' ? undefined : style.fill;
  // Zero-alpha fill instead of none: Konva only hit-tests filled area when
  // a fill exists, so hollow shapes stay selectable by their interior.
  const hitFill = fill ?? 'rgba(0,0,0,0)';
  const dash = dashFor(style);

  switch (el.type) {
    case 'rect':
      return (
        <Rect {...common} width={el.width} height={el.height} stroke={stroke} fill={hitFill}
          strokeWidth={style.strokeWidth} dash={dash} cornerRadius={style.cornerRadius} />
      );

    case 'ellipse':
      return (
        <Ellipse {...common} offsetX={-el.width / 2} offsetY={-el.height / 2}
          radiusX={Math.abs(el.width / 2)} radiusY={Math.abs(el.height / 2)}
          stroke={stroke} fill={hitFill} strokeWidth={style.strokeWidth} dash={dash} />
      );

    case 'diamond':
      return (
        <Line {...common} closed stroke={stroke} fill={hitFill} strokeWidth={style.strokeWidth} dash={dash}
          points={[el.width / 2, 0, el.width, el.height / 2, el.width / 2, el.height, 0, el.height / 2]} />
      );

    case 'triangle':
      return (
        <Line {...common} closed stroke={stroke} fill={hitFill} strokeWidth={style.strokeWidth} dash={dash}
          points={[el.width / 2, 0, el.width, el.height, 0, el.height]} />
      );

    case 'line':
      return (
        <Line {...common} points={el.data.points ?? []} stroke={stroke}
          strokeWidth={style.strokeWidth} dash={dash} hitStrokeWidth={12} lineCap="round" />
      );

    case 'arrow': {
      const pts = el.data.points ?? [];
      // Two-point arrows render as an n8n-style bezier S-curve: control
      // handles extend along the dominant axis, depth adapts to length.
      if (pts.length === 4) {
        const [x1, y1, x2, y2] = pts;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const reach = Math.min(120, Math.max(24, Math.hypot(dx, dy) * 0.35));
        const horizontal = Math.abs(dx) >= Math.abs(dy);
        const c1 = horizontal
          ? [x1 + Math.sign(dx || 1) * reach, y1]
          : [x1, y1 + Math.sign(dy || 1) * reach];
        const c2 = horizontal
          ? [x2 - Math.sign(dx || 1) * reach, y2]
          : [x2, y2 - Math.sign(dy || 1) * reach];
        return (
          <Arrow {...common} bezier points={[x1, y1, c1[0], c1[1], c2[0], c2[1], x2, y2]}
            stroke={stroke} fill={stroke} strokeWidth={style.strokeWidth} dash={dash}
            hitStrokeWidth={12} pointerLength={10} pointerWidth={10} lineCap="round" />
        );
      }
      return (
        <Arrow {...common} points={pts} stroke={stroke} fill={stroke}
          strokeWidth={style.strokeWidth} dash={dash} hitStrokeWidth={12}
          pointerLength={10} pointerWidth={10} lineCap="round" />
      );
    }

    case 'draw':
      return (
        <Line {...common} points={el.data.points ?? []} stroke={stroke} dash={dash}
          strokeWidth={style.strokeWidth} lineCap="round" lineJoin="round"
          tension={0.4} hitStrokeWidth={12} globalCompositeOperation="source-over" />
      );

    case 'text': {
      const textFill = stroke === 'transparent' ? '#64748b' : stroke;
      const boxWidth = Math.max(el.width, 40);
      const boxHeight = Math.max(el.height, 36);
      // Fill turns a bare label into a chip: background + border share the
      // text color, border style/width/dash follow the same style fields
      // shapes use. No fill → legacy borderless label, unchanged sizing.
      return (
        <Group {...common}>
          {fill && (
            <Rect width={boxWidth} height={boxHeight} fill={fill} stroke={stroke}
              strokeWidth={style.strokeWidth} dash={dash} cornerRadius={6} />
          )}
          <Text text={el.data.text || 'Text'} fontSize={style.fontSize}
            fontFamily={style.fontFamily || 'Kalam'} align={style.align ?? 'center'}
            verticalAlign={fill ? 'middle' : 'top'}
            fill={textFill} width={boxWidth} height={fill ? boxHeight : undefined}
            padding={TEXT_PADDING} lineHeight={1.25} />
        </Group>
      );
    }

    case 'sticky':
      return (
        <Group {...common}>
          <Rect width={el.width} height={el.height} fill={style.fill}
            stroke={stroke === 'transparent' ? undefined : stroke} strokeWidth={style.strokeWidth} dash={dash}
            cornerRadius={6}
            shadowForStrokeEnabled={false} perfectDrawEnabled={false} shadowColor="black" shadowBlur={12} shadowOpacity={0.18} shadowOffsetY={4} />
          <Text text={el.data.text || 'Double-click to edit'} fontSize={style.fontSize}
            fontFamily={style.fontFamily || 'Kalam'} align={style.align ?? 'center'}
            fill="#1e293b" width={el.width - 20} height={el.height - 20}
            x={10} y={10} wrap="word" />
        </Group>
      );

    case 'frame':
      return (
        <Group {...common}>
          <Text text={el.data.label ?? 'Frame'} fontSize={12} fontFamily="Inter"
            fill="#94a3b8" y={-20} />
          <Rect width={el.width} height={el.height} stroke={stroke} dash={dash}
            strokeWidth={style.strokeWidth} cornerRadius={style.cornerRadius}
            fill={fill ?? 'rgba(148,163,184,0.04)'} />
        </Group>
      );

    case 'image':
      return <ImageElement element={el} draggable={draggable} handlers={handlers} dimmed={dimmed} />;

    case 'code':
      // Body wraps within the inner width and truncates (ellipsis) to the
      // card height, so long lines / tall code never spill outside.
      return (
        <Group {...common}>
          <Rect width={el.width} height={el.height} fill="#0f172a" cornerRadius={10}
            stroke={stroke === 'transparent' ? '#334155' : stroke} strokeWidth={Math.max(1, style.strokeWidth - 1)} dash={dash}
            shadowForStrokeEnabled={false} perfectDrawEnabled={false} shadowColor="black" shadowBlur={16}
            shadowOpacity={0.25} shadowOffsetY={6} />
          <Rect width={el.width} height={30} fill="#1e293b" cornerRadius={[10, 10, 0, 0]} />
          {[0, 1, 2].map((i) => (
            <Ellipse key={i} x={16 + i * 16} y={15} radiusX={4.5} radiusY={4.5}
              fill={['#f87171', '#fbbf24', '#34d399'][i]} />
          ))}
          <Text text={el.data.language ?? 'code'} fontSize={11} fontFamily="JetBrains Mono"
            fill="#94a3b8" x={el.width - 90} y={10} width={80} align="right" wrap="none" ellipsis />
          <Text text={el.data.text ?? ''} fontSize={style.fontSize} fontFamily="JetBrains Mono"
            fill="#e2e8f0" x={14} y={42} width={el.width - 28} height={el.height - 54}
            wrap="word" ellipsis lineHeight={1.5} />
        </Group>
      );

    case 'node': {
      const item = libraryItem(el.data.iconKey ?? '');
      // Accent follows the editable stroke color (seeded from the library
      // item at creation), so recoloring in the style panel takes effect.
      const color = stroke && stroke !== 'transparent' ? stroke : (item?.color ?? '#6366f1');
      const badge = el.data.badge ?? item?.badge ?? '?';
      const label = el.data.label ?? item?.label ?? '';
      // Typography follows the card size (base design: 150×90 → 20/12px),
      // so resizing an S3/api/db node scales its badge and label with it.
      const unit = Math.min(el.width, el.height);
      const badgeSize = Math.max(12, unit * 0.22);
      const labelSize = Math.max(9, unit * 0.13);
      return (
        <Group {...common}>
          <Rect width={el.width} height={el.height} fill={fill ?? `${color}14`} stroke={color}
            strokeWidth={style.strokeWidth} dash={dash} cornerRadius={12}
            shadowForStrokeEnabled={false} perfectDrawEnabled={false} shadowColor={color} shadowBlur={10} shadowOpacity={0.15} />
          <Text text={badge} fontSize={badgeSize} fontFamily="JetBrains Mono"
            fontStyle="bold" fill={color} width={el.width - 12} x={6} align="center" wrap="none" ellipsis
            y={el.height / 2 - badgeSize - 4} />
          <Text text={label} fontSize={labelSize} fontFamily="Inter"
            fill={color} width={el.width - 12} x={6} align="center" wrap="word" ellipsis
            height={Math.max(labelSize, el.height / 2 - 8)}
            y={el.height / 2 + 6} />
        </Group>
      );
    }

    case 'table': {
      const columns = el.data.columns ?? [];
      const height = TABLE_HEADER + columns.length * ROW_HEIGHT;
      return (
        <Group {...common}>
          <Rect width={el.width} height={height} fill={fill ?? '#faf9ff'} stroke={stroke}
            strokeWidth={style.strokeWidth} dash={dash} cornerRadius={10} shadowForStrokeEnabled={false} perfectDrawEnabled={false} shadowColor="black" shadowBlur={14}
            shadowOpacity={0.12} shadowOffsetY={4} />
          <Rect width={el.width} height={TABLE_HEADER} fill={stroke} cornerRadius={[10, 10, 0, 0]} />
          <Text text={el.data.tableName ?? 'table'} fontSize={13} fontFamily="JetBrains Mono"
            fontStyle="bold" fill="white" x={12} y={9} />
          {columns.map((col, i) => (
            <Group key={col.name + i} y={TABLE_HEADER + i * ROW_HEIGHT}>
              {i > 0 && <Line points={[0, 0, el.width, 0]} stroke="#e2e8f0" strokeWidth={1} />}
              <Text text={`${col.isPrimary ? '🔑 ' : col.isForeign ? '🔗 ' : ''}${col.name}`}
                fontSize={12} fontFamily="JetBrains Mono" fill="#334155" x={12} y={7} />
              <Text text={col.type + (col.isIndexed && !col.isPrimary ? ' •idx' : '')} fontSize={11}
                fontFamily="JetBrains Mono" fill="#94a3b8" x={el.width - 110} y={8} width={100} align="right" />
            </Group>
          ))}
        </Group>
      );
    }

    // ── Flowchart nodes ──────────────────────────────────────────────
    // All carry a centered, editable label (el.data.text). Label color
    // follows the stroke; a hollow shape falls back to a readable slate.
    case 'flow-process':
    case 'flow-decision':
    case 'flow-terminator':
    case 'flow-io': {
      const labelFill = stroke === 'transparent' ? '#334155' : stroke;
      const text = (
        <Text text={el.data.text || flowPlaceholder(el.type)} fontSize={style.fontSize}
          fontFamily={style.fontFamily || 'Inter'} fill={labelFill} align="center" verticalAlign="middle"
          width={el.width} height={el.height} padding={8} wrap="word" ellipsis listening={false} />
      );
      if (el.type === 'flow-process') {
        return (
          <Group {...common}>
            <Rect width={el.width} height={el.height} fill={hitFill} stroke={stroke}
              strokeWidth={style.strokeWidth} dash={dash} cornerRadius={12} />
            {text}
          </Group>
        );
      }
      if (el.type === 'flow-terminator') {
        return (
          <Group {...common}>
            <Rect width={el.width} height={el.height} fill={hitFill} stroke={stroke}
              strokeWidth={style.strokeWidth} dash={dash} cornerRadius={Math.abs(el.height) / 2} />
            {text}
          </Group>
        );
      }
      if (el.type === 'flow-decision') {
        return (
          <Group {...common}>
            <Line closed fill={hitFill} stroke={stroke} strokeWidth={style.strokeWidth} dash={dash}
              points={[el.width / 2, 0, el.width, el.height / 2, el.width / 2, el.height, 0, el.height / 2]} />
            {text}
          </Group>
        );
      }
      // flow-io: parallelogram (skew a fraction of the width).
      const skew = Math.min(Math.abs(el.width) * 0.2, 28);
      return (
        <Group {...common}>
          <Line closed fill={hitFill} stroke={stroke} strokeWidth={style.strokeWidth} dash={dash}
            points={[skew, 0, el.width, 0, el.width - skew, el.height, 0, el.height]} />
          {text}
        </Group>
      );
    }

    case 'swimlane': {
      const lanes = Math.max(1, Math.min(12, el.data.lanes ?? 3));
      const laneW = el.width / lanes;
      const HEADER = 34;
      const radius = style.cornerRadius;
      return (
        <Group {...common}>
          <Rect width={el.width} height={el.height} stroke={stroke} dash={dash}
            strokeWidth={style.strokeWidth} cornerRadius={radius} fill={fill ?? 'rgba(148,163,184,0.05)'} />
          {Array.from({ length: lanes - 1 }).map((_, i) => (
            <Line key={i} points={[laneW * (i + 1), 0, laneW * (i + 1), el.height]}
              stroke={stroke} strokeWidth={1} dash={[4, 4]} opacity={0.5} listening={false} />
          ))}
          <Rect width={el.width} height={HEADER} fill={stroke === 'transparent' ? '#94a3b8' : stroke}
            cornerRadius={[radius, radius, 0, 0]} opacity={0.9} />
          <Text text={el.data.label ?? 'Swimlane'} fontSize={13} fontFamily="Inter" fontStyle="bold"
            fill="white" x={12} y={9} listening={false} />
        </Group>
      );
    }

    case 'connector':
      return null; // rendered by ConnectorRenderer (needs endpoint lookup)
  }
}

/** Placeholder label shown for an empty flowchart node. */
const flowPlaceholder = (type: CanvasElement['type']): string =>
  type === 'flow-decision' ? 'Decision?'
  : type === 'flow-terminator' ? 'Start'
  : type === 'flow-io' ? 'Input / Output'
  : 'Process';

export const ElementRenderer = memo(ElementRendererInner);
