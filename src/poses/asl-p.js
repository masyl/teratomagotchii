/**
 * ASL P — the K handshape turned down: palm down, the index pointing forward, the middle finger
 * pointing down, the thumb's tip against the middle finger (docs/research/collections/sign-language.md
 * §3a). Seen from the thumb side, as charts draw it (Handspeak: "signer's perspective"), so the
 * forward index is not foreshortened to a dot.
 */
export default {
  id: 'asl-p',
  label: 'ASL P',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter P in ASL fingerspelling: K turned down, index pointing forward and middle finger pointing down.',
  hotspot: 'index_tip',
  facing: 'side',
  brief: 'ASL P: the K handshape with the palm down: index pointing forward (screen-left, level), middle finger bent down from the knuckle, the thumb tip against the base of the middle finger between the two; ring and pinky curled. Seen from the thumb side, back of the hand on top: an index bar and a middle bar hanging from it, the thumb between.',
  review: {
    status: 'unreviewed',
    note: 'Draft, not reviewed by a Deaf signer. Side view (thumb side) instead of the viewer\'s front, where the index points straight at the camera. Inherits K\'s thumb: it meets the base of the middle finger.',
  },
  // Hand turned so the fingers point screen-left, the palm down and the thumb side to the camera.
  root: [-45, 90, 35],
  joints: {
    // Index straight: the forward bar.
    index_mcp: [0, -2, 0],
    // Middle bent down at the knuckle: the hanging bar.
    middle_mcp: [75, -10, 0],
    // Thumb as in K: up between the two, its tip on the middle finger's base.
    thumb_cmc: [28, -55, 0],
    thumb_mcp: [-25, 0, 0],
    thumb_ip: [-25, 0, 0],
    // Ring and pinky curled.
    ring_cmc: [13, 0, 0],
    ring_mcp: [85, -4, 5],
    ring_pip: [100, 0, 0],
    ring_dip: [55, 0, 0],
    pinky_cmc: [14, 3, 0],
    pinky_mcp: [85, 6, 0],
    pinky_pip: [100, 0, 0],
    pinky_dip: [55, 0, 0],
  },
};
