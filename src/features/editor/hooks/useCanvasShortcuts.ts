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
  ['l', 'line'],
  ['a', 'arrow'],
  ['p', 'pencil'],
  ['b', 'brush'],
  ['t', 'text'],
  ['s', 'sticky'],
  ['f', 'frame'],
  ['c', 'connector'],
  ['e', 'eraser'],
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
};
