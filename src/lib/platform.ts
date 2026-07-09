/**
 * Mac uses ⌘ for its primary modifier; every other OS uses Ctrl. Shortcut
 * handlers already accept both (e.key ctrlKey || metaKey), so this only
 * controls what the hint text/icon shows.
 */
export const isMac =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/.test(navigator.userAgent);

export const modKey = isMac ? '⌘' : 'Ctrl';
