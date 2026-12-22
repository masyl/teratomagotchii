/** Thumbs Up 👍 — thumb side up, back of the hand to screen-left, fingertips turned 70° toward the camera so the curled fingers stack as four bars on the right (wrist left, like the vendor emoji). */
export default {
  id: 'thumbs-up',
  label: 'Thumbs up',
  glyph: '👍',
  pack: 'emoji',
  tags: ['approval', 'like', 'done', 'friendly', 'emoji', 'sensitive'],
  description: 'Thumb up from a fist: good, yes or done; an insult in Iran and, reportedly, in a few other places.',
  hotspot: 'thumb_tip',
  facing: 'side',
  brief: 'Thumbs up: all four fingers curled tight into a fist, thumb straight up as its own bar. Wrist on the left, the curled fingers stacked as four horizontal bars on the right (a 3/4 between the back of the hand and the fist face, like the vendor emoji). Thumb tip is the cursor.',
  // Pitch 70 shows the backs of the curled fingers as long bars (at 45 they shrink to knuckle bumps);
  // roll −90 puts the thumb up. Yaw −5 is a hair of turn that keeps the knuckle creases from leaving
  // stray ink dots on the back of the hand at some render sizes (yaw 0 shows them at 300–500 px).
  root: [70, -5, -90],
  joints: {
    // Thumb straight, swung away from the index: it stands up as its own bar with a short crotch line.
    thumb_cmc: [0, 36, 0],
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
  },
};
