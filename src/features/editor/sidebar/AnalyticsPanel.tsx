/**
 * Board analytics: composition, collaboration counts and recent
 * activity trail.
 */
import { useQuery } from '@tanstack/react-query';
import { Activity, Layers3, MessageSquare, Users } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { boardsApi } from '@/services/api/boards.api';

export function AnalyticsPanel({ boardId }: { boardId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', boardId],
    queryFn: () => boardsApi.analytics(boardId),
    refetchInterval: 30_000,
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-2 p-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-14" />)}
      </div>
    );
  }

  const maxCount = Math.max(1, ...data.elementsByType.map((t) => t.count));

  const stats = [
    { icon: <Layers3 className="size-4" />, label: 'Objects', value: data.totalElements },
    { icon: <Users className="size-4" />, label: 'Collaborators', value: data.collaborators },
    { icon: <MessageSquare className="size-4" />, label: 'Comments', value: `${data.openComments}/${data.comments}` },
    { icon: <Activity className="size-4" />, label: 'Versions', value: data.versions },
  ];

  return (
    <ScrollArea className="h-full">
      <div className="space-y-4 p-3">
        <div className="grid grid-cols-2 gap-2">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-lg border p-2.5">
              <div className="flex items-center gap-1.5 text-muted-foreground">{stat.icon}
                <span className="text-[10px] uppercase tracking-wide">{stat.label}</span>
              </div>
              <div className="mt-1 text-lg font-semibold tabular-nums">{stat.value}</div>
            </div>
          ))}
        </div>

        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Composition</h4>
          <div className="space-y-1.5">
            {data.elementsByType.map((t) => (
              <div key={t.type} className="flex items-center gap-2 text-xs">
                <span className="w-16 truncate text-muted-foreground">{t.type}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-accent">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(t.count / maxCount) * 100}%` }} />
                </div>
                <span className="w-6 text-right tabular-nums">{t.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recent activity</h4>
          <div className="space-y-1.5">
            {data.activity.length === 0 && <p className="text-xs text-muted-foreground">No activity yet</p>}
            {data.activity.map((entry, i) => (
              <div key={i} className="flex items-center gap-2 text-[11px]">
                <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                <span className="flex-1 truncate">{entry.action}</span>
                <span className="text-muted-foreground">
                  {new Date(entry.at).toLocaleString(undefined, { month: 'short', day: 'numeric' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ScrollArea>
  );
}
