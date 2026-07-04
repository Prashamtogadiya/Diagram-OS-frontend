/**
 * Live collaborator cursors — HTML overlay positioned from world
 * coordinates through the current viewport transform.
 */
import { motion, AnimatePresence } from 'framer-motion';
import { MousePointer2 } from 'lucide-react';
import { getSocket } from '@/services/socket';
import { useCanvasStore } from '../store/canvasStore';

export function CursorOverlay() {
  const collaborators = useCanvasStore((s) => s.collaborators);
  const viewport = useCanvasStore((s) => s.viewport);
  const selfId = getSocket().id;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <AnimatePresence>
        {collaborators
          .filter((c) => c.socketId !== selfId && c.cursor)
          .map((c) => {
            const cursor = c.cursor as { x: number; y: number };
            const x = cursor.x * viewport.scale + viewport.x;
            const y = cursor.y * viewport.scale + viewport.y;
            return (
              <motion.div
                key={c.socketId}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, x, y }}
                exit={{ opacity: 0 }}
                transition={{ type: 'tween', duration: 0.08 }}
                className="absolute left-0 top-0"
              >
                <MousePointer2 className="size-4" style={{ color: c.color, fill: c.color }} />
                <span
                  className="ml-3 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold text-white shadow"
                  style={{ background: c.color }}
                >
                  {c.name}
                </span>
              </motion.div>
            );
          })}
      </AnimatePresence>
    </div>
  );
}
