/**
 * SQL → diagram (reverse engineer).
 *
 * Parses `CREATE TABLE` statements into ER `table` elements and draws
 * foreign-key `connector`s between them. Pure string parsing — no eval,
 * no network — so pasted SQL can never execute anything. Input is bounded
 * (table/column caps) to stay safe against pathological pasted text.
 */
import { nanoid } from '@/lib/utils';
import { DEFAULT_STYLE } from '@/constants/canvas';
import { nextZ } from './elementFactory';
import type { CanvasElement, TableColumn } from '@/types/element';

const MAX_TABLES = 100;
const MAX_COLUMNS = 60;
const ROW_HEIGHT = 26;
const TABLE_HEADER = 32;
const TABLE_WIDTH = 260;
const COL_GAP = 320;
const ROW_GAP = 300;
const PER_ROW = 3;

interface ParsedTable {
  name: string;
  columns: TableColumn[];
  /** Referenced table names (from foreign keys), for connector drawing. */
  refs: string[];
}

/** Strip `-- line` and `/* block *​/` comments before parsing. */
const stripComments = (sql: string): string =>
  sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ');

const unquote = (s: string): string => s.replace(/^["`[\]]+|["`\]]+$/g, '').trim();

/** Split a table body on top-level commas (ignoring commas inside parens). */
const splitTopLevel = (body: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (ch === ',' && depth === 0) {
      out.push(body.slice(start, i));
      start = i + 1;
    }
  }
  out.push(body.slice(start));
  return out.map((s) => s.trim()).filter(Boolean);
};

/** Column/table names inside a `(...)` clause, e.g. `(id, email)`. */
const parenCols = (clause: string): string[] => {
  const m = clause.match(/\(([^)]*)\)/);
  if (!m) return [];
  return m[1].split(',').map((c) => unquote(c)).filter(Boolean);
};

/** Extract every `CREATE TABLE name ( ... )` body via paren-depth scanning. */
const parseTables = (sql: string): ParsedTable[] => {
  const clean = stripComments(sql);
  const re = /create\s+table\s+(?:if\s+not\s+exists\s+)?([`"[\]\w.]+)\s*\(/gi;
  const tables: ParsedTable[] = [];
  let match: RegExpExecArray | null;

  while ((match = re.exec(clean)) && tables.length < MAX_TABLES) {
    const rawName = unquote(match[1]).split('.').pop() ?? match[1];
    // Scan from the '(' that the regex stopped on to its matching ')'.
    let depth = 1;
    let i = re.lastIndex;
    for (; i < clean.length && depth > 0; i += 1) {
      if (clean[i] === '(') depth += 1;
      else if (clean[i] === ')') depth -= 1;
    }
    const body = clean.slice(re.lastIndex, i - 1);
    re.lastIndex = i;

    const columns: TableColumn[] = [];
    const byName = new Map<string, TableColumn>();
    const primary = new Set<string>();
    const foreign = new Set<string>();
    const indexed = new Set<string>();
    const refs: string[] = [];

    for (const raw of splitTopLevel(body)) {
      if (columns.length >= MAX_COLUMNS) break;
      // Drop a leading `CONSTRAINT name` prefix so the real clause shows.
      const def = raw.replace(/^constraint\s+[`"[\]\w]+\s+/i, '').trim();
      const lower = def.toLowerCase();

      if (lower.startsWith('primary key')) {
        parenCols(def).forEach((c) => primary.add(c.toLowerCase()));
        continue;
      }
      if (lower.startsWith('foreign key')) {
        parenCols(def).forEach((c) => foreign.add(c.toLowerCase()));
        const ref = def.match(/references\s+([`"[\]\w.]+)/i);
        if (ref) refs.push(unquote(ref[1]).split('.').pop() ?? ref[1]);
        continue;
      }
      if (/^(unique|index|key|fulltext|spatial)\b/i.test(lower) && lower.includes('(')) {
        parenCols(def).forEach((c) => indexed.add(c.toLowerCase()));
        continue;
      }

      // Otherwise: a column definition — `name TYPE(...) flags`.
      const colMatch = def.match(/^([`"[\]\w]+)\s+([`"[\]\w]+(?:\s*\([^)]*\))?)/);
      if (!colMatch) continue;
      const name = unquote(colMatch[1]);
      if (!name) continue;
      const type = colMatch[2].replace(/\s+/g, '').toLowerCase();
      const key = name.toLowerCase();

      const col: TableColumn = {
        name,
        type,
        isPrimary: /\bprimary\s+key\b/i.test(def),
        isForeign: false,
        isIndexed: /\bunique\b/i.test(def),
      };
      // Inline `REFERENCES other(col)` makes this an FK.
      const inlineRef = def.match(/references\s+([`"[\]\w.]+)/i);
      if (inlineRef) {
        col.isForeign = true;
        refs.push(unquote(inlineRef[1]).split('.').pop() ?? inlineRef[1]);
      }
      columns.push(col);
      byName.set(key, col);
    }

    // Apply table-level PK / FK / index clauses to the parsed columns.
    for (const [key, col] of byName) {
      if (primary.has(key)) col.isPrimary = true;
      if (foreign.has(key)) col.isForeign = true;
      if (indexed.has(key)) col.isIndexed = true;
    }

    if (columns.length > 0) tables.push({ name: rawName, columns, refs });
  }

  return tables;
};

export interface SqlImportResult {
  elements: CanvasElement[];
  tableCount: number;
}

/**
 * Parse SQL DDL into table elements + FK connectors, laid out in a grid
 * anchored at (originX, originY) in world coordinates.
 *
 * @throws if no CREATE TABLE statements are found.
 */
export function importSql(sql: string, originX: number, originY: number): SqlImportResult {
  const parsed = parseTables(sql);
  if (parsed.length === 0) throw new Error('No CREATE TABLE statements found');

  const elements: CanvasElement[] = [];
  const idByName = new Map<string, string>();

  parsed.forEach((table, i) => {
    const col = i % PER_ROW;
    const row = Math.floor(i / PER_ROW);
    const id = nanoid();
    idByName.set(table.name.toLowerCase(), id);
    elements.push({
      id,
      type: 'table',
      x: originX + col * COL_GAP,
      y: originY + row * ROW_GAP,
      width: TABLE_WIDTH,
      height: TABLE_HEADER + table.columns.length * ROW_HEIGHT,
      rotation: 0,
      zIndex: nextZ(),
      opacity: 1,
      locked: false,
      style: { ...DEFAULT_STYLE, stroke: '#8b5cf6' },
      data: { tableName: table.name, columns: table.columns },
    });
  });

  // Foreign-key connectors, de-duplicated per (from, to) pair.
  const seen = new Set<string>();
  for (const table of parsed) {
    const from = idByName.get(table.name.toLowerCase());
    if (!from) continue;
    for (const ref of table.refs) {
      const to = idByName.get(ref.toLowerCase());
      if (!to || to === from) continue;
      const pair = `${from}->${to}`;
      if (seen.has(pair)) continue;
      seen.add(pair);
      elements.push({
        id: nanoid(),
        type: 'connector',
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        rotation: 0,
        zIndex: nextZ(),
        opacity: 1,
        locked: false,
        style: { ...DEFAULT_STYLE, strokeWidth: 2 },
        data: { from, to, kind: 'db', animated: false },
      });
    }
  }

  return { elements, tableCount: parsed.length };
}
