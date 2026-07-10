/**
 * Canvas engine store — elements, selection, tools, viewport, history.
 *
 * Design notes:
 * - Elements are immutable records keyed by id; every mutation replaces
 *   objects, which keeps memoized shape components cheap to diff.
 * - Undo/redo stores snapshots of the element map (structural sharing via
 *   spread — only the map itself is copied, not each element).
 * - Realtime: local mutations are forwarded to the socket emitter; remote
 *   mutations arrive with `remote: true` and skip history + emit.
 */
import { create } from 'zustand';
import type { CanvasElement, Collaborator, Viewport } from '@/types/element';

export type Tool =
  | 'select'
  | 'hand'
  | 'rect'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'line'
  | 'arrow'
  | 'pencil'
  | 'brush'
  | 'highlighter'
  | 'fade'
  | 'text'
  | 'sticky'
  | 'frame'
  | 'code'
  | 'connector'
  | 'eraser'
  | 'comment'
  | 'flow-process'
  | 'flow-decision'
  | 'flow-terminator'
  | 'flow-io'
  | 'swimlane';

interface MutateOptions {
  /** Change came from a collaborator — don't re-broadcast or record history. */
  remote?: boolean;
  /** Skip the undo snapshot (used mid-drag; commit once on release). */
  skipHistory?: boolean;
}

/** Socket emitters injected by the realtime hook. */
export interface CollabEmitter {
  upsert: (elements: CanvasElement[]) => void;
  remove: (ids: string[]) => void;
}

type ElementMap = Record<string, CanvasElement>;

const HISTORY_CAP = 100;

interface CanvasState {
  boardId: string | null;
  elements: ElementMap;
  selectedIds: string[];
  editingId: string | null;
  tool: Tool;
  viewport: Viewport;
  gridVisible: boolean;
  snapToGrid: boolean;
  rulersVisible: boolean;
  /** Color + weight applied by the pencil/highlighter/paint tools. */
  drawPreset: { stroke: string; strokeWidth: number };
  /** Auto-perfect pencil strokes: snap to shapes, smooth handwriting. */
  autoBeautify: boolean;
  isDirty: boolean;
  collaborators: Collaborator[];
  clipboard: CanvasElement[];
  past: ElementMap[];
  future: ElementMap[];
  emitter: CollabEmitter | null;

  // Lifecycle
  loadScene: (boardId: string, elements: CanvasElement[]) => void;
  reset: () => void;
  setEmitter: (emitter: CollabEmitter | null) => void;
  markSaved: () => void;

  // Element mutations
  upsertElements: (elements: CanvasElement[], opts?: MutateOptions) => void;
  updateElements: (updates: { id: string; patch: Partial<CanvasElement> }[], opts?: MutateOptions) => void;
  deleteElements: (ids: string[], opts?: MutateOptions) => void;
  commitHistory: () => void;

  // Selection
  setSelection: (ids: string[]) => void;
  selectAll: () => void;
  setEditingId: (id: string | null) => void;

  // Clipboard
  copySelection: () => void;
  paste: () => void;
  duplicateSelection: () => void;

  // Grouping / locking / ordering
  groupSelection: () => void;
  ungroupSelection: () => void;
  setLocked: (ids: string[], locked: boolean) => void;
  reorder: (ids: string[], mode: 'front' | 'back' | 'forward' | 'backward') => void;

  // History
  undo: () => void;
  redo: () => void;

  // View
  setTool: (tool: Tool) => void;
  setViewport: (viewport: Viewport) => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
  toggleRulers: () => void;
  toggleBeautify: () => void;
  setDrawPreset: (patch: Partial<CanvasState['drawPreset']>) => void;

  // Presence
  setCollaborators: (collaborators: Collaborator[]) => void;
  removeCollaborator: (socketId: string) => void;
  setCollaboratorCursor: (socketId: string, cursor: { x: number; y: number }) => void;
}

