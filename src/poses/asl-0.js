/**
 * ASL 0 — the O handshape: the fingers curve down onto the thumb tip.
 * Seen from the thumb side, tipped toward the viewer, so the index and thumb close a ring with
 * daylight in it. The research draft shows the pinky edge, but there the glove's thumb web fills
 * the O (the thumb is short) and the hand reads as a mitten.
 */
export default {
  id: 'asl-0',
  label: 'ASL 0',
  glyph: '',
  pack: 'asl-numbers',
  sets: ['lsq'],
  tags: ['counting', 'calm', 'asl', 'lsq', 'asl-numbers'],
  description: 'ASL zero: the fingers curve onto the thumb tip in an O, seen from the thumb side.',
  hotspot: 'thumb_tip',
  facing: 'side',
  brief: 'ASL number 0: all four fingers curved together, the index tip meeting the thumb tip in an O. Seen from the thumb side, tipped toward the viewer: the index and thumb close a round ring with daylight in it, the other curled fingers stacked behind the index.',
  // Yaw 80 shows the thumb side; pitch 20 tips the ring toward the viewer so its hole opens up
  // (on the rendered glove it is the largest daylight the thumb's reach allows).
  root: [20, 80, 8],
  joints: {
    // Index tip on the thumb tip (capsule gap −0.1 u). The other fingers curve less at the knuckle,
    // so their arcs stack above the index's with clear bands between them (closer, the bands merge
    // into a heavy ink cap at stage size; pulled down onto the thumb, the middle pokes out of the
    // stack in the side views).
    thumb_cmc: [38, -20, -70],
    thumb_mcp: [7, 0, 0],
    thumb_ip: [3, 0, 0],
    index_mcp: [65, -8, 0],
    index_pip: [55, 0, 0],
    index_dip: [11, 0, 0],
    middle_mcp: [41, -2, 0],
    middle_pip: [65, 0, 0],
    middle_dip: [0, 0, 0],
    ring_mcp: [29, 5, 0],
    ring_pip: [65, 0, 0],
    ring_dip: [0, 0, 0],
    pinky_mcp: [17, 12, 0],
    pinky_pip: [55, 0, 0],
    pinky_dip: [11, 0, 0],
  },
  review: { status: 'unreviewed', note: 'Seen from the thumb side (the short thumb closes no hole from the pinky edge); only the index tip meets the thumb. Awaiting Deaf ASL and LSQ review.' },
};
