/** When the fingertip touches the ✕. */
const CONTACT = 0.6;
/** The ✕ sits just under the fingertip at contact, a little behind it so the finger covers it. */
const SPOT = { marker: 'index_tip', at: CONTACT, offset: [0, -5, -8] };

/**
 * Point down at ✕ 📍 — the hand turns over to point down (index out, the rest curled, as the
 * Pointer pose), an ink ✕ marks the spot under the fingertip, a small tap, a short hold, then back.
 * While it plays the hotspot is that spot: the hand cursor keeps the ✕ under the mouse. Named and
 * marked apart from the 'Point down' pose (👇), which only holds the shape.
 */
export default {
  id: 'point-down',
  label: 'Point down at ✕',
  glyph: '📍',
  key: 'd',
  description: 'Turns over to point down at a spot: an ink ✕ appears under the fingertip, a small tap, a hold, then back.',
  duration: 1.6,
  poster: 0.72,
  /** Thumbnail: coming off the tap, the ✕ clear under the fingertip, its ticks still out. */
  thumb: 0.67,
  reduced: { hold: 0.9 },
  hotspot: SPOT,
  set: { pose: 'pointer', facing: { back: [22, 3, -4], palm: [-22, 180, 4] } },
  pivot: 'palm',
  recenter: { at: CONTACT, include: ['target'] },
  keys: [
    // Wind up the other way, then turn over (clockwise), overshooting a touch.
    { t: 0.1, ease: 'quadOut', set: 0.25, rotate: [0, 0, 14] },
    { t: 0.38, ease: 'back(1.3)', set: 1, rotate: [0, 0, -180], offset: [0, 16, 0] },
    // A small tap: lift, touch the ✕, come off it.
    { t: 0.5, ease: 'quadOut', offset: [0, 20, 0] },
    { t: CONTACT, ease: 'quadIn', offset: [0, 0, 0] },
    { t: 0.72, ease: 'quadOut', offset: [0, 12, 0] },
    // Hold just clear of the ✕, then turn back.
    { t: 1.18, ease: 'sine', set: 1, rotate: [0, 0, -180], offset: [0, 13, 0] },
  ],
  out: 'cubicInOut',
  overlays: [
    { type: 'cross', anchor: SPOT, size: 12, tilt: 20, in: [0.34, 0.22], out: [1.2, 0.14] },
    { type: 'ticks', t: CONTACT, anchor: SPOT, tilt: 20, count: 3, fan: [205, 335], r0: 19, len: 7, life: 0.2, still: false },
  ],
  events: [{ t: CONTACT, type: 'contact' }],
};
