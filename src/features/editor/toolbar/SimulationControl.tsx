/**
 * Request-flow simulation dock: play/stop the animated request trace and
 * cycle playback speed. Hidden until the board actually has connectors to
 * animate. Read-only safe — watching a flow mutates nothing.
 */
import { Gauge, Play, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useCanvasStore } from '../store/canvasStore';
import { useFlowStore } from '../store/flowStore';

export function SimulationControl() {
  const active = useFlowStore((s) => s.active);
  const speed = useFlowStore((s) => s.speed);
  const { toggle, cycleSpeed } = useFlowStore.getState();

  // Primitive selector → re-renders only when the count crosses in/out of 0.
  const hasConnectors = useCanvasStore((s) => {
    for (const id in s.elements) if (s.elements[id].type === 'connector') return true;
    return false;
  });

  if (!hasConnectors && !active) return null;

  return (
    <div className="glass absolute left-1/2 top-16 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-full p-1">
      <Button
        variant={active ? 'default' : 'ghost'}
        size="sm"
        className="gap-1.5 rounded-full"
        onClick={toggle}
      >
        {active ? <Square className="size-3.5" /> : <Play className="size-3.5" />}
        {active ? 'Stop' : 'Simulate flow'}
      </Button>
      {active && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1 rounded-full tabular-nums"
              onClick={cycleSpeed}
            >
              <Gauge className="size-3.5" />
              {speed}×
            </Button>
          </TooltipTrigger>
          <TooltipContent>Playback speed</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
