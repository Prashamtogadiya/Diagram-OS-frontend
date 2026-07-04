/**
 * System-design component library: categorized engineering nodes plus
 * an ER table starter. Click to drop at the viewport center.
 */
import { Database } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LIBRARY } from '@/constants/library';
import { useCanvasStore } from '../store/canvasStore';
import { createNode, createTable } from '../utils/elementFactory';

export function LibraryPanel() {
  const { upsertElements, setSelection } = useCanvasStore.getState();

  /** Drop a library element at the visual center of the screen. */
  const place = (build: (x: number, y: number) => ReturnType<typeof createNode>): void => {
    const { viewport } = useCanvasStore.getState();
    const x = (window.innerWidth / 2 - viewport.x) / viewport.scale - 75;
    const y = (window.innerHeight / 2 - viewport.y) / viewport.scale - 45;
    const el = build(x, y);
    upsertElements([el]);
    setSelection([el.id]);
  };

  return (
    <Tabs defaultValue="aws" className="flex h-full flex-col">
      <TabsList className="mx-3 mt-3 grid h-auto grid-cols-4 gap-0.5">
        {LIBRARY.slice(0, 4).map((cat) => (
          <TabsTrigger key={cat.id} value={cat.id} className="px-1 py-1 text-[11px]">{cat.label}</TabsTrigger>
        ))}
      </TabsList>
      <TabsList className="mx-3 mt-1 grid h-auto grid-cols-3 gap-0.5">
        {LIBRARY.slice(4).map((cat) => (
          <TabsTrigger key={cat.id} value={cat.id} className="px-1 py-1 text-[11px]">{cat.label}</TabsTrigger>
        ))}
      </TabsList>

      {LIBRARY.map((cat) => (
        <TabsContent key={cat.id} value={cat.id} className="mt-2 min-h-0 flex-1">
          <ScrollArea className="h-full px-3 pb-3">
            <div className="grid grid-cols-2 gap-2">
              {cat.items.map((item) => (
                <button
                  key={item.key}
                  onClick={() => place((x, y) => createNode(x, y, item.key))}
                  className="group flex flex-col items-center gap-1.5 rounded-lg border p-3 transition-all hover:-translate-y-0.5 hover:shadow-md"
                  style={{ borderColor: `${item.color}33` }}
                >
                  <span
                    className="flex h-9 w-12 items-center justify-center rounded-md font-mono text-xs font-bold"
                    style={{ background: `${item.color}1a`, color: item.color }}
                  >
                    {item.badge}
                  </span>
                  <span className="text-center text-[11px] leading-tight text-muted-foreground group-hover:text-foreground">
                    {item.label}
                  </span>
                </button>
              ))}
              {cat.id === 'db' && (
                <button
                  onClick={() => place(createTable)}
                  className="col-span-2 flex items-center justify-center gap-2 rounded-lg border border-dashed p-3 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  <Database className="size-4" /> ER Table (schema designer)
                </button>
              )}
            </div>
          </ScrollArea>
        </TabsContent>
      ))}
    </Tabs>
  );
}
