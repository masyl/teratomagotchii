/**
 * Downward eight — northern Chinese counting, the less common eight (the usual one is the L, Loser
 * L): index and middle pointing down and apart, the fingertips sometimes resting on a table. Peace's
 * handshape hung upside down, back of the hand to the camera, so the two fingers read as the legs of
 * an 八 (eight) and never as the V of Peace.
 */
export default {
  id: 'down-eight',
  label: 'Downward eight',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['counting', 'calm', 'china', 'cultural'],
  description: 'Index and middle pointing down and apart, like 八: eight in northern Chinese counting, beside the usual L.',
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'Northern Chinese eight (alternative form): index and middle straight and spread, pointing down like two legs, ring and pinky curled, the thumb over them. Back of the hand toward the camera, the wrist at the top: a round knuckle block with two long bars hanging from it in an inverted V.',
  // Upside down (roll 180), back to the camera; pitch 15 tips the fingertips toward the viewer so
  // the knuckles read as a block and the bars stay their full length.
  root: [15, 0, 180],
  joints: {
    // As Peace: the V and the curled ring/pinky with the thumb across them.
    index_mcp: [0, 11, 0],
    middle_mcp: [0, -10, 0],
    ring_cmc: [13, 0, 0],
    ring_mcp: [85, -4, 5],
    ring_pip: [100, 0, 0],
    ring_dip: [55, 0, 0],
    pinky_cmc: [14, 3, 0],
    pinky_mcp: [85, 6, 0],
    pinky_pip: [100, 0, 0],
    pinky_dip: [55, 0, 0],
    thumb_cmc: [30, -54, -60],
    thumb_mcp: [60, -6, 0],
    thumb_ip: [15, 0, 0],
  },
};
