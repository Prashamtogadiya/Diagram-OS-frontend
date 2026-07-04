/**
 * Left dock: icon rail toggling the Library / Layers / Comments /
 * Versions / Analytics panels.
 */
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, History, Layers, MessageSquare, Shapes } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { LibraryPanel } from './LibraryPanel';
import { LayersPanel } from './LayersPanel';
import { CommentsPanel } from './CommentsPanel';
import { VersionsPanel } from './VersionsPanel';
import { AnalyticsPanel } from './AnalyticsPanel';

type PanelId = 'library' | 'layers' | 'comments' | 'versions' | 'analytics';

const PANELS: { id: PanelId; icon: React.ReactNode; label: string }[] = [
  { id: 'library', icon: <Shapes />, label: 'Library' },
  { id: 'layers', icon: <Layers />, label: 'Layers' },
  { id: 'comments', icon: <MessageSquare />, label: 'Comments' },
  { id: 'versions', icon: <History />, label: 'Versions' },
  { id: 'analytics', icon: <BarChart3 />, label: 'Analytics' },
];

export function SidePanel({ boardId }: { boardId: string }) {
  const [active, setActive] = useState<PanelId | null>('library');

  return (
    <div className="absolute left-4 top-16 bottom-20 z-20 flex gap-2">
      <div className="glass flex h-fit flex-col gap-0.5 rounded-xl p-1">
        {PANELS.map((panel) => (
          <Tooltip key={panel.id}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={panel.label}
                className={cn('rounded-lg', active === panel.id && 'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground')}
                onClick={() => setActive(active === panel.id ? null : panel.id)}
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
            className="glass h-full w-64 overflow-hidden rounded-xl"
          >
            {active === 'library' && <LibraryPanel />}
            {active === 'layers' && <LayersPanel />}
            {active === 'comments' && <CommentsPanel boardId={boardId} />}
            {active === 'versions' && <VersionsPanel boardId={boardId} />}
            {active === 'analytics' && <AnalyticsPanel boardId={boardId} />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
