/**
 * Presentation mode: frames become slides. Fullscreen overlay drives the
 * camera to each frame, shows presenter notes, a laser pointer (synced to
 * viewers over the socket) and keyboard navigation.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { getSocket } from '@/services/socket';
import { useCanvasStore } from '../store/canvasStore';

interface Props {
  onExit: () => void;
}

export function PresentationMode({ onExit }: Props) {
  const elements = useCanvasStore((s) => s.elements);
  const { setViewport } = useCanvasStore.getState();
  const [index, setIndex] = useState(0);
  const [laser, setLaser] = useState<{ x: number; y: number } | null>(null);
  const [notesOpen, setNotesOpen] = useState(true);

  const frames = useMemo(
    () =>
      Object.values(elements)
        .filter((el) => el.type === 'frame')
        .sort((a, b) => (a.data.label ?? '').localeCompare(b.data.label ?? '', undefined, { numeric: true })),
    [elements],
  );

  const current = frames[index];

  /** Fly the camera to fit a frame. */
  const focusFrame = useCallback(
    (i: number): void => {
      const frame = frames[i];
      if (!frame) return;
      const pad = 60;
      const scale = Math.min(
        window.innerWidth / (frame.width + pad * 2),
        window.innerHeight / (frame.height + pad * 2),
      );
      setViewport({
        x: window.innerWidth / 2 - (frame.x + frame.width / 2) * scale,
        y: window.innerHeight / 2 - (frame.y + frame.height / 2) * scale,
        scale,
      });
      getSocket().emit('presentation:sync', { slideIndex: i, laser: null });
    },
    [frames, setViewport],
  );

  const go = useCallback(
    (delta: number): void => {
      setIndex((i) => {
        const next = Math.max(0, Math.min(frames.length - 1, i + delta));
        focusFrame(next);
        return next;
      });
    },
    [frames.length, focusFrame],
  );

  // Enter fullscreen + focus first slide on mount.
  useEffect(() => {
    void document.documentElement.requestFullscreen?.().catch(() => {});
    focusFrame(0);
    return () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowRight' || e.key === ' ') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Escape') onExit();
      else if (e.key?.toLowerCase() === 'n') setNotesOpen((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onExit]);

  // Laser pointer follows the mouse, broadcast to the room.
  const handlePointerMove = (e: React.MouseEvent): void => {
    const point = { x: e.clientX, y: e.clientY };
    setLaser(point);
    getSocket().emit('presentation:sync', { slideIndex: index, laser: point });
  };

  if (frames.length === 0) {
    return (
      <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-background/90 backdrop-blur">
        <p className="text-muted-foreground">Add frames (F) to build slides.</p>
        <Button onClick={onExit}>Back to editor</Button>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-40 cursor-none" onMouseMove={handlePointerMove}>
      {/* Focus mode: dim everything outside the slide */}
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_140px_60px_rgba(0,0,0,0.55)]" />

      {laser && (
        <motion.div
          className="pointer-events-none absolute z-50 size-4 rounded-full bg-red-500 shadow-[0_0_16px_6px_rgba(239,68,68,0.6)]"
          animate={{ x: laser.x - 8, y: laser.y - 8 }}
          transition={{ type: 'tween', duration: 0.02 }}
        />
      )}

      <div className="glass absolute bottom-6 left-1/2 z-50 flex -translate-x-1/2 cursor-auto items-center gap-2 rounded-xl px-3 py-2">
        <Button variant="ghost" size="icon-sm" aria-label="Previous slide" onClick={() => go(-1)} disabled={index === 0}>
          <ChevronLeft />
        </Button>
        <span className="min-w-16 text-center text-sm font-medium tabular-nums">
          {index + 1} / {frames.length}
        </span>
        <Button variant="ghost" size="icon-sm" aria-label="Next slide" onClick={() => go(1)} disabled={index === frames.length - 1}>
          <ChevronRight />
        </Button>
        <span className="mx-1 text-xs text-muted-foreground">{current?.data.label}</span>
        <Kbd>N</Kbd>
        <Button variant="ghost" size="icon-sm" aria-label="Exit presentation" onClick={onExit}>
          <X />
        </Button>
      </div>

      {notesOpen && current?.data.notes && (
        <div className="glass absolute bottom-6 right-6 z-50 max-w-xs cursor-auto rounded-xl p-4">
          <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Presenter notes</h4>
          <p className="whitespace-pre-wrap text-sm">{current.data.notes}</p>
        </div>
      )}
    </div>
  );
}
