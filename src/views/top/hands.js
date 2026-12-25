/**
 * Toma's two hands, seen from above: all that is ever seen of him. A hand is a few numbers (which way it points, how far each finger is bent), so one pose
 * goes over into another; it is drawn as one round shape in the four tones of his skin. The right one is written down, the left one is its mirror image.
 */
import { dithers } from './screen.js';
import { capsule, shadow, solid } from './solid.js';

const DEG = Math.PI / 180;
/** Knuckles, px from the middle of the back of the hand, forward is up; the lengths of the three parts of a finger, how thick it is. Index to little finger. */
const FINGERS = [
  { at: [-11.5, -10], long: [12, 8, 5.5], thick: 4.5 },
  { at: [-4, -13], long: [13.5, 9, 6], thick: 4.6 },
  { at: [3.8, -12], long: [12.5, 8.5, 5.5], thick: 4.4 },
  { at: [10.8, -7.5], long: [9.5, 6, 4.5], thick: 3.9 },
];
const THUMB = { at: [-9, 9], long: [12, 10, 6.5], thick: [6.4, 5, 4.2] };
const WRIST = [1, 24];
/** Px behind the wrist: it starts to dissolve, and is gone. */
const FADE = [-5, 13];

/** turn: where it points, degrees from straight up, to the right; fingers: [spread, bend] each, index first, degrees and 0..1; thumb: [away from the hand, bend]. */
export const POSES = {
  open: { turn: -24, fingers: [[-12, 0.16], [-3, 0.1], [5, 0.12], [15, 0.2]], thumb: [52, 0.15] },
  reach: { turn: -26, fingers: [[-10, 0.36], [-2, 0.32], [5, 0.36], [13, 0.44]], thumb: [40, 0.3] },
  grip: { turn: -30, fingers: [[-5, 0.5], [0, 0.48], [4, 0.52], [9, 0.58]], thumb: [30, 0.35] },
  pinch: { turn: -34, fingers: [[4, 0.5], [6, 0.74], [8, 0.84], [12, 0.9]], thumb: [12, 0.25] },
  press: { turn: -20, fingers: [[-9, 0.04], [-2, 0.02], [5, 0.03], [13, 0.06]], thumb: [32, 0.05] },
  stroke: { turn: -30, fingers: [[-5, 0.12], [-1, 0.08], [3, 0.1], [8, 0.16]], thumb: [34, 0.2] },
  point: { turn: -26, fingers: [[-3, 0.06], [2, 0.86], [6, 0.9], [10, 0.94]], thumb: [16, 0.7] },
  turnKnob: { turn: -20, fingers: [[2, 0.55], [2, 0.6], [2, 0.8], [6, 0.9]], thumb: [30, 0.55] },
  wring: { turn: -44, fingers: [[-2, 0.72], [0, 0.72], [2, 0.74], [5, 0.78]], thumb: [14, 0.6] },
  // Fingers under the water or in the mush, the thumb out of it; a hem pushed under; round him, one hand on each side.
  dip: { turn: -22, fingers: [[-4, 0.62], [0, 0.6], [3, 0.62], [7, 0.66]], thumb: [44, 0.2] },
  tuck: { turn: -52, fingers: [[-4, 0.2], [0, 0.18], [3, 0.2], [7, 0.26]], thumb: [20, 0.3] },
  cup: { turn: -38, fingers: [[-10, 0.34], [-3, 0.3], [4, 0.34], [11, 0.4]], thumb: [58, 0.2] },
  rest: { turn: -16, fingers: [[-8, 0.3], [-2, 0.26], [4, 0.3], [11, 0.38]], thumb: [40, 0.3] },
};
export const mixPose = (a, b, part) => {
  const mix = (from, to) => (Array.isArray(from) ? from.map((v, i) => mix(v, to[i])) : from + (to - from) * part);
  return { turn: mix(a.turn, b.turn), fingers: mix(a.fingers, b.fingers), thumb: mix(a.thumb, b.thumb) };
};

