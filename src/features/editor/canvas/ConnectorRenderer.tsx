/**
 * Smart connector: an arrow routed between two elements' border anchors
 * with a protocol label and optional animated request-flow dashes.
 */
import { memo, useEffect, useRef } from 'react';
import { Arrow, Group, Rect, Text } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { CONNECTOR_KINDS } from '@/constants/library';
import { connectorGeometry } from '../utils/geometry';
import { dashFor } from './ElementRenderer';
import type { CanvasElement } from '@/types/element';

interface Props {
  connector: CanvasElement;
  from: CanvasElement | undefined;
  to: CanvasElement | undefined;
  onPointerDown: (el: CanvasElement, e: KonvaEventObject<PointerEvent>) => void;
}

const kindMeta = (kind: string | undefined) =>
  CONNECTOR_KINDS.find((k) => k.kind === kind) ?? CONNECTOR_KINDS[0];

function ConnectorRendererInner({ connector, from, to, onPointerDown }: Props) {
  const arrowRef = useRef<Konva.Arrow>(null);

  // Animated request flow: march the dash offset each frame while enabled.
  useEffect(() => {
    if (!connector.data.animated || !arrowRef.current) return;
    const arrow = arrowRef.current;
    let raf = 0;
    let offset = 0;
    const tick = (): void => {
      offset = (offset + 0.8) % 24;
      arrow.dashOffset(-offset);
      arrow.getLayer()?.batchDraw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [connector.data.animated]);

  if (!from || !to) return null;

  // n8n-style routing: a cubic bezier whose control handles extend along
  // the dominant axis, giving a smooth S-curve instead of a straight line.
  const { start, c1, c2, end } = connectorGeometry(from, to);

  const meta = kindMeta(connector.data.kind);
  // A custom label overrides the protocol name on the pill.
  const label = connector.data.label?.trim() || meta.label;

  // Label sits on the true curve midpoint: B(0.5) = (P0 + 3C1 + 3C2 + P3) / 8.
  const midX = (start.x + 3 * c1.x + 3 * c2.x + end.x) / 8;
  const midY = (start.y + 3 * c1.y + 3 * c2.y + end.y) / 8;
  const labelWidth = label.length * 6.6 + 16;

  return (
    <Group opacity={connector.opacity}>
      <Arrow
        ref={arrowRef}
        id={connector.id}
        bezier
        points={[start.x, start.y, c1.x, c1.y, c2.x, c2.y, end.x, end.y]}
        stroke={meta.color}
        fill={meta.color}
        strokeWidth={connector.style.strokeWidth}
        dash={connector.data.animated ? [12, 12] : dashFor(connector.style)}
        pointerLength={10}
        pointerWidth={9}
        hitStrokeWidth={14}
        perfectDrawEnabled={false}
        onPointerDown={(e) => onPointerDown(connector, e)}
      />
      <Group x={midX - labelWidth / 2} y={midY - 11} onPointerDown={(e) => onPointerDown(connector, e)}>
        <Rect width={labelWidth} height={22} fill={meta.color} cornerRadius={11} opacity={0.92} />
        <Text text={label} fontSize={11} fontFamily="Inter" fontStyle="bold" fill="white"
          width={labelWidth} height={22} align="center" verticalAlign="middle" />
      </Group>
    </Group>
  );
}

export const ConnectorRenderer = memo(ConnectorRendererInner);