const cloneId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export const useCanvasStore = create<CanvasState>((set, get) => {
  /** Push the current element map onto the undo stack. */
  const snapshot = (): void => {
    const { elements, past } = get();
    set({ past: [...past.slice(-(HISTORY_CAP - 1)), elements], future: [] });
  };

  const applyUpsert = (incoming: CanvasElement[], opts: MutateOptions = {}): void => {
    if (incoming.length === 0) return;
    if (!opts.remote && !opts.skipHistory) snapshot();

    const elements = { ...get().elements };
    for (const el of incoming) elements[el.id] = el;
    // Remote changes are already persisted by their author's autosave —
    // marking them dirty here would make every receiving client re-upload
    // the whole scene (and let a stale client overwrite a newer one).
    set({ elements, isDirty: opts.remote ? get().isDirty : true });

    if (!opts.remote) get().emitter?.upsert(incoming);
  };

  return {
    boardId: null,
    elements: {},
    selectedIds: [],
    editingId: null,
    tool: 'select',
    viewport: { x: 0, y: 0, scale: 1 },
    gridVisible: true,
    snapToGrid: false,
    rulersVisible: false,
    drawPreset: { stroke: '#6366f1', strokeWidth: 3 },
    autoBeautify: true,
    isDirty: false,
    collaborators: [],
    clipboard: [],
    past: [],
    future: [],
    emitter: null,

    loadScene: (boardId, list) => {
      const elements: ElementMap = {};
      for (const el of list) elements[el.id] = el;
      set({ boardId, elements, selectedIds: [], past: [], future: [], isDirty: false });
    },

    reset: () =>
      set({
        boardId: null,
        elements: {},
        selectedIds: [],
        editingId: null,
        collaborators: [],
        past: [],
        future: [],
        isDirty: false,
        tool: 'select',
        viewport: { x: 0, y: 0, scale: 1 },
      }),

    setEmitter: (emitter) => set({ emitter }),
    markSaved: () => set({ isDirty: false }),

    upsertElements: applyUpsert,

    updateElements: (updates, opts) => {
      const { elements } = get();
      const changed: CanvasElement[] = [];
      for (const { id, patch } of updates) {
        const current = elements[id];
        if (!current) continue;
        changed.push({ ...current, ...patch, style: { ...current.style, ...patch.style }, data: { ...current.data, ...patch.data } });
      }
      applyUpsert(changed, opts);
    },

    deleteElements: (ids, opts = {}) => {
      if (ids.length === 0) return;
      if (!opts.remote && !opts.skipHistory) snapshot();

      const elements = { ...get().elements };
      const removed = new Set(ids);
      for (const id of ids) delete elements[id];
      // Cascade: connectors attached to removed elements die with them.
      const orphanConnectors = Object.values(elements)
        .filter((el) => el.type === 'connector' && (removed.has(el.data.from ?? '') || removed.has(el.data.to ?? '')))
        .map((el) => el.id);
      for (const id of orphanConnectors) delete elements[id];

      const allRemoved = [...ids, ...orphanConnectors];
      set({
        elements,
        isDirty: opts.remote ? get().isDirty : true,
        selectedIds: get().selectedIds.filter((id) => !allRemoved.includes(id)),
      });
      if (!opts.remote) get().emitter?.remove(allRemoved);
    },

    commitHistory: snapshot,

    setSelection: (ids) => set({ selectedIds: ids }),
    selectAll: () =>
      set({ selectedIds: Object.values(get().elements).filter((el) => !el.locked).map((el) => el.id) }),
    setEditingId: (id) => set({ editingId: id }),

    copySelection: () => {
      const { elements, selectedIds } = get();
      set({ clipboard: selectedIds.map((id) => elements[id]).filter(Boolean) });
    },

    paste: () => {
      const { clipboard } = get();
      if (clipboard.length === 0) return;
      const idMap = new Map(clipboard.map((el) => [el.id, cloneId()]));
      const copies = clipboard.map((el) => ({
        ...el,
        id: idMap.get(el.id) as string,
        x: el.x + 24,
        y: el.y + 24,
        // Re-point connectors at the pasted copies when both ends came along.
        data: {
          ...el.data,
          from: el.data.from ? (idMap.get(el.data.from) ?? el.data.from) : undefined,
          to: el.data.to ? (idMap.get(el.data.to) ?? el.data.to) : undefined,
        },
      }));
      applyUpsert(copies);
      set({ selectedIds: copies.map((el) => el.id) });
    },

    duplicateSelection: () => {
      get().copySelection();
      get().paste();
    },

    groupSelection: () => {
      const { selectedIds } = get();
      if (selectedIds.length < 2) return;
      const groupId = cloneId();
      get().updateElements(selectedIds.map((id) => ({ id, patch: { groupId } })));
    },

    ungroupSelection: () => {
      const { selectedIds } = get();
      get().updateElements(selectedIds.map((id) => ({ id, patch: { groupId: undefined } })));
    },

    setLocked: (ids, locked) => {
      get().updateElements(ids.map((id) => ({ id, patch: { locked } })));
      if (locked) set({ selectedIds: [] });
    },

    reorder: (ids, mode) => {
      const all = Object.values(get().elements);
      const zs = all.map((el) => el.zIndex);
      const maxZ = Math.max(0, ...zs);
      const minZ = Math.min(0, ...zs);
      const delta = mode === 'forward' ? 1 : -1;

      get().updateElements(
        ids.map((id) => {
          const el = get().elements[id];
          const zIndex =
            mode === 'front' ? maxZ + 1 : mode === 'back' ? minZ - 1 : el.zIndex + delta;
          return { id, patch: { zIndex } };
        }),
      );
    },

    undo: () => {
      const { past, future, elements, emitter } = get();
      const previous = past[past.length - 1];
      if (!previous) return;
      set({
        elements: previous,
        past: past.slice(0, -1),
        future: [elements, ...future].slice(0, HISTORY_CAP),
        isDirty: true,
        selectedIds: [],
      });
      emitter?.upsert(Object.values(previous));
      emitter?.remove(Object.keys(elements).filter((id) => !previous[id]));
    },

    redo: () => {
      const { past, future, elements, emitter } = get();
      const next = future[0];
      if (!next) return;
      set({
        elements: next,
        past: [...past, elements].slice(-HISTORY_CAP),
        future: future.slice(1),
        isDirty: true,
        selectedIds: [],
      });
      emitter?.upsert(Object.values(next));
      emitter?.remove(Object.keys(elements).filter((id) => !next[id]));
    },

    setTool: (tool) => set({ tool, selectedIds: tool === 'select' ? get().selectedIds : [] }),
    setViewport: (viewport) => set({ viewport }),
    toggleGrid: () => set({ gridVisible: !get().gridVisible }),
    toggleSnap: () => set({ snapToGrid: !get().snapToGrid }),
    toggleRulers: () => set({ rulersVisible: !get().rulersVisible }),
    toggleBeautify: () => set({ autoBeautify: !get().autoBeautify }),
    setDrawPreset: (patch) => set({ drawPreset: { ...get().drawPreset, ...patch } }),

    // `presence:list` is a full snapshot resent on every join/leave/
    // reconnect (including transient blips), so it carries no cursor
    // data. Replacing the array outright would blank every cursor on
    // each of those events; carry forward last-known positions instead.
    setCollaborators: (collaborators) => {
      const prevBySocket = new Map(get().collaborators.map((c) => [c.socketId, c]));
      set({
        collaborators: collaborators.map((c) => {
          const cursor = prevBySocket.get(c.socketId)?.cursor;
          return cursor ? { ...c, cursor } : c;
        }),
      });
    },
    removeCollaborator: (socketId) =>
      set({ collaborators: get().collaborators.filter((c) => c.socketId !== socketId) }),
    setCollaboratorCursor: (socketId, cursor) =>
      set({
        collaborators: get().collaborators.map((c) =>
          c.socketId === socketId ? { ...c, cursor } : c,
        ),
      }),
  };
});
