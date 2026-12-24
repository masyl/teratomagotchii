/** One colour as Toma sees it (src/vision/modes.js): a flat view passes its whole palette through it, and again when `vision` changes. */
import { DEFAULT_MODE, VISION_MODES } from '../../vision/modes.js';

const LUMA = [0.2126, 0.7152, 0.0722];

/** '#rrggbb' → '#rrggbb'. An unknown mode is the default one. */
export function seen(hex, mode) {
  const { matrix, saturation } = VISION_MODES[mode] ?? VISION_MODES[DEFAULT_MODE];
  const from = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const mixed = matrix.map((row) => Math.min(255, Math.max(0, row.reduce((sum, share, i) => sum + share * from[i], 0))));
  const grey = mixed.reduce((sum, value, i) => sum + value * LUMA[i], 0);
  return `#${mixed.map((value) => Math.round(grey + (value - grey) * saturation).toString(16).padStart(2, '0')).join('')}`;
}
