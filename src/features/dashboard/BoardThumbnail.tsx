/**
 * Board card thumbnail: the user's uploaded image when set, otherwise a
 * deterministic gradient tinted with a hand-drawn doodle sheet picked from
 * the board id, so every board gets a stable, distinct-looking preview for
 * free.
 */
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { Board } from '@/types/api';
import { doodleFor, gradientFor, resolveThumbnailUrl } from './boardVisuals';

interface Props {
  board: Board;
  className?: string;
}

export function BoardThumbnail({ board, className }: Props) {
  // A stored thumbnail can still fail to load (deleted Drive file, expired
  // legacy URL). Fall back to the generated doodle instead of a broken img.
  const [failed, setFailed] = useState(false);

  if (board.thumbnailUrl && !failed) {
    return (
      <img
        src={resolveThumbnailUrl(board.thumbnailUrl)}
        alt=""
        className={cn('h-full w-full object-cover', className)}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div className={cn('relative h-full w-full overflow-hidden bg-gradient-to-br', gradientFor(board.id), className)}>
      {/* Black line-art over the gradient: `multiply` drops the doodle's
          white paper so the gradient shows through and only the ink reads. */}
      <img
        src={doodleFor(board.id)}
        alt=""
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover opacity-90 mix-blend-multiply"
      />
    </div>
  );
}
