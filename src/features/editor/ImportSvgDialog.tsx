/**
 * Import SVG dialog: paste SVG markup, parse it into editable canvas
 * elements, and drop them near the current viewport center.
 * Parsing is local and pure (see `utils/svgImport.ts`).
 */
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useCanvasStore } from './store/canvasStore';
import { importSvg } from './utils/svgImport';

const SAMPLE = `<svg viewBox="0 0 220 120" xmlns="http://www.w3.org/2000/svg">
  <rect x="10" y="10" width="90" height="60" rx="8" fill="none" stroke="#6366f1"/>
  <circle cx="160" cy="40" r="30" fill="none" stroke="#10b981"/>
  <line x1="100" y1="40" x2="130" y2="40" stroke="#334155"/>
  <text x="20" y="100" font-size="16" fill="#334155">Imported</text>
</svg>`;

export function ImportSvgDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [svg, setSvg] = useState('');

  const handleImport = (): void => {
    try {
      const { viewport } = useCanvasStore.getState();
      // World point roughly at the middle of the screen.
      const cx = (window.innerWidth / 2 - viewport.x) / viewport.scale - 150;
      const cy = (window.innerHeight / 2 - viewport.y) / viewport.scale - 80;
      const { elements, count } = importSvg(svg, cx, cy);
      useCanvasStore.getState().upsertElements(elements);
      useCanvasStore.getState().setSelection(elements.map((el) => el.id));
      toast.success(`Imported ${count} shape${count === 1 ? '' : 's'}`);
      setSvg('');
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not parse SVG');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Import SVG</DialogTitle>
          <DialogDescription>
            Paste SVG markup. Shapes (<code>rect</code>, <code>circle</code>, <code>path</code>, <code>text</code>…)
            become editable canvas elements.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={svg}
          onChange={(e) => setSvg(e.target.value)}
          placeholder={SAMPLE}
          spellCheck={false}
          className="h-64 resize-none font-mono text-xs"
        />
        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="ghost" size="sm" onClick={() => setSvg(SAMPLE)}>
            Use example
          </Button>
          <Button onClick={handleImport} disabled={!svg.trim()}>
            Import
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
