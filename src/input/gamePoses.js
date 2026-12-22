import fist from '../poses/fist.js';
import palmDown from '../poses/palm-down.js';
import pinching from '../poses/pinching.js';
import pointer from '../poses/pointer.js';
import splayed from '../poses/splayed.js';
import { lerp } from '../util/math.js';

/**
 * The poses the game uses (ARCHITECTURE §6.2): the kept library's joints under first-person roots.
 * Always hand these objects themselves to hand.setPose, never a copy. Right-hand authoring.
 */

const ZERO = [0, 0, 0];

/** Joints `t` of the way from pose `a` to pose `b`, with some of them replaced. */
function mix(a, b, t, joints = {}) {
  const out = {};
  for (const name of new Set([...Object.keys(a.joints), ...Object.keys(b.joints)])) {
    const from = a.joints[name] ?? ZERO;
    const to = b.joints[name] ?? ZERO;
    out[name] = from.map((v, i) => lerp(v, to[i], t));
  }
  return { ...out, ...joints };
}

const make = (id, root, hotspot, joints) => ({ id, root, hotspot, joints });

/** Held things are placed in the grip frame, so `grip` and `pinch` share one facing: thumb side up. */
const HOLD_ROOT = [-68, 12, -62];

export const GAME_POSES = {
  /** Over the scene with nothing under it: relaxed, the index leading a little. */
  idle: make('idle', [-52, 14, -8], 'index_tip', mix(palmDown, fist, 0.12, { index_mcp: [6, -4, 0], index_pip: [14, 0, 0], thumb_cmc: [14, -4, 0] })),
  /** Laid on the table: back up, fingers arched so their tips touch the wood. */
  rest: make('rest', [-82, 18, -4], 'palm_center', mix(palmDown, fist, 0.08, { thumb_cmc: [4, 4, 0], thumb_mcp: [8, 0, 0], thumb_ip: [12, 0, 0] })),
  /** Open over something it could take. */
  reach: make('reach', [-58, 12, -14], 'pinch', mix(splayed, fist, 0.26, { thumb_cmc: [32, 0, -20], thumb_mcp: [10, 0, 0], thumb_ip: [12, 0, 0] })),
  /** Around a thick thing; hand.setGrasp closes it on thinner ones. */
  grip: make('grip', HOLD_ROOT, 'palm_center', mix(splayed, fist, 0.42, { thumb_cmc: [46, -4, -40], thumb_mcp: [14, 0, 0], thumb_ip: [20, 0, 0] })),
  /** Thumb and index on a thin handle, the other fingers half curled behind them. */
  pinch: make('pinch', HOLD_ROOT, 'palm_center', mix(pinching, palmDown, 0.22, { thumb_cmc: pinching.joints.thumb_cmc, thumb_mcp: pinching.joints.thumb_mcp, thumb_ip: pinching.joints.thumb_ip, index_mcp: pinching.joints.index_mcp, index_pip: pinching.joints.index_pip })),
  /** Palm turned inward, thumb up: one side of a two-hand hold. */
  cup: make('cup', [-74, 8, -78], 'palm_center', mix(palmDown, fist, 0.14, { thumb_cmc: [22, 6, 0], thumb_mcp: [8, 0, 0], thumb_ip: [8, 0, 0] })),
  /** Index out, the others curled. */
  poke: make('poke', [-62, 10, -8], 'index_tip', { ...pointer.joints, index_mcp: [10, -4, 0], index_pip: [8, 0, 0], thumb_cmc: [30, -10, -30] }),
  /** Flat hand for stroking and pressing. */
  flat: make('flat', [-70, 8, 0], 'middle_pad', mix(splayed, palmDown, 0.6)),
};
