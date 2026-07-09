/**
 * Board card thumbnail: the user's uploaded image when set, otherwise a
 * deterministic gradient tinted with a hand-drawn doodle sheet picked from
 * the board id, so every board gets a stable, distinct-looking preview for
 * free.
 *
 * The per-board gradient always renders as the base layer, so there is
 * never a white flash while the real image or doodle is still loading —
 * the image just crossfades in on top once it's ready.
 */
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { Board } from '@/types/api';
import { doodleFor, gradientFor, resolveThumbnailUrl } from './boardVisuals';

interface Props {
  board: Board;
  className?: string;
  /** Fires once the visible image (or doodle) has actually painted. */
  onReady?: () => void;
}

export function BoardThumbnail({ board, className, onReady }: Props) {
  // A stored thumbnail can still fail to load (deleted Drive file, expired
  // legacy URL). Fall back to the generated doodle instead of a broken img.
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const markLoaded = (): void => {
    setLoaded(true);
    onReady?.();
  };

  return (
    <div className={cn('relative h-full w-full overflow-hidden bg-gradient-to-br', gradientFor(board.id), className)}>
      {board.thumbnailUrl && !failed ? (
        <img
          src={resolveThumbnailUrl(board.thumbnailUrl)}
          alt=""
          loading="lazy"
          onLoad={markLoaded}
          onError={() => { setFailed(true); }}
          className={cn(
            'h-full w-full object-cover transition-opacity duration-500 ease-out',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      ) : (
        // Black line-art over the gradient: `multiply` drops the doodle's
        // white paper so the gradient shows through and only the ink reads.
        <img
          src={doodleFor(board.id)}
          alt=""
          loading="lazy"
          onLoad={markLoaded}
          className={cn(
            'absolute inset-0 h-full w-full object-cover mix-blend-multiply transition-opacity duration-500 ease-out',
            loaded ? 'opacity-90' : 'opacity-0',
          )}
        />
      )}
    </div>
  );
}
