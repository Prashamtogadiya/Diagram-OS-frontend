/**
 * Board card thumbnail: the user's uploaded image when set, otherwise a
 * deterministic gradient + line-art doodle picked from the board id so
 * every board gets a stable, distinct-looking preview for free.
 */
import { cn } from '@/lib/utils';
import type { Board } from '@/types/api';
import { gradientFor, hashOf } from './boardVisuals';

/** Shared doodle stroke style — subtle white line-art over the gradient. */
const strokeProps = {
  fill: 'none',
  stroke: 'white',
  strokeOpacity: 0.4,
  strokeWidth: 2.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

/** Flowchart: box → diamond → box, arrows between. */
const flowchartDoodle = () => (
  <>
    <rect x="18" y="18" width="44" height="28" rx="6" {...strokeProps} />
    <path d="M104 20 L128 34 L104 48 L80 34 Z" {...strokeProps} />
    <rect x="146" y="18" width="44" height="28" rx="6" {...strokeProps} />
    <path d="M62 32 H80 M128 34 H146" {...strokeProps} strokeWidth={2} />
    <path d="M40 46 V70" {...strokeProps} strokeWidth={2} />
    <rect x="18" y="70" width="44" height="20" rx="5" {...strokeProps} strokeOpacity={0.25} />
  </>
);

/** Database: cylinder feeding into a server rack. */
const databaseDoodle = () => (
  <>
    <ellipse cx="40" cy="24" rx="22" ry="8" {...strokeProps} />
    <path d="M18 24 V60 A22 8 0 0 0 62 60 V24" {...strokeProps} />
    <path d="M18 42 A22 8 0 0 0 62 42" {...strokeProps} strokeOpacity={0.25} />
    <path d="M70 44 H100" {...strokeProps} strokeWidth={2} />
    <rect x="108" y="20" width="66" height="52" rx="6" {...strokeProps} />
    <path d="M120 34 H166 M120 46 H166 M120 58 H150" {...strokeProps} strokeWidth={2} strokeOpacity={0.3} />
  </>
);

/** Connected network / graph nodes. */
const networkDoodle = () => (
  <>
    <circle cx="34" cy="26" r="10" {...strokeProps} />
    <circle cx="100" cy="18" r="8" {...strokeProps} />
    <circle cx="160" cy="30" r="10" {...strokeProps} />
    <circle cx="70" cy="66" r="9" {...strokeProps} />
    <circle cx="140" cy="70" r="7" {...strokeProps} />
    <path d="M43 30 L92 20 M108 21 L152 28 M42 33 L64 60 M78 64 L133 68 M108 26 L145 66" {...strokeProps} strokeWidth={1.75} strokeOpacity={0.3} />
  </>
);

/** Stack of sticky notes. */
const stickyDoodle = () => (
  <>
    <rect x="94" y="16" width="52" height="52" rx="6" transform="rotate(6 120 42)" {...strokeProps} strokeOpacity={0.25} />
    <rect x="70" y="22" width="52" height="52" rx="6" transform="rotate(-4 96 48)" {...strokeProps} strokeOpacity={0.32} />
    <rect x="46" y="30" width="52" height="52" rx="6" {...strokeProps} />
    <path d="M56 46 H88 M56 56 H80" {...strokeProps} strokeWidth={2} strokeOpacity={0.35} />
  </>
);

/** Cloud → server (deploy / infra motif). */
const cloudDoodle = () => (
  <>
    <path
      d="M36 52 a14 14 0 0 1 -2 -27.8 a18 18 0 0 1 34.6 -6 a15 15 0 0 1 15.4 20.6 a13 13 0 0 1 -3 13.2 Z"
      {...strokeProps}
    />
    <path d="M84 42 H112" {...strokeProps} strokeWidth={2} />
    <rect x="120" y="24" width="50" height="36" rx="6" {...strokeProps} />
    <path d="M132 36 H158 M132 46 H150" {...strokeProps} strokeWidth={2} strokeOpacity={0.3} />
  </>
);

/** Browser / wireframe window. */
const wireframeDoodle = () => (
  <>
    <rect x="24" y="14" width="152" height="72" rx="8" {...strokeProps} />
    <path d="M24 30 H176" {...strokeProps} strokeWidth={2} />
    <circle cx="36" cy="22" r="2.5" fill="white" fillOpacity={0.4} stroke="none" />
    <circle cx="46" cy="22" r="2.5" fill="white" fillOpacity={0.4} stroke="none" />
    <rect x="38" y="42" width="46" height="34" rx="4" {...strokeProps} strokeOpacity={0.3} />
    <path d="M96 46 H164 M96 56 H164 M96 66 H140" {...strokeProps} strokeWidth={2} strokeOpacity={0.3} />
  </>
);

const DOODLES = [flowchartDoodle, databaseDoodle, networkDoodle, stickyDoodle, cloudDoodle, wireframeDoodle];

interface Props {
  board: Board;
  className?: string;
}

export function BoardThumbnail({ board, className }: Props) {
  if (board.thumbnailUrl) {
    return (
      <img
        src={board.thumbnailUrl}
        alt=""
        className={cn('h-full w-full object-cover', className)}
        loading="lazy"
      />
    );
  }

  const doodle = DOODLES[hashOf(board.id) % DOODLES.length]();
  return (
    <div className={cn('relative h-full w-full overflow-hidden bg-gradient-to-br', gradientFor(board.id), className)}>
      <svg viewBox="0 0 200 100" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
        {doodle}
      </svg>
    </div>
  );
}
