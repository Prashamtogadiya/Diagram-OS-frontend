/**
 * Inline text editing: a positioned textarea rendered over the canvas
 * for the element currently in `editingId`. Which field it edits depends
 * on the element type (text/sticky/code → text, frame/node → label,
 * table → tableName).
 *
 * Flow rules:
 * - Multiline types (text/sticky/code): Enter inserts a newline,
 *   Esc or clicking away commits.
 * - Single-line names (frame/node label, table name): Enter commits too.
 * - A brand-new text element committed empty is deleted, so no invisible
 *   ghost elements are left on the board.
 * - The textarea mirrors the element's font, size, and colors, and grows
 *   with its content, so editing feels in-place rather than in a box.
 */
import { useEffect, useRef, useState } from 'react';
import { TEXT_PADDING } from '@/constants/canvas';
import { useCanvasStore } from '../store/canvasStore';
import type { CanvasElement } from '@/types/element';

const fieldFor = (el: CanvasElement): 'text' | 'label' | 'tableName' =>
  el.type === 'frame' || el.type === 'node' || el.type === 'swimlane'
    ? 'label'
    : el.type === 'table'
      ? 'tableName'
      : 'text';

const isSingleLine = (el: CanvasElement): boolean => fieldFor(el) !== 'text';

export function TextEditOverlay() {
  const editingId = useCanvasStore((s) => s.editingId);
  const element = useCanvasStore((s) => (editingId ? s.elements[editingId] : undefined));
  const viewport = useCanvasStore((s) => s.viewport);
  const { setEditingId, updateElements, deleteElements } = useCanvasStore.getState();

  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!element) return;
    setValue(element.data[fieldFor(element)] ?? '');
    // Focus after mount; select existing text so typing replaces it.
    requestAnimationFrame(() => textareaRef.current?.select());
    // Only reset when switching target element.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId]);

  // Grow with content so multiline text never scrolls inside the box.
  useEffect(() => {
    const node = textareaRef.current;
    if (!node || !element || isSingleLine(element)) return;
    node.style.height = 'auto';
    node.style.height = `${node.scrollHeight}px`;
  }, [value, element, viewport.scale]);

  if (!element) return null;

  const commit = (): void => {
    // An empty brand-new text element is noise — remove it.
    if (element.type === 'text' && value.trim() === '') {
      deleteElements([element.id]);
      setEditingId(null);
      return;
    }
    const patch: Partial<CanvasElement> = { data: { [fieldFor(element)]: value } };
    // Standalone text keeps its rendered height in sync with content.
    if (element.type === 'text' && textareaRef.current) {
      patch.height = Math.max(28, textareaRef.current.scrollHeight / viewport.scale);
    }
    updateElements([{ id: element.id, patch }]);
    setEditingId(null);
  };

  const { scale } = viewport;
  const isCode = element.type === 'code';
  const isSticky = element.type === 'sticky';
  const isText = element.type === 'text';

  const isSwimlane = element.type === 'swimlane';
  const padX = isCode ? 14 : isSticky ? 10 : isSwimlane ? 12 : 0;
  const padY = isCode ? 42 : isSticky ? 10 : element.type === 'frame' ? -24 : isSwimlane ? 8 : 0;
  const left = (element.x + padX) * scale + viewport.x;
  const top = (element.y + padY) * scale + viewport.y;
  // A swimlane's editable field is just its title, so keep the box compact
  // instead of spanning the whole (very wide) container.
  const width = isSwimlane
    ? 260 * scale
    : Math.max(120, (element.width || 200) * scale - padX * 2 * scale);
  const height = isCode
    ? Math.max(60, (element.height - 54) * scale)
    : isSticky
      ? Math.max(32, (element.height - 20) * scale)
      : Math.max(32, (element.height || 32) * scale);

  // Mirror the element's own colors so editing feels in-place.
  const textColor = isCode
    ? '#e2e8f0'
    : isSticky
      ? '#1e293b'
      : element.style.stroke !== 'transparent'
        ? element.style.stroke
        : isText
          ? '#64748b'
          : undefined;
  // A text box with a fill is a chip — mirror its background/border while editing too.
  const hasTextBox = isText && element.style.fill !== 'transparent';

  return (
    <textarea
      ref={textareaRef}
      value={value}
      placeholder={isSingleLine(element) ? 'Name…' : 'Type something…'}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation(); // keep canvas shortcuts out of typing
        if (e.key === 'Escape') {
          e.preventDefault();
          commit();
        }
        if (e.key === 'Enter' && !e.shiftKey && isSingleLine(element)) {
          e.preventDefault();
          commit();
        }
      }}
      spellCheck={false}
      className={`absolute z-20 resize-none overflow-hidden rounded-md outline-none ring-2 ring-primary/70 placeholder:text-muted-foreground/50 ${
        isCode ? 'font-mono' : 'font-sans'
      } ${isText && !hasTextBox ? 'bg-transparent' : ''} ${isSticky || isCode || hasTextBox ? '' : 'bg-card/95 shadow-lg'}`}
      style={{
        left,
        top,
        width,
        height: isText ? undefined : height,
        minHeight: isText ? height : undefined,
        fontSize: element.style.fontSize * scale,
        fontFamily: isCode
          ? 'JetBrains Mono, monospace'
          : `${element.style.fontFamily || 'Kalam'}, sans-serif`,
        textAlign: isText || isSticky ? (element.style.align ?? 'center') : undefined,
        lineHeight: isCode ? 1.5 : 1.25,
        padding: isText ? `${TEXT_PADDING * scale}px` : `${6 * Math.max(0.6, scale)}px`,
        color: textColor,
        ...(isCode ? { background: '#0f172a' } : {}),
        ...(isSticky ? { background: element.style.fill, boxShadow: '0 8px 24px rgb(0 0 0 / 0.2)' } : {}),
        ...(hasTextBox
          ? {
              background: element.style.fill,
              border: element.style.stroke === 'transparent' ? undefined : `${element.style.strokeWidth * scale}px ${element.style.strokeStyle} ${element.style.stroke}`,
            }
          : {}),
      }}
    />
  );
}
