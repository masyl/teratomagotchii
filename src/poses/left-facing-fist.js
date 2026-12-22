/**
 * Left-facing Fist 🤛 — the vendor view: a tight fist pointing to screen-left, palm down, seen from
 * the thumb side and a little from below. The back of the hand makes a flat top, the knuckles lead
 * on the left with the curled finger bars under them, the thumb lies across the front of the curled
 * index, and the heel trails off to the wrist on the right. Vendors draw a right hand here too, so
 * this is their silhouette. Half of a fist bump with Right-facing fist.
 */
export default {
  id: 'left-facing-fist',
  label: 'Left-facing fist',
  glyph: '🤛',
  pack: 'emoji',
  tags: ['punch', 'greeting', 'celebration', 'friendly', 'emoji'],
  description: 'A fist reaching left, half of a fist bump: hello, respect or nice one between friends.',
  hotspot: 'middle_knuckle',
  facing: 'side',
  brief: 'Left-facing fist / fist bump: a tight fist pointing to screen-left in profile, palm down, seen from the thumb side and slightly from below (like the vendor emoji). Flat top (back of the hand), the knuckles and curled finger bars leading on the left, the thumb across the front of the curled index, the heel tapering to the wrist on the right. Hotspot: the middle knuckle, top of the leading edge.',
  // Roll 90 points the fingers left; yaw 110 (20° past profile) turns the palm down and a little
  // toward the camera, so the curled bars show under the knuckles and the thumb is on the near side.
  // The launch fist's own facing turned a quarter (palm to the camera, bars running across) read as
  // a square fist at 48–64 px, with no direction.
  root: [0, 110, 90],
  joints: {
    // Curled fingers as in the launch fist (tips resting on the palm, fan over-closed).
    index_mcp: [80, -13, 0],
    index_pip: [95, 0, 0],
    index_dip: [16, 0, 0],
    middle_mcp: [90, -4, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [12, 0, 0],
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 7, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
    // Thumb wrapped across the middle phalanges of index and middle, as in the launch fist.
    thumb_cmc: [45, -30, -70],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
};
