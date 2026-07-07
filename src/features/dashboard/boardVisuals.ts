/**
 * Deterministic gradient/variant picker shared by the board thumbnail and
 * any other place that needs a stable per-board color.
 */
export const GRADIENTS = [
  'from-indigo-500/70 to-sky-400/70',
  'from-emerald-500/70 to-teal-400/70',
  'from-amber-500/70 to-orange-400/70',
  'from-rose-500/70 to-pink-400/70',
  'from-violet-500/70 to-purple-400/70',
  'from-cyan-500/70 to-blue-400/70',
];

export const hashOf = (id: string): number => {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(hash);
};

export const gradientFor = (id: string): string => GRADIENTS[hashOf(id) % GRADIENTS.length];

/** Number of hand-drawn doodle sheets in /public/doodles. */
export const DOODLE_COUNT = 4;

/**
 * Deterministic doodle sheet for a board — one of the line-art JPGs in
 * /public/doodles, so every board gets a stable, distinct sketch preview.
 */
export const doodleFor = (id: string): string =>
  `/doodles/doodle-${(hashOf(id) % DOODLE_COUNT) + 1}.jpg`;

/**
 * Normalize a stored thumbnail URL for use in an <img>.
 *
 * Legacy boards stored a raw `drive.google.com/thumbnail?id=…` (or `uc?id=`)
 * URL, which Google now 401/403s when hot-linked from an <img>. Rewrite
 * those to our own same-origin Drive proxy (`/api/files/drive/:id`), which
 * streams the file with the server's OAuth credentials. New uploads already
 * store the proxy path, so they pass through untouched.
 */
export const resolveThumbnailUrl = (url: string): string => {
  const match = /(?:drive\.google\.com)\/(?:thumbnail|uc)\?[^]*?\bid=([\w-]+)/.exec(url);
  return match ? `/api/files/drive/${match[1]}` : url;
};
