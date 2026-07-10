/**
 * Board export/import: PNG (via Konva), SVG + Markdown (generated),
 * JSON scene round-trip.
 */
import type Konva from 'konva';
import { contentBounds } from './geometry';
import { CONTENT_PADDING } from '@/constants/canvas';
import type { CanvasElement } from '@/types/element';

const download = (href: string, filename: string): void => {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.click();
};

const downloadBlob = (content: string, mime: string, filename: string): void => {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  download(url, filename);
  URL.revokeObjectURL(url);
};

/** PNG snapshot of the content bounds at 2x pixel ratio. */
export const exportPng = (stage: Konva.Stage, elements: CanvasElement[], name: string): void => {
  const bounds = contentBounds(elements);
  const prev = { x: stage.x(), y: stage.y(), scaleX: stage.scaleX(), scaleY: stage.scaleY() };

  // Temporarily reset the camera so world coords equal stage coords.
  stage.scale({ x: 1, y: 1 });
  stage.position({ x: 0, y: 0 });

  const url = stage.toDataURL({
    pixelRatio: 2,
    ...(bounds
      ? {
          x: bounds.x - CONTENT_PADDING / 2,
          y: bounds.y - CONTENT_PADDING / 2,
          width: bounds.width + CONTENT_PADDING,
          height: bounds.height + CONTENT_PADDING,
        }
      : {}),
  });

  stage.scale({ x: prev.scaleX, y: prev.scaleY });
  stage.position({ x: prev.x, y: prev.y });
  download(url, `${name}.png`);
};

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Minimal SVG rendering of primitive shapes (rect/ellipse/lines/text/node). */
export const exportSvg = (elements: CanvasElement[], name: string): void => {
  const bounds = contentBounds(elements) ?? { x: 0, y: 0, width: 800, height: 600 };
  const pad = CONTENT_PADDING / 2;
  const parts: string[] = [];

  const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);
  for (const el of sorted) {
    // Imported/legacy scenes may lack style fields — fall back rather
    // than crash the whole export on one malformed element.
    const {
      stroke = '#333333',
      fill = 'transparent',
      strokeWidth = 2,
      fontSize = 16,
      cornerRadius = 0,
    } = el.style ?? {};
    const common = `stroke="${esc(stroke)}" fill="${fill === 'transparent' ? 'none' : esc(fill)}" stroke-width="${strokeWidth}" opacity="${el.opacity}"`;
    switch (el.type) {
      case 'rect':
      case 'frame':
      case 'code':
      case 'node':
      case 'table':
      case 'sticky':
      case 'flow-process':
      case 'swimlane':
        parts.push(
          `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${cornerRadius}" ${common}/>`,
        );
        if (el.data.label || el.data.text || el.data.tableName) {
          parts.push(
            `<text x="${el.x + 8}" y="${el.y + fontSize + 6}" font-size="${fontSize}" fill="${esc(stroke === 'transparent' ? '#333' : stroke)}">${esc(el.data.label ?? el.data.tableName ?? (el.data.text ?? '').slice(0, 60))}</text>`,
          );
        }
        break;
      case 'flow-terminator':
        parts.push(
          `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${Math.abs(el.height) / 2}" ${common}/>`,
        );
        if (el.data.label || el.data.text || el.data.tableName) {
          parts.push(
            `<text x="${el.x + 8}" y="${el.y + fontSize + 6}" font-size="${fontSize}" fill="${esc(stroke === 'transparent' ? '#333' : stroke)}">${esc(el.data.label ?? el.data.tableName ?? (el.data.text ?? '').slice(0, 60))}</text>`,
          );
        }
        break;
      case 'ellipse':
        parts.push(
          `<ellipse cx="${el.x + el.width / 2}" cy="${el.y + el.height / 2}" rx="${Math.abs(el.width / 2)}" ry="${Math.abs(el.height / 2)}" ${common}/>`,
        );
        break;
      case 'diamond':
      case 'flow-decision': {
        const p = `${el.x + el.width / 2},${el.y} ${el.x + el.width},${el.y + el.height / 2} ${el.x + el.width / 2},${el.y + el.height} ${el.x},${el.y + el.height / 2}`;
        parts.push(`<polygon points="${p}" ${common}/>`);
        break;
      }
      case 'flow-io': {
        const sk = Math.min(Math.abs(el.width) * 0.2, 28);
        const p = `${el.x + sk},${el.y} ${el.x + el.width},${el.y} ${el.x + el.width - sk},${el.y + el.height} ${el.x},${el.y + el.height}`;
        parts.push(`<polygon points="${p}" ${common}/>`);
        break;
      }
      case 'triangle': {
        const p = `${el.x + el.width / 2},${el.y} ${el.x + el.width},${el.y + el.height} ${el.x},${el.y + el.height}`;
        parts.push(`<polygon points="${p}" ${common}/>`);
        break;
      }
      case 'line':
      case 'arrow':
      case 'draw': {
        const pts = el.data.points ?? [];
        const d = pts
          .reduce<string[]>((acc, v, i) => {
            if (i % 2 === 0) acc.push(`${i === 0 ? 'M' : 'L'}${el.x + v}`);
            else acc[acc.length - 1] += `,${el.y + v}`;
            return acc;
          }, [])
          .join(' ');
        parts.push(`<path d="${d}" fill="none" stroke="${esc(stroke)}" stroke-width="${strokeWidth}" opacity="${el.opacity}"/>`);
        break;
      }
      case 'text':
        parts.push(
          `<text x="${el.x}" y="${el.y + fontSize}" font-size="${fontSize}">${esc(el.data.text ?? '')}</text>`,
        );
        break;
      case 'image':
        if (el.data.src) {
          parts.push(`<image href="${esc(el.data.src)}" x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}"/>`);
        }
        break;
      case 'connector':
        break; // connectors need live endpoints; omitted from static SVG
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bounds.x - pad} ${bounds.y - pad} ${bounds.width + pad * 2} ${bounds.height + pad * 2}" font-family="Inter, sans-serif">${parts.join('')}</svg>`;
  downloadBlob(svg, 'image/svg+xml', `${name}.svg`);
};

