/**
 * Smart connector: an arrow routed between two elements' border anchors
 * with a protocol label and optional animated request-flow dashes.
 */
import { memo, useEffect, useRef } from 'react';
import { Arrow, Group, Rect, Text } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { CONNECTOR_KINDS } from '@/constants/library';
import { anchorToward, elementBounds } from '../utils/geometry';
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

  const fromBounds = elementBounds(from);
  const toBounds = elementBounds(to);
  const fromCenter = { x: fromBounds.x + fromBounds.width / 2, y: fromBounds.y + fromBounds.height / 2 };
  const toCenter = { x: toBounds.x + toBounds.width / 2, y: toBounds.y + toBounds.height / 2 };
  const start = anchorToward(from, toCenter);
  const end = anchorToward(to, fromCenter);

  const meta = kindMeta(connector.data.kind);
  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;
  const labelWidth = meta.label.length * 6.6 + 16;

  return (
    <Group opacity={connector.opacity}>
      <Arrow
        ref={arrowRef}
        id={connector.id}
        points={[start.x, start.y, end.x, end.y]}
        stroke={meta.color}
        fill={meta.color}
        strokeWidth={connector.style.strokeWidth}
        dash={connector.data.animated ? [12, 12] : connector.style.strokeStyle === 'dashed' ? [10, 6] : undefined}
        pointerLength={10}
        pointerWidth={9}
        hitStrokeWidth={14}
        perfectDrawEnabled={false}
        onPointerDown={(e) => onPointerDown(connector, e)}
      />
      <Group x={midX - labelWidth / 2} y={midY - 11} onPointerDown={(e) => onPointerDown(connector, e)}>
        <Rect width={labelWidth} height={22} fill={meta.color} cornerRadius={11} opacity={0.92} />
        <Text text={meta.label} fontSize={11} fontFamily="Inter" fontStyle="bold" fill="white"
          width={labelWidth} height={22} align="center" verticalAlign="middle" />
      </Group>
    </Group>
  );
}

export const ConnectorRenderer = memo(ConnectorRendererInner);
