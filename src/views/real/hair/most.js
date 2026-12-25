/** Under so many he has few hairs, each of few pieces: for a phone. */
export const FEW = 5000;
/** Of a level's hairs: at most how many the patches and the single ones have together, and how many are down. */
export const mostOf = (hairs) => (hairs < FEW ? Math.round(0.45 * hairs) : Math.round(1700 + 0.2 * hairs));
export const downOf = (hairs) => Math.round((hairs < FEW ? 0.2 : 0.45) * hairs);
