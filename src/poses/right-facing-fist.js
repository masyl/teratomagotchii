/**
 * Right-facing Fist 🤜 — a tight fist pointing to screen-right, thumb up, the back of the hand toward
 * the camera and the fingertips tipped toward it, so the backs of the curled fingers stand as four
 * knuckle bars along the leading (right) edge. Vendors draw the mirror image of 🤛 (a left hand,
 * thumb near). A right hand pointing right in that profile shows its pinky side instead, where the
 * stacked knuckles turn the leading edge into an ink lump and the fist reads as a blob; from below,
 * the curled pinky and ring leave ink blots. Seen from the back, the fist is clean and still leads
 * with its knuckles: the right hand of a fist bump seen from its outside.
 */
export default {
  id: 'right-facing-fist',
  label: 'Right-facing fist',
  glyph: '🤜',
  pack: 'emoji',
  tags: ['punch', 'greeting', 'celebration', 'friendly', 'emoji'],
  description: 'A fist reaching right, the other half of a fist bump: hello, respect or nice one.',
  hotspot: 'middle_pip_knuckle',
  facing: 'back',
  brief: 'Right-facing fist / fist bump: a tight fist pointing to screen-right, thumb up (hidden behind the fist), the back of the hand toward the camera and turned a little toward the pinky side. The backs of the curled fingers form four knuckle bars stacked along the leading edge on the right; the smooth back of the hand and the wrist on the left. Hotspot: the middle finger PIP knuckle, centre of the leading edge.',
  // Roll −90 points the fingers right with the thumb up; pitch 55 tips the fingertips toward the
  // camera so the finger backs show as bars; yaw −20 turns the pinky side forward a touch, which
  // keeps the knuckle creases clear of stray ink dots (yaw +15…+35 leaves dots on the back).
  root: [55, -20, -90],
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