/** JSON scene file (re-importable). */
export const exportJson = (elements: CanvasElement[], name: string): void => {
  downloadBlob(
    JSON.stringify({ app: 'elemenz', version: 1, elements }, null, 2),
    'application/json',
    `${name}.json`,
  );
};

/** Markdown digest: text, sticky notes, code blocks, tables. */
export const exportMarkdown = (elements: CanvasElement[], name: string): void => {
  const lines: string[] = [`# ${name}`, ''];
  const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);
  for (const el of sorted) {
    if (el.type === 'text' && el.data.text) lines.push(el.data.text, '');
    if (el.type === 'sticky' && el.data.text) lines.push(`> ${el.data.text}`, '');
    if (el.type === 'frame' && el.data.label) lines.push(`## ${el.data.label}`, '');
    if (el.type === 'code' && el.data.text) {
      lines.push(`\`\`\`${el.data.language ?? ''}`, el.data.text, '```', '');
    }
    if (el.type === 'table' && el.data.columns) {
      lines.push(`### ${el.data.tableName}`, '', '| Column | Type | Keys |', '| --- | --- | --- |');
      for (const c of el.data.columns) {
        const keys = [c.isPrimary && 'PK', c.isForeign && 'FK', c.isIndexed && 'IDX'].filter(Boolean).join(', ');
        lines.push(`| ${c.name} | ${c.type} | ${keys} |`);
      }
      lines.push('');
    }
  }
  downloadBlob(lines.join('\n'), 'text/markdown', `${name}.md`);
};

const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/**
 * Parse a scene JSON file; throws on malformed input.
 *
 * Entries are sanitized, not trusted: imported elements flow into the
 * store and then into autosave, so a single entry with a missing id or
 * NaN coordinates would otherwise wedge every future scene sync.
 */
export const parseSceneJson = (raw: string): CanvasElement[] => {
  const parsed = JSON.parse(raw) as { elements?: unknown };
  if (!Array.isArray(parsed.elements)) throw new Error('Not an Elemenz scene file');

  const cleaned: CanvasElement[] = [];
  for (const entry of parsed.elements as Partial<CanvasElement>[]) {
    if (!entry || typeof entry !== 'object') continue;
    if (typeof entry.id !== 'string' || !entry.id) continue;
    if (typeof entry.type !== 'string' || !entry.type) continue;
    cleaned.push({
      id: entry.id,
      type: entry.type as CanvasElement['type'],
      x: num(entry.x, 0),
      y: num(entry.y, 0),
      width: num(entry.width, 0),
      height: num(entry.height, 0),
      rotation: num(entry.rotation, 0),
      zIndex: num(entry.zIndex, 0),
      opacity: num(entry.opacity, 1),
      locked: Boolean(entry.locked),
      groupId: typeof entry.groupId === 'string' ? entry.groupId : undefined,
      style: entry.style && typeof entry.style === 'object' ? entry.style : ({} as CanvasElement['style']),
      data: entry.data && typeof entry.data === 'object' ? entry.data : {},
    });
  }
  if (cleaned.length === 0) throw new Error('Scene file contains no valid elements');
  return cleaned;
};

/** Generate SQL DDL from ER table elements. */
export const generateSql = (elements: CanvasElement[]): string => {
  const tables = elements.filter((el) => el.type === 'table' && el.data.columns);
  return tables
    .map((el) => {
      const cols = (el.data.columns ?? []).map((c) => {
        const parts = [`  ${c.name} ${c.type.toUpperCase()}`];
        if (c.isPrimary) parts.push('PRIMARY KEY');
        return parts.join(' ');
      });
      const indexes = (el.data.columns ?? [])
        .filter((c) => c.isIndexed && !c.isPrimary)
        .map((c) => `CREATE INDEX idx_${el.data.tableName}_${c.name} ON ${el.data.tableName}(${c.name});`);
      return [`CREATE TABLE ${el.data.tableName} (`, cols.join(',\n'), ');', ...indexes].join('\n');
    })
    .join('\n\n');
};
