/**
 * System-design component library: searchable, categorized engineering
 * nodes plus an ER table starter. Click an item to drop it at the
 * viewport center. A search box filters across every category at once.
 */
import { useMemo, useState } from 'react';
import { Database, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { LIBRARY, LIBRARY_ITEMS, type LibraryItem } from '@/constants/library';
import { useCanvasStore } from '../store/canvasStore';
import { createNode, createTable } from '../utils/elementFactory';

export function LibraryPanel() {
  const { upsertElements, setSelection } = useCanvasStore.getState();
  const [active, setActive] = useState(LIBRARY[0].id);
  const [query, setQuery] = useState('');

  /** Drop a library element at the visual center of the screen. */
  const place = (build: (x: number, y: number) => ReturnType<typeof createNode>): void => {
    const { viewport } = useCanvasStore.getState();
    const x = (window.innerWidth / 2 - viewport.x) / viewport.scale - 75;
    const y = (window.innerHeight / 2 - viewport.y) / viewport.scale - 45;
    const el = build(x, y);
    upsertElements([el]);
    setSelection([el.id]);
  };

  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!q) return null;
    return LIBRARY_ITEMS.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.badge.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.key.includes(q),
    );
  }, [q]);

  const activeCategory = LIBRARY.find((c) => c.id === active) ?? LIBRARY[0];

  const ItemButton = ({ item }: { item: LibraryItem }) => (
    <button
      key={item.key}
      onClick={() => place((x, y) => createNode(x, y, item.key))}
      className="group flex flex-col items-center gap-1.5 rounded-lg border p-2.5 transition-all hover:-translate-y-0.5 hover:shadow-md"
      style={{ borderColor: `${item.color}33` }}
      title={item.label}
    >
      <span
        className="flex h-9 w-full items-center justify-center rounded-md px-1 font-mono text-xs font-bold"
        style={{ background: `${item.color}1a`, color: item.color }}
      >
        {item.badge}
      </span>
      <span className="line-clamp-2 text-center text-[11px] leading-tight text-muted-foreground group-hover:text-foreground">
        {item.label}
      </span>
    </button>
  );

  return (
    <div className="flex h-full flex-col">
      {/* Search */}
      <div className="px-3 pt-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search nodes…"
            className="h-8 pl-8 pr-8 text-xs"
          />
          {query && (
            <button
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              onClick={() => setQuery('')}
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category chips (hidden while searching) */}
      {!results && (
        <div className="scrollbar-thin mt-2 flex max-h-24 flex-wrap gap-1 overflow-y-auto px-3">
          {LIBRARY.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActive(cat.id)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                active === cat.id
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {/* Body */}
      <div className="scrollbar-thin mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
        {results ? (
          results.length === 0 ? (
            <p className="mt-6 text-center text-xs text-muted-foreground">No nodes match “{query}”.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {results.map((item) => <ItemButton key={item.key} item={item} />)}
            </div>
          )
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {activeCategory.items.map((item) => <ItemButton key={item.key} item={item} />)}
            {activeCategory.id === 'db' && (
              <button
                onClick={() => place(createTable)}
                className="col-span-2 flex items-center justify-center gap-2 rounded-lg border border-dashed p-3 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <Database className="size-4" /> ER Table (schema designer)
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
