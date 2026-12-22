/**
 * Point at You 🫵 — palm side in a 3/4, thumb up: the index aims at the viewer, 52° out of the
 * screen plane and off to the lower left, so it shows foreshortened in front of the curled fingers.
 * The vendor art draws the near fingertip oversized; the orthographic camera cannot, so the 3/4 and
 * the visible fist face carry the "toward you". Straighter at the camera (65°+) the index shrinks to
 * a nub lost among the knuckles; a back-of-hand view makes it one more bar among the curled fingers.
 */
export default {
  id: 'point-at-you',
  label: 'Point at you',
  glyph: '🫵',
  pack: 'emoji',
  tags: ['pointing', 'attention', 'emphatic', 'emoji', 'sensitive'],
  description: 'Index pointing straight at the viewer: you, your turn, or blame; pointing at people is rude in many cultures.',
  hotspot: 'index_tip',
  facing: 'side',
  brief: 'Index pointing at the viewer ("you!"): index straight, middle/ring/pinky curled tight, thumb folded over the curled middle finger. Seen in 3/4 from the palm side with the thumb up, so the index comes toward the camera foreshortened and points off to the lower left, the curled fingers stacked as bars below it. Index tip is the cursor, at the left extremity.',
  // Pitch −58 / yaw 159 turn the fingers toward the camera (and screen-left); roll 93 stands the
  // hand on its pinky edge, thumb up, so the curled fingers stack as bars under the index.
  root: [-58, 159, 93],
  joints: {
    // Index straight; spread −4 closes it a little onto the curled middle.
    index_mcp: [0, -4, 0],
    // Curled fingers as in the launch fist (tips resting on the palm, fan over-closed).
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
    // Thumb folded over the curled middle (the vendors' "F" thumb), clear of the index.
    thumb_cmc: [45, -30, -70],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
};
