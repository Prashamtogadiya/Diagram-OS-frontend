/**
 * Left dock: icon rail toggling the Library / Layers / Comments /
 * Versions / Analytics panels. The rail's top button and the chevron tab
 * on the panel's edge both collapse/reopen the dock, so the state is
 * always visibly controllable.
 */
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3, ChevronLeft, History, Layers, MessageSquare, PanelLeftClose, PanelLeftOpen, Shapes,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { LibraryPanel } from './LibraryPanel';
import { LayersPanel } from './LayersPanel';
import { CommentsPanel } from './CommentsPanel';
import { VersionsPanel } from './VersionsPanel';
import { AnalyticsPanel } from './AnalyticsPanel';

type PanelId = 'library' | 'layers' | 'comments' | 'versions' | 'analytics';

const PANELS: { id: PanelId; icon: React.ReactNode; label: string; cloud?: boolean }[] = [
  { id: 'library', icon: <Shapes />, label: 'Library' },
  { id: 'layers', icon: <Layers />, label: 'Layers' },
  { id: 'comments', icon: <MessageSquare />, label: 'Comments', cloud: true },
  { id: 'versions', icon: <History />, label: 'Versions', cloud: true },
  { id: 'analytics', icon: <BarChart3 />, label: 'Analytics', cloud: true },
];

export function SidePanel({ boardId, guest = false }: { boardId: string; guest?: boolean }) {
  const [active, setActive] = useState<PanelId | null>('library');
  // Comments / versions / analytics need a real cloud board.
  const panels = guest ? PANELS.filter((p) => !p.cloud) : PANELS;
  // Remembered so the collapse toggle reopens the panel you were using.
  const [lastActive, setLastActive] = useState<PanelId>('library');

  const select = (panel: PanelId): void => {
    if (active === panel) {
      setActive(null);
    } else {
      setActive(panel);
      setLastActive(panel);
    }
  };

  return (
    <div className="absolute left-4 top-16 bottom-20 z-20 flex gap-2">
      <div className="glass flex h-fit flex-col gap-0.5 rounded-xl p-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={active ? 'Hide panel' : 'Show panel'}
              className="rounded-lg text-muted-foreground"
              onClick={() => setActive(active ? null : lastActive)}
            >
              {active ? <PanelLeftClose /> : <PanelLeftOpen />}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">{active ? 'Hide panel' : 'Show panel'}</TooltipContent>
        </Tooltip>
        <div className="mx-1 my-0.5 h-px bg-border" />
        {panels.map((panel) => (
          <Tooltip key={panel.id}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={panel.label}
                className={cn('rounded-lg', active === panel.id && 'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground')}
                onClick={() => select(panel.id)}
              >
                {panel.icon}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">{panel.label}</TooltipContent>
          </Tooltip>
        ))}
      </div>

      <AnimatePresence>
        {active && (
          <motion.div
            key={active}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.15 }}
            className="glass relative h-full w-64 rounded-xl"
          >
            <div className="h-full overflow-hidden rounded-xl">
              {active === 'library' && <LibraryPanel />}
              {active === 'layers' && <LayersPanel />}
              {active === 'comments' && <CommentsPanel boardId={boardId} />}
              {active === 'versions' && <VersionsPanel boardId={boardId} />}
              {active === 'analytics' && <AnalyticsPanel boardId={boardId} />}
            </div>
            <button
              aria-label="Collapse panel"
              title="Collapse panel"
              className="glass absolute -right-3 top-1/2 flex h-12 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => setActive(null)}
            >
              <ChevronLeft className="size-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
