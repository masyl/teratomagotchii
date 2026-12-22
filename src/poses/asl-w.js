/** ASL letter W — index, middle and ring up and spread, palm to the viewer, thumb holding the pinky. */
export default {
  id: 'asl-w',
  label: 'ASL W',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['letter', 'fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'ASL fingerspelling W: index, middle and ring up and spread apart, the thumb tip holding the curled pinky.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'ASL W: index, middle and ring extended and spread apart like a W, pinky curled, the thumb tip pressed on the pinky. Palm toward the viewer, upright.',
  review: { status: 'unreviewed', note: 'Thumb tip on the curled pinky, as in the number 6; the fingers fanned wider than bind to read as a W.' },
  // Turned 5° off square (thumb side forward), as the Three-finger salute: square on, the thumb's
  // top edge grazes the palm's edge under the index knuckle and the outlines merge into a wedge of ink.
  root: [0, 175, 0],
  joints: {
    // The three raised fingers fanned a little wider than bind, so they read as the strokes of a W.
    index_mcp: [0, 7, 0],
    middle_mcp: [0, 0, 0],
    ring_mcp: [0, -7, 0],
    // Pinky and thumb as in the Three-finger salute: the pinky cupped and swung toward the thumb,
    // which reaches across the palm (spread and twist at their limits) and presses its tip on it.
    pinky_cmc: [21, 6, 0],
    pinky_mcp: [91, 18, 20],
    pinky_pip: [105, 0, 0],
    pinky_dip: [44, 0, 0],
    thumb_cmc: [18, -60, -70],
    thumb_mcp: [53, 0, 0],
    thumb_ip: [-15, 0, 0],
  },
};
