/**
 * Figma-style keyboard shortcuts for the editor. Tool keys are single
 * letters; edit operations use platform modifiers.
 */
import { useHotkeys } from 'react-hotkeys-hook';
import { useCanvasStore, type Tool } from '../store/canvasStore';

const TOOL_KEYS: [string, Tool][] = [
  ['v', 'select'],
  ['h', 'hand'],
  ['r', 'rect'],
  ['o', 'ellipse'],
  ['d', 'diamond'],
  ['shift+t', 'triangle'],
  ['l', 'line'],
  ['a', 'arrow'],
  ['p', 'pencil'],
  ['shift+p', 'highlighter'],
  ['shift+h', 'fade'],
  ['b', 'brush'],
  ['t', 'text'],
  ['s', 'sticky'],
  ['f', 'frame'],
  ['shift+c', 'code'],
  ['c', 'connector'],
  ['e', 'eraser'],
  ['m', 'comment'],
  // Flowchart family on the number row.
  ['1', 'flow-process'],
  ['2', 'flow-decision'],
  ['3', 'flow-terminator'],
  ['4', 'flow-io'],
  ['5', 'swimlane'],
];

export const useCanvasShortcuts = (enabled: boolean): void => {
  const options = { enabled, preventDefault: true };

  for (const [key, tool] of TOOL_KEYS) {
    // Static list — hook call order is stable across renders.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useHotkeys(key, () => useCanvasStore.getState().setTool(tool), options, [tool]);
  }

  useHotkeys('mod+z', () => useCanvasStore.getState().undo(), options);
  useHotkeys('mod+shift+z, mod+y', () => useCanvasStore.getState().redo(), options);
  useHotkeys('mod+c', () => useCanvasStore.getState().copySelection(), { enabled });
  useHotkeys('mod+v', () => useCanvasStore.getState().paste(), { enabled });
  useHotkeys('mod+d', () => useCanvasStore.getState().duplicateSelection(), options);
  useHotkeys('mod+a', () => useCanvasStore.getState().selectAll(), options);
  useHotkeys('mod+g', () => useCanvasStore.getState().groupSelection(), options);
  useHotkeys('mod+shift+g', () => useCanvasStore.getState().ungroupSelection(), options);
  useHotkeys('delete, backspace', () => {
    const { selectedIds, deleteElements } = useCanvasStore.getState();
    deleteElements(selectedIds);
  }, options);
  useHotkeys('mod+shift+l', () => {
    const { selectedIds, setLocked } = useCanvasStore.getState();
    setLocked(selectedIds, true);
  }, options);
  useHotkeys(']', () => {
    const { selectedIds, reorder } = useCanvasStore.getState();
    reorder(selectedIds, 'forward');
  }, options);
  useHotkeys('[', () => {
    const { selectedIds, reorder } = useCanvasStore.getState();
    reorder(selectedIds, 'backward');
  }, options);
  useHotkeys('escape', () => {
    const store = useCanvasStore.getState();
    store.setSelection([]);
    store.setTool('select');
  }, { enabled });
  useHotkeys("mod+'", () => useCanvasStore.getState().toggleGrid(), options);

  // Arrow-key nudge: 1px, or 10px with shift.
  useHotkeys(
    'up, down, left, right, shift+up, shift+down, shift+left, shift+right',
    (e) => {
      const { selectedIds, elements, updateElements } = useCanvasStore.getState();
      if (selectedIds.length === 0) return;
      const step = e.shiftKey ? 10 : 1;
      const delta: Record<string, [number, number]> = {
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
      };
      const d = delta[e.key];
      if (!d) return;
      updateElements(
        selectedIds
          // Selection can go stale for a beat when a collaborator deletes
          // the element mid-nudge — skip ids that no longer resolve.
          .filter((id) => elements[id])
          .map((id) => {
            const el = elements[id];
            return { id, patch: { x: el.x + d[0], y: el.y + d[1] } };
          }),
      );
    },
    options,
  );

  // Reset zoom to 100%, keeping the screen center fixed.
  useHotkeys('mod+0', () => {
    const { viewport, setViewport } = useCanvasStore.getState();
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const worldX = (cx - viewport.x) / viewport.scale;
    const worldY = (cy - viewport.y) / viewport.scale;
    setViewport({ x: cx - worldX, y: cy - worldY, scale: 1 });
  }, options);
};
