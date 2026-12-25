/**
 * How much of the room the desk still sees round him (docs/BODY.md 7.1): black where he lies on it, dark in the gap under his roll, and nothing left of it a hand
 * away. Worked out once for a body, from the lowest and the highest that he is over each spot of the desk. Pure: no three.js.
 */

/** Spots to a side, and how far past him it goes, cm. */
export const SPOTS = 112;
const PAST = 10;
const SIDES = 14;
/** How far off it is looked, cm: close ones close together. */
const STEPS = Array.from({ length: 13 }, (_, i) => 0.18 * 1.42 ** i);

/** position: three numbers to a spot of his skin. → { data: 0 … 255 to a spot, how much is open; from: [x, z]; wide: cm of a side } */
export function contactOf(position, { least, most }) {
  const wide = Math.max(most[0] - least[0], most[2] - least[2]) + 2 * PAST;
  const from = [0, 2].map((a) => (least[a] + most[a] - wide) / 2);
  const cell = wide / SPOTS;
  const at = (x, z) => {
    const [i, j] = [Math.floor((x - from[0]) / cell), Math.floor((z - from[1]) / cell)];
    return i < 0 || j < 0 || i >= SPOTS || j >= SPOTS ? -1 : j * SPOTS + i;
  };
  const low = new Float32Array(SPOTS * SPOTS).fill(Infinity);
  const high = new Float32Array(SPOTS * SPOTS).fill(-1);
  for (let i = 0; i < position.length; i += 3) {
    const o = at(position[i], position[i + 2]);
    if (o < 0) continue;
    low[o] = Math.min(low[o], position[i + 1]);
    high[o] = Math.max(high[o], position[i + 1]);
  }
  // A coarse mesh leaves cells without a spot of it: they have what is beside them.
  for (const o of low.keys()) {
    if (high[o] >= 0) continue;
    const round = [o - 1, o + 1, o - SPOTS, o + SPOTS].filter((k) => k >= 0 && k < low.length && low[k] < Infinity && high[k] >= 0);
    if (round.length < 3) continue;
    low[o] = round.reduce((sum, k) => sum + low[k], 0) / round.length;
    high[o] = round.reduce((sum, k) => sum + high[k], 0) / round.length;
  }
  const sides = Array.from({ length: SIDES }, (_, i) => [Math.cos((i / SIDES) * 2 * Math.PI), Math.sin((i / SIDES) * 2 * Math.PI)]);
  const data = new Uint8Array(SPOTS * SPOTS);
  for (let j = 0; j < SPOTS; j++) for (let i = 0; i < SPOTS; i++) {
    const [x, z] = [from[0] + (i + 0.5) * cell, from[1] + (j + 0.5) * cell];
    let shut = 0;
    if (low[j * SPOTS + i] < 0.05) shut = SIDES;
    else for (const [c, s] of sides) {
      // He is one piece from there up: between the lowest and the steepest line of sight that meet him, nothing comes through.
      let [under, over] = [Infinity, 0];
      if (low[j * SPOTS + i] < Infinity) over = Infinity;
      for (const r of STEPS) {
        const o = at(x + c * r, z + s * r);
        if (o < 0 || high[o] < 0) continue;
        under = Math.min(under, low[o] / r);
        over = Math.max(over, high[o] / r);
      }
      if (under === Infinity) continue;
      const share = (t) => (t === Infinity ? 1 : (t * t) / (1 + t * t));
      shut += Math.max(0, share(over) - share(under));
    }
    data[j * SPOTS + i] = Math.round(255 * (1 - shut / SIDES));
  }
  return { data, from, wide };
}
