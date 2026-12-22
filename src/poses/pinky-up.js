/**
 * Pinky Up — Japan: "girlfriend / lover / wife" (the raised thumb is "boyfriend"); teasing, it hints
 * at an affair when the person is married. Also the opening of a pinky promise.
 * Facing: back of the hand to the camera, as the gesture is shown: the pointer mark mirrored, with
 * the curled knuckles stepping down to the left of the raised pinky.
 */
export default {
  id: 'pinky-up',
  label: 'Pinky up',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['promise', 'love', 'counting', 'playful', 'japan', 'cultural'],
  description: 'Pinky raised from a fist: a pinky promise; in Japan, a girlfriend or a lover, and four or six in finger counting.',
  hotspot: 'pinky_tip',
  facing: 'back',
  brief: 'Pinky straight up, index/middle/ring curled tight so their knuckles read as a staircase of round bumps stepping down to the left, thumb resting against the side of the curled index (a rounded bump on the left edge). Back of the hand toward the camera, upright; the pinky is the tallest point by a clear margin and its tip is the hotspot.',
  // Pitch 20 tips the fingertips toward the viewer so the curled fingers show as knuckle bumps; the
  // 14° counter-clockwise roll lifts the pinky side, so the short pinky clears the knuckles by about
  // half its length and the bumps step down toward the thumb.
  root: [20, 0, 14],
  joints: {
    // Pinky: flex cancels the pitch and spread cancels the roll, so it stands vertical at full length.
    pinky_mcp: [20, -2, 0],
    // Curled fingers as in Fist: tips just touching the palm (more DIP buries them in it).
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
    // Thumb flat beside the palm, tip bent onto the side of the curled index: a round bump on the
    // left that touches the index without sinking into it.
    thumb_cmc: [0, -5, 0],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
};
