/**
 * Folded three — Japanese finger counting (see Folded two): three folds the thumb, the index and
 * the middle, leaving the ring and the pinky up; on the way back up from the fist it is seven.
 * Palm to the camera, as Folded two.
 */
export default {
  id: 'fold-three',
  label: 'Folded three',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['counting', 'calm', 'japan', 'cultural'],
  description: 'Ring and pinky up, the other three folded: three, and seven on the way back, when counting on the fingers in Japan.',
  hotspot: 'ring_tip',
  facing: 'palm',
  brief: 'Japanese finger counting three: the thumb folded across the palm, index and middle curled down over it, ring and pinky straight up side by side on the far side of the hand. Palm toward the camera, upright: two finger bars beside two curled fingers on the palm.',
  // As Four.
  root: [8, 175, 0],
  joints: {
    thumb_cmc: [31, -40, -70],
    thumb_mcp: [35, 0, -30],
    thumb_ip: [-11, 0, 0],
    // Index and middle curled down over the thumb, the middle a little less at the tip so the two
    // curls stay separate bumps.
    index_mcp: [80, -8, 0],
    index_pip: [90, 0, 0],
    index_dip: [30, 0, 0],
    middle_mcp: [85, -4, 0],
    middle_pip: [90, 0, 0],
    middle_dip: [25, 0, 0],
    // Ring and pinky up, touching at the base; the pinky leans out a little so its tip stands
    // clear of the ring and the two read as two bars at icon scale (pressed together, the shorter
    // pinky read as a stub of the ring).
    ring_mcp: [0, 0, 0],
    pinky_mcp: [0, -4, 0],
  },
};
