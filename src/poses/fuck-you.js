/**
 * Fuck You 🖕 — back of the hand to the camera (as the recipient sees it), square on, fingertips
 * tipped ~28° toward the viewer so the curled index/ring/pinky rise as knuckle bumps around the
 * upright middle finger. The thumb rests against the side of the curled index and shows as a clean
 * rounded bump on the left edge (folding it across the palm puckers the left palm edge instead).
 */
export default {
  id: 'fuck-you',
  label: 'Fuck you',
  glyph: '🖕',
  pack: 'launch',
  sets: ['emoji'],
  tags: ['insult', 'hostile', 'defiant', 'launch', 'rude'],
  description: 'Middle finger raised from a fist, back of the hand out: an obscene insult almost everywhere.',
  hotspot: 'middle_tip',
  facing: 'back',
  brief: 'Middle finger straight up, index/ring/pinky curled tight (fingertips resting on the palm), thumb folded against the side of the curled index (a rounded bump on the left edge, not sticking out). Back of the hand toward the camera (the gesture as the recipient sees it), tipped toward the viewer so the curled fingers read as knuckle bumps on either side of the middle finger.',
  root: [28, 0, 0],
  joints: {
    middle_mcp: [0, -2, 0],
    index_mcp: [55, -6, 0],
    index_pip: [112, 0, 0],
    index_dip: [15, 0, 0],
    ring_cmc: [6, 0, 0],
    ring_mcp: [65, 4, 0],
    ring_pip: [110, 0, 0],
    ring_dip: [46, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [50, 14, 0],
    pinky_pip: [115, 0, 0],
    pinky_dip: [70, 0, 0],
    thumb_cmc: [10, -19, 15],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
};
