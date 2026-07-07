/**
 * Per-tool mouse cursors. Drawing tools get inline SVG cursors (with a
 * white fill + dark outline so they read on any canvas color); everything
 * else maps to a native cursor keyword.
 */
import type { Tool } from '../store/canvasStore';

const svgCursor = (markup: string, hotX: number, hotY: number, fallback: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(markup)}") ${hotX} ${hotY}, ${fallback}`;

const PEN = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"><path d="M21.17 6.81a2.82 2.82 0 0 0-3.98-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.63l4.35-1.32a2 2 0 0 0 .83-.5z" fill="white" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

const PAINT_BUCKET = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="white" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round"><path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0z"/><path d="m5 2 5 5" fill="none"/><path d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4Z" fill="#1e293b"/></svg>`;

const HIGHLIGHTER_DOT = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7" fill="rgba(250,204,21,0.75)" stroke="#a16207" stroke-width="1.4"/></svg>`;

// Vanishing highlighter: dashed ring signals the temporary, self-erasing ink.
const FADE_DOT = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7" fill="rgba(250,204,21,0.4)" stroke="#a16207" stroke-width="1.4" stroke-dasharray="3 2"/></svg>`;

// Excalidraw-style eraser: a tilted two-tone rubber with a rounded body
// and a darker ferrule band, outlined so it reads on any canvas color.
const ERASER = `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26"><g transform="rotate(-38 13 13)"><rect x="5" y="8.5" width="16" height="9" rx="2.6" fill="#f8fafc" stroke="#1e293b" stroke-width="1.5"/><path d="M13 8.5v9" stroke="#1e293b" stroke-width="1.2"/><rect x="5" y="8.5" width="8" height="9" rx="2.6" fill="#fda4af" stroke="#1e293b" stroke-width="1.5"/></g></svg>`;

const ROTATE_ARROW = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="white" stroke-width="5"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></g><g stroke="#1e293b" stroke-width="2.2"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></g></svg>`;

/** Cursor shown while hovering the transformer's rotate handle. */
export const ROTATE_CURSOR = svgCursor(ROTATE_ARROW, 9, 9, 'grab');

export const cursorForTool = (tool: Tool): string => {
  switch (tool) {
    case 'select':
      return 'default';
    case 'hand':
      return 'grab';
    case 'pencil':
      return svgCursor(PEN, 2, 18, 'crosshair');
    case 'brush':
      return svgCursor(PAINT_BUCKET, 3, 16, 'pointer');
    case 'highlighter':
      return svgCursor(HIGHLIGHTER_DOT, 10, 10, 'crosshair');
    case 'fade':
      return svgCursor(FADE_DOT, 10, 10, 'crosshair');
    case 'eraser':
      return svgCursor(ERASER, 8, 18, 'cell');
    case 'text':
      return 'text';
    case 'connector':
      return 'alias';
    default:
      // Shape / placement tools size or place from the click point.
      return 'crosshair';
  }
};
