/** Half the Z's width and height (u): about a hand's width across, as signers draw it. */
const W = 30;
const H = 25;

/**
 * ASL Z trace — the motion of the letter Z (src/poses/asl-z.js, `motion: 'asl-z'`): from the index
 * handshape the fingertip draws a Z in the air, three strokes with a beat at each corner, then the
 * hand comes back. The path is authored in the signer's space (docs/research/collections/
 * sign-language.md §2 rule 4): the signer's right is the viewer's left, so from the front it reads
 * mirrored ("Ƨ": the top stroke runs to screen-left, the diagonal down to screen-right, the bottom
 * stroke to screen-left), as on printed charts; seen from behind (the signer's view) it is a Z.
 * Not listed in the Emotes panel and bound to no key: it plays when the letter is chosen.
 */
export default {
  id: 'asl-z',
  label: 'Letter Z trace',
  glyph: '',
  listed: false,
  description: "The index draws a Z in the air, in the signer's space: seen from the front the Z reads mirrored.",
  duration: 1.45,
  /** Reduced motion: halfway down the diagonal, the Z's centre — the plain handshape, held. */
  poster: 0.6,
  reduced: { hold: 0.6 },
  hotspot: 'float',
  /** The handshape and facing of the letter, so it also reads played over another pose. */
  set: { pose: 'asl-z', facing: [20, 178, 2] },
  /** The small leans turn about the index fingertip, so they never bend the Z it draws. */
  pivot: [-29, 100, 0],
  recenter: { at: [0.2, 0.42, 0.72, 0.99] },
  keys: [
    // To the start: the signer's upper left (screen upper right), leaning into the first stroke.
    { t: 0.2, ease: 'cubicInOut', set: 1, offset: [W, H, 0], rotate: [0, 0, -3] },
    // Top stroke, then a beat on the corner.
    { t: 0.42, ease: 'cubicInOut', hold: 0.05, offset: [-W, H, 0], rotate: [0, 0, 4] },
    // The diagonal down across, a beat.
    { t: 0.72, ease: 'cubicInOut', hold: 0.05, offset: [W, -H, 0], rotate: [0, 0, -4] },
    // Bottom stroke, held a moment on the last corner before the hand comes home.
    { t: 0.99, ease: 'cubicInOut', hold: 0.14, set: 1, offset: [-W, -H, 0], rotate: [0, 0, 3] },
  ],
  out: 'cubicInOut',
  events: [{ t: 0.99, type: 'beat' }],
};
