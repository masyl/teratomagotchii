/** Vulcan salute 🖖 — palm to the camera with the thumb on screen-right, as the vendors draw it, upright, tipped back 8° and turned 5° for depth. */
export default {
  id: 'vulcan',
  label: 'Vulcan salute',
  glyph: '🖖',
  pack: 'emoji',
  tags: ['greeting', 'farewell', 'salute', 'playful', 'emoji'],
  description: "Fingers paired with a gap between middle and ring: the Star Trek salute, 'live long and prosper'.",
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'Vulcan salute ("live long and prosper"): palm toward the camera, upright, index and middle pressed together as one pair, ring and pinky pressed together as the other, a clear V gap between middle and ring, thumb straight out on screen-right.',
  root: [8, 175, 2],
  joints: {
    // Thumb swung well out (a touch palmar, twisted to square its edge): the third prong of the salute.
    thumb_cmc: [6, 14, -5],
    // Index + middle both at +12° from the hand axis (bind 8 / 2): parallel, touching, one line between.
    index_mcp: [0, 4, 0],
    middle_mcp: [0, 10, 0],
    // Ring + pinky both at −12° (bind −5 / −12): the 24° V opens between middle and ring.
    ring_mcp: [0, -7, 0],
    pinky_mcp: [0, 0, 0],
  },
};
