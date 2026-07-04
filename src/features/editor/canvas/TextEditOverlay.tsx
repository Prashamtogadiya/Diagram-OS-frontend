/**
 * Inline text editing: a positioned textarea rendered over the canvas
 * for the element currently in `editingId`. Which field it edits depends
 * on the element type (text/sticky/code → text, frame/node → label,
 * table → tableName).
 */
import { useEffect, useRef, useState } from 'react';
import { useCanvasStore } from '../store/canvasStore';
import type { CanvasElement } from '@/types/element';

const fieldFor = (el: CanvasElement): 'text' | 'label' | 'tableName' =>
  el.type === 'frame' || el.type === 'node' ? 'label' : el.type === 'table' ? 'tableName' : 'text';

export function TextEditOverlay() {
  const editingId = useCanvasStore((s) => s.editingId);
  const element = useCanvasStore((s) => (editingId ? s.elements[editingId] : undefined));
  const viewport = useCanvasStore((s) => s.viewport);
  const { setEditingId, updateElements } = useCanvasStore.getState();

  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!element) return;
    setValue(element.data[fieldFor(element)] ?? '');
    // Focus after mount.
    requestAnimationFrame(() => textareaRef.current?.select());
    // Only reset when switching target element.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId]);

  if (!element) return null;

  const commit = (): void => {
    updateElements([{ id: element.id, patch: { data: { [fieldFor(element)]: value } } }]);
    setEditingId(null);
  };

  const { scale } = viewport;
  const isCode = element.type === 'code';
  const left = element.x * scale + viewport.x + (isCode ? 14 * scale : 0);
  const top = element.y * scale + viewport.y + (isCode ? 42 * scale : element.type === 'frame' ? -24 * scale : 0);
  const width = Math.max(120, (element.width || 200) * scale - (isCode ? 28 * scale : 0));
  const height = isCode
    ? Math.max(60, (element.height - 54) * scale)
    : Math.max(32, (element.height || 32) * scale);

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') commit();
        if (e.key === 'Enter' && !e.shiftKey && !isCode) {
          e.preventDefault();
          commit();
        }
      }}
      spellCheck={false}
      className={`absolute z-20 resize-none rounded-md border-2 border-primary bg-card p-2 shadow-xl outline-none ${
        isCode ? 'font-mono text-slate-100' : ''
      }`}
      style={{
        left,
        top,
        width,
        height,
        fontSize: element.style.fontSize * scale,
        ...(isCode ? { background: '#0f172a' } : {}),
      }}
    />
  );
}