/** The capsules of a hand: [{ shape, tip }], in the hand's own frame turned to the screen's. put([x, y]) → the point on the screen. */
function partsOf(pose, side, [px, py]) {
  const flip = side === 'left' ? -1 : 1;
  const turn = pose.turn * DEG;
  const put = ([x, y]) => [px + flip * (x * Math.cos(turn) - y * Math.sin(turn)), py + x * Math.sin(turn) + y * Math.cos(turn)];
  const parts = [];
  const add = (a, za, ra, b, zb, rb, more = {}) => parts.push({ from: [...put(a), za, ra], to: [...put(b), zb, rb], ...more });
  // The back of the hand: the bones to the knuckles, thick enough to be one.
  FINGERS.forEach(({ at }, i) => add([WRIST[0] - 3.6 + i * 2.5, WRIST[1] - 3], -1, 6.6, [at[0] * 0.92, at[1] + 1.5], 6.5, 5.9, { palm: true }));
  const finger = (at, long, thick, angle, bend, z, own) => {
    let [x, y] = at;
    let pitch = 0;
    const joints = [];
    long.forEach((length, i) => {
      pitch = own.pitches[i] * bend;
      const reach = length * Math.cos(pitch * DEG);
      const to = [x + Math.sin(angle * DEG) * reach, y - Math.cos(angle * DEG) * reach];
      const low = Math.max(-6, z - length * Math.sin(pitch * DEG));
      const [r0, r1] = [Array.isArray(thick) ? thick[i] : thick * (1 - i * 0.07), Array.isArray(thick) ? (thick[i + 1] ?? thick[i] * 0.9) : thick * (1 - (i + 1) * 0.07)];
      add([x, y], z, r0, to, low, r1, { finger: own.id, joint: i, isTip: i === 2, seen: Math.cos(pitch * DEG) });
      joints.push([...put(to), low]);
      [x, y] = to;
      z = low;
    });
    return { tip: put([x, y]), joints };
  };
  const tips = FINGERS.map(({ at, long, thick }, i) => finger(at, long, thick, pose.fingers[i][0], pose.fingers[i][1], 6, { id: i, pitches: [62, 128, 165] }).tip);
  const thumb = finger(THUMB.at, THUMB.long, THUMB.thick, -pose.thumb[0], pose.thumb[1], 3, { id: 4, pitches: [20, 50, 75] }).tip;
  return { parts, put, tips, thumb };
}

/** Where the hand has to be for the middle of its fingertips to be at a point: a hand is aimed with these, never with its middle. */
export function handAt(pose, side, [x, y], by = 'tips') {
  const { tips, thumb } = partsOf(pose, side, [0, 0]);
  const points = by === 'pinch' ? [tips[0], thumb] : by === 'point' ? [tips[0]] : [tips[1], tips[2]];
  return [x - points.reduce((sum, point) => sum + point[0], 0) / points.length, y - points.reduce((sum, point) => sum + point[1], 0) / points.length];
}

