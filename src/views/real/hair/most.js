/** Of a level's hairs: at most how many the patches and the single ones have together, and how many are down. */
export const mostOf = (hairs) => Math.round(1700 + 0.2 * hairs);
export const downOf = (hairs) => Math.round(0.45 * hairs);
