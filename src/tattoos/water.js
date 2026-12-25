/**
 * What water and pulling do to the paper of a tattoo, for every view (docs/TATTOOS.md part 6): how wet each of its SPOTS × SPOTS spots is, and what of the print
 * stays on him when the paper leaves him. Places on the paper are cm from its middle, to the right and up; the spots go row by row from the bottom left. No DOM.
 */
import { SIZE, SPOTS } from '../game/tattoos.js';

/** Half the paper's width, cm. */
export const PAPER = SIZE * 1.08;
/** How wide the sponge wets, cm; how much with each cm that it is rubbed, and with each second that it lies there. */
const WIDE = 1.15;
export const RUBBED = 0.55;
export const HELD = 1.3;
/** So much of the paper wet, and the rest drinks it. */
export const SOAKED = 0.9;
/** From so much of it wet it can be pulled off: what is dry then stays on the paper. From here to there it lets go of the print, of 1. */
export const EARLY = 0.35;
const LETS_GO = [0.2, 0.5];
/** Pulled faster than this, cm a second, the print tears. */
const FAST = 26;
/** Off when so much of the way across is peeled; that way, in SIZE. */
export const OFF = 0.86;
export const ACROSS = 2 * Math.SQRT2;

export const dry = () => ({ wet: new Uint8Array(SPOTS * SPOTS), soaked: 0 });
/** left: what is on him, a digit for each spot from the TOP left as the game has it; kept: what is still on the paper, as `wet` is. */
export const unpeeled = () => ({ left: Array(SPOTS * SPOTS).fill('f'), kept: new Uint8Array(SPOTS * SPOTS), lost: 0, isOff: false, torn: 0 });
const middleOf = (k, half) => (((k + 0.5) / SPOTS) * 2 - 1) * half;
/** How far a place is from the corner that is pulled, along the way across, cm. */
export const farFrom = ([cx, cy], x, y) => (Math.abs(x - cx * PAPER) + Math.abs(y - cy * PAPER)) * Math.SQRT1_2;

/** The sponge round a place of the paper: `on.wet` and `on.soaked` change. */
export function wetten(on, [x, y], much) {
  let sum = 0;
  for (let j = 0; j < SPOTS; j++) {
    for (let i = 0; i < SPOTS; i++) {
      const k = Math.max(0, 1.25 - Math.hypot(middleOf(i, PAPER) - x, middleOf(j, PAPER) - y) / WIDE);
      const at = j * SPOTS + i;
      on.wet[at] = Math.min(255, on.wet[at] + 255 * much * Math.min(1, k * 2));
      sum += on.wet[at];
    }
  }
  on.soaked = sum / 255 / on.wet.length;
}

/** The paper leaves him from one line across it to the next (cm from `on.corner`), so many cm a second: `on.left`, `kept`, `lost` and `torn` change. */
export function leave(on, from, till, pace, seed = 0) {
  const torn = Math.min(1, Math.max(0, pace / FAST - 1));
  const by = (i, j) => (Math.sin(i * 12.9898 + j * 78.233 + seed * 0.001) * 43758.5453) % 1;
  for (let j = 0; j < SPOTS; j++) {
    for (let i = 0; i < SPOTS; i++) {
      const d = farFrom(on.corner, middleOf(i, SIZE), middleOf(j, SIZE));
      if (d <= from || d > till) continue;
      const wet = on.wet[j * SPOTS + i] / 255;
      // In rags: some large, some small.
      const rag = Math.abs(by(i >> 2, j >> 2)) * 0.6 + Math.abs(by(i + 40, j)) * 0.4;
      const goes = torn > 0 && rag < 0.24 + 0.3 * torn ? 0 : Math.min(1, Math.max(0, (wet - LETS_GO[0]) / (LETS_GO[1] - LETS_GO[0])));
      if (goes > 0.99) continue;
      on.left[(SPOTS - 1 - j) * SPOTS + i] = Math.round(goes * 15).toString(16);
      on.kept[j * SPOTS + i] = 255 * (1 - goes);
      on.lost += 1;
    }
  }
  on.torn = Math.max(on.torn, torn);
}
