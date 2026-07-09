/**
 * Import SQL dialog: paste CREATE TABLE DDL, parse it into ER tables +
 * foreign-key connectors, and drop them near the current viewport center.
 * Parsing is local and pure (see `utils/sqlImport.ts`).
 */
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useCanvasStore } from './store/canvasStore';
import { importSql } from './utils/sqlImport';

const SAMPLE = `CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE,
  created_at TIMESTAMP
);

CREATE TABLE posts (
  id UUID PRIMARY KEY,
  author_id UUID REFERENCES users(id),
  title VARCHAR(200),
  body TEXT
);`;

export function ImportSqlDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [sql, setSql] = useState('');

  const handleImport = (): void => {
    try {
      const { viewport } = useCanvasStore.getState();
      // World point at the middle of the screen, offset so the grid of
      // tables lands centered rather than starting at the cursor.
      const cx = (window.innerWidth / 2 - viewport.x) / viewport.scale - 300;
      const cy = (window.innerHeight / 2 - viewport.y) / viewport.scale - 150;
      const { elements, tableCount } = importSql(sql, cx, cy);
      useCanvasStore.getState().upsertElements(elements);
      useCanvasStore.getState().setSelection(elements.filter((el) => el.type === 'table').map((el) => el.id));
      toast.success(`Imported ${tableCount} table${tableCount === 1 ? '' : 's'}`);
      setSql('');
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not parse SQL');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Import SQL schema</DialogTitle>
          <DialogDescription>
            Paste <code>CREATE TABLE</code> statements. Tables become ER diagrams and foreign keys
            become connectors.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          placeholder={SAMPLE}
          spellCheck={false}
          className="h-64 resize-none font-mono text-xs"
        />
        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="ghost" size="sm" onClick={() => setSql(SAMPLE)}>
            Use example
          </Button>
          <Button onClick={handleImport} disabled={!sql.trim()}>
            Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
