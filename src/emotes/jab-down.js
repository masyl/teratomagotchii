/** Hit times: three quick jabs and a bigger last one. */
const HITS = [0.42, 0.58, 0.74, 0.96];
const SPOT = { marker: 'index_tip', at: HITS[0], offset: [0, -5, -8] };

const round = (v) => Math.round(v * 1000) / 1000;

/** Each jab: pull back (anticipation), drive into the ✕ (accelerating), recoil off it. */
function jabKeys() {
  const keys = [];
  HITS.forEach((hit, i) => {
    const last = i === HITS.length - 1;
    const wind = last ? 0.1 : 0.06;
    const lean = i % 2 ? -5 : 5;
    keys.push({ t: round(hit - wind), ease: 'cubicOut', offset: [0, last ? 25 : 19, 0], rotate: [0, 0, -180 + lean] });
    keys.push({ t: hit, ease: 'expoIn', offset: [0, 0, 0], rotate: [0, 0, -180] });
    keys.push({ t: round(hit + (last ? 0.1 : 0.06)), ease: last ? 'overshoot' : 'snap', offset: [0, last ? 9 : 14, 0], rotate: [0, 0, -180 - lean * 0.8] });
  });
  return keys;
}

/** Ink at every hit: ticks that grow with the hits, and a ring on the last. */
function hitOverlays() {
  const overlays = HITS.map((t, i) => ({
    type: 'ticks',
    t,
    anchor: SPOT,
    tilt: 20,
    count: [3, 4, 4, 6][i],
    fan: i === 3 ? [180, 360] : [195, 345],
    r0: 17 + i,
    len: 7 + i,
    life: 0.2,
    still: i === 3,
  }));
  overlays.push({ type: 'ring', t: HITS[3], anchor: SPOT, tilt: 20, r: [10, 25], life: 0.24, still: false });
  return overlays;
}

/**
 * Aggressive point down at ✕ 💢 — the hand whips over to point down, then drives the fingertip
 * into the ✕ three times fast and once harder, each jab wound up and recoiling, with impact ticks
 * at the ✕; a glaring hold, then back. The hotspot is the ✕ while it plays.
 */
export default {
  id: 'jab-down',
  label: 'Aggressive point down at ✕',
  glyph: '💢',
  key: 'a',
  description: 'Whips over to point down at the ✕ and jabs it four times, hard and fast, with impact ticks; then back.',
  duration: 1.72,
  poster: HITS[3],
  reduced: { hold: 0.9 },
  hotspot: SPOT,
  set: { pose: 'pointer', facing: { back: [22, 3, -4], palm: [-22, 180, 4] } },
  pivot: 'palm',
  recenter: { at: [HITS[0], round(HITS[3] - 0.1)], include: ['target'], margin: 27 },
  keys: [
    // Crouch and wind the other way, then whip over, cocked high above the ✕.
    { t: 0.08, ease: 'quadOut', set: 0.3, rotate: [0, 0, 16], offset: [0, -4, 0] },
    { t: 0.27, ease: 'back(1.6)', set: 1, rotate: [0, 0, -180], offset: [0, 20, 0] },
    ...jabKeys(),
    // Glare at it.
    { t: 1.3, ease: 'sine', set: 1, rotate: [0, 0, -180], offset: [0, 11, 0] },
  ],
  out: 'cubicInOut',
  overlays: [{ type: 'cross', anchor: SPOT, size: 12, tilt: 20, in: [0.2, 0.14], out: [1.34, 0.14] }, ...hitOverlays()],
  events: HITS.map((t) => ({ t, type: 'contact' })),
};