/** Draws a hand, which dissolves at the wrist. at: the middle of its back, px; ground: how far from it its shadow falls, px, 0 for none. */
export function drawHand(screen, side, at, pose, { ground = 5 } = {}) {
  const { parts, put, tips, thumb } = partsOf(pose, side, at);
  const wrist = put(WRIST);
  const end = put([WRIST[0], WRIST[1] + FADE[1]]);
  const heel = capsule([...put([WRIST[0], WRIST[1] - 9]), 0, 7.8], [...end, 0, 7.4]);
  const shapes = parts.map((part) => ({ ...part, shape: capsule(part.from, part.to) }));
  // A knuckle stands out the more its finger is bent; the sinews run from there to the wrist.
  const knuckles = FINGERS.map(({ at: [x, y] }, i) => ({ at: put([x * 0.94, y + 1.5]), high: 0.55 + pose.fingers[i][1] * 1.5 }));
  const sinews = FINGERS.map(({ at: [x, y] }) => [put([x * 0.94, y + 4]), put([WRIST[0] + x * 0.2, WRIST[1] - 7])]);
  const all = [...parts.flatMap(({ from, to }) => [from, to]), [...end, 0, 9]];
  const box = [Math.floor(Math.min(...all.map(([x, , , r]) => x - r))), Math.floor(Math.min(...all.map(([, y, , r]) => y - r))), Math.ceil(Math.max(...all.map(([x, , , r]) => x + r))), Math.ceil(Math.max(...all.map(([, y, , r]) => y + r)))];
  const clip = [Math.max(-2, box[0]), Math.max(-2, box[1]), Math.min(screen.width + 1, box[2]), Math.min(screen.height + 1, box[3])];
  // Drawn back, out of the picture.
  if (clip[2] <= clip[0] || clip[3] <= clip[1]) return;
  const behind = (x, y) => ((x - wrist[0]) * (end[0] - wrist[0]) + (y - wrist[1]) * (end[1] - wrist[1])) / FADE[1];
  const share = (x, y) => Math.min(1, Math.max(0, (FADE[1] - behind(x, y)) / (FADE[1] - FADE[0])));
  if (ground) {
    const isOver = (x, y) => shapes.some(({ shape }) => shape(x, y) !== null);
    for (let y = clip[1]; y <= clip[3] + ground; y++) for (let x = clip[0]; x <= clip[2] + ground; x++) if (isOver(x - ground + 0.5, y - ground + 0.5)) shadow(screen, x + 0.5, y + 0.5, 0.9, 0.9, share(x - ground, y - ground));
  }
  const joined = (a, b, soft) => (a === null ? b : b === null ? a : Math.max(a, b) + Math.max(0, soft - Math.abs(a - b)) ** 2 / (4 * soft));
  const height = (x, y) => {
    let back = null;
    let fingers = null;
    for (const { shape, palm } of shapes) {
      const h = shape(x, y);
      if (h === null) continue;
      // The back is one surface, round toward its edges.
      if (palm) back = joined(back, 8 + (h - 9) * 0.62, 3.2);
      else fingers = Math.max(fingers ?? -Infinity, h);
    }
    const h = heel(x, y);
    // The heel goes over into it, and the knuckles stand out of it.
    back = joined(back, h === null ? null : 8 + (h - 9) * 0.66, 3);
    if (back !== null) {
      for (const { at: [kx, ky], high } of knuckles) back += high * Math.exp(-(((x - kx) ** 2 + (y - ky) ** 2) / 9));
      for (const [a, b] of sinews) {
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const part = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy);
        if (part > 0 && part < 1) back += 0.42 * (1 - part) * Math.exp(-((((x - a[0]) * dy - (y - a[1]) * dx) ** 2) / (dx * dx + dy * dy)) / 2.2);
      }
    }
    return back === null ? fingers : fingers === null ? back : joined(back, fingers, 1.6);
  };
  solid(screen, clip, height, { ramp: [8, 9, 10, 11], crease: 8, share });
  // A fold or two over each middle joint, then the nails.
  for (const { to, from, finger: id, joint, seen } of shapes) {
    if (id === undefined || joint !== 0 || seen < 0.6) continue;
    const [ux, uy] = ((d) => [(to[0] - from[0]) / d, (to[1] - from[1]) / d])(Math.hypot(to[0] - from[0], to[1] - from[1]) || 1);
    for (const [along, wide] of [[-1, 1.7], [1.4, 1.2]]) for (let i = -wide; i <= wide; i += 0.5) {
      const [x, y] = [Math.floor(to[0] + ux * along - uy * i), Math.floor(to[1] + uy * along + ux * i)];
      if ([10, 11].includes(screen.get(x, y)) && dithers(x, y, share(x, y))) screen.put(x, y, 9);
    }
  }
  for (const { from, to, isTip, seen } of shapes) {
    if (!isTip || seen < 0.25) continue;
    const [nx, ny] = [to[0] + (to[0] - from[0]) * 0.1, to[1] + (to[1] - from[1]) * 0.1];
    const [ux, uy] = ((d) => [(to[0] - from[0]) / d, (to[1] - from[1]) / d])(Math.hypot(to[0] - from[0], to[1] - from[1]) || 1);
    for (let y = Math.floor(ny - 5); y <= ny + 5; y++) {
      for (let x = Math.floor(nx - 5); x <= nx + 5; x++) {
        const [dx, dy] = [x + 0.5 - nx, y + 0.5 - ny];
        const [a, b] = [(dx * ux + dy * uy) / (3.1 * seen), (dx * -uy + dy * ux) / 2.3];
        const d = a * a + b * b;
        if (d < 1) screen.put(x, y, a < -0.45 ? 9 : 11);
      }
    }
  }
  return { tips, thumb, wrist };
}
