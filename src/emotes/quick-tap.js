/** When the fingertip meets the click point. */
const CONTACT = 0.11;
/** The click point: the index fingertip at contact (the hand cursor keeps it under the pointer). */
const SPOT = { marker: 'index_tip', at: CONTACT };

/**
 * Quick tap 👆 — the hand cursor's click: whatever the hand showed, it snaps into the pointer
 * handshape lifting the fingertip off the click point, drops it onto the spot (the index giving a
 * little), three short ink lines flick out above the fingertip, and after a beat it eases back to
 * what it was. A third of a second. The motion stays in the screen plane so it reads at cursor
 * size (a lean into the screen would only foreshorten). The hotspot is the click point.
 */
export default {
  id: 'quick-tap',
  label: 'Quick tap',
  glyph: '👆',
  key: 'q',
  description: 'A snappy click: the pointer finger taps the spot, three short motion lines flick out, and the hand springs back.',
  duration: 0.32,
  poster: CONTACT,
  reduced: { hold: 0.35 },
  hotspot: SPOT,
  /** Played where the hand is: no framing nudge, even when the motion lines meet the pose details. */
  fit: false,
  set: { pose: 'pointer', facing: { back: [22, 3, -4], palm: [-22, 180, 4] } },
  keys: [
    // Into the pointer shape, lifting the fingertip off the spot (in the screen plane, so it reads small).
    { t: 0.06, ease: 'quadOut', set: 1, offset: [0, 10, 0], joints: { index_mcp: [-4, 0, 0] } },
    // The tap, accelerating: the fingertip lands on the spot, the index giving a little.
    { t: CONTACT, ease: 'quadIn', offset: [0, -2, 0], joints: { index_mcp: [10, 0, 0], index_pip: [6, 0, 0] } },
    // A beat pressed, then (the implicit end key) it eases back to the hand it was.
    { t: 0.15, ease: 'linear', set: 1, offset: [0, -2, 0], joints: { index_mcp: [10, 0, 0], index_pip: [6, 0, 0] } },
  ],
  out: 'cubicInOut',
  overlays: [{ type: 'ticks', t: CONTACT, anchor: SPOT, count: 3, fan: [35, 145], r0: 16, len: 10, grow: 5, hold: 0.04, life: 0.19 }],
  events: [{ t: CONTACT, type: 'contact' }],
};
