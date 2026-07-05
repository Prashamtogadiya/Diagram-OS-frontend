/**
 * Canvas engine constants.
 */
export const GRID_SIZE = 20;
export const MIN_SCALE = 0.05;
export const MAX_SCALE = 8;
export const ZOOM_STEP = 1.1;

/** Padding applied around content when exporting / zoom-to-fit. */
export const CONTENT_PADDING = 80;

/** Inner padding of standalone text elements (canvas + inline editor). */
export const TEXT_PADDING = 8;

/** Default style applied to newly created elements. */
export const DEFAULT_STYLE = {
  stroke: '#6366f1',
  fill: 'transparent',
  strokeWidth: 2,
  strokeStyle: 'solid' as const,
  fontSize: 16,
  cornerRadius: 8,
};

export const STICKY_COLORS = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#fed7aa', '#ddd6fe'];

export const CODE_LANGUAGES = [
  'typescript',
  'javascript',
  'java',
  'go',
  'python',
  'rust',
  'sql',
  'json',
  'yaml',
  'bash',
] as const;
