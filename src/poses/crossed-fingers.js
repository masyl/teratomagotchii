/**
 * Crossed fingers 🤞 — palm to the camera like the vendors, a small clockwise tilt: the middle
 * finger crossed over the back of the index (so from the palm side the index is in front), ring and
 * pinky curled with the thumb across them as in Peace.
 * The crossing is made at the knuckles: the index swings toward the middle and bends toward the
 * camera, the middle swings toward the index and bends back, so the two pass each other with depth
 * between them (one line where the front finger covers the other, no interpenetration) and their
 * tips part again above the crossing.
 */
export default {
  id: 'crossed-fingers',
  label: 'Crossed fingers',
  glyph: '🤞',
  pack: 'emoji',
  tags: ['luck', 'friendly', 'emoji', 'sensitive'],
  description: 'Middle finger crossed over the index: good luck or a hopeful wish; hidden, a lie; rude in Vietnam.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'Crossed fingers: index and middle raised and crossed, the middle over the back of the index (from the palm side the index is in front), their tips apart above the crossing; ring and pinky curled, thumb across them. Palm toward the camera, a small clockwise tilt. Hotspot: the middle fingertip, the highest point.',
  // As Peace: palm to the camera, tipped back a little so the thumb reads across the curled ring and
  // pinky; roll −5 is the vendors' small clockwise tilt (more stands both fingers to the right and
  // the X closes up).
  root: [10, 170, -5],
  joints: {
    // Thumb across the curled ring and pinky (Peace's).
    thumb_cmc: [30, -54, -60],
    thumb_mcp: [60, -6, 0],
    thumb_ip: [15, 0, 0],
    // Index toward the middle and toward the camera (in front at the crossing), leaning left above it.
    index_mcp: [18, -28, 0],
    index_pip: [6, 0, 0],
    // Middle toward the index and bent back (behind at the crossing), its tip out to the right.
    middle_mcp: [-12, 20, 0],
    middle_pip: [-4, 0, 0],
    // Ring and pinky curled tight (Peace's).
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
