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
