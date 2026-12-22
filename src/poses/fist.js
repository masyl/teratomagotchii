/** Fist ✊ — palm side to the camera, seen from below (so the thumb rides up over the index/middle bars) and turned 2° toward the pinky. */
export default {
  id: 'fist',
  label: 'Fist',
  glyph: '✊',
  pack: 'launch',
  sets: ['emoji'],
  tags: ['solidarity', 'protest', 'grab', 'defiant', 'launch', 'sensitive'],
  description: 'A raised fist, thumb across the curled fingers: solidarity and resistance, or strength and cheering.',
  hotspot: 'index_knuckle',
  facing: 'palm',
  brief: 'Raised fist. All four fingers curled tight into the palm (MCP ~90°, PIP ~100°, soft DIP), fingertips resting on the palm, so their middle phalanges form four bars on the front of the fist. Thumb wrapped across the lower ends of the index and middle bars. Curled-finger side toward the camera (like the ✊ emoji), slight 3/4 turn and a view from below so it reads as 3D. Hotspot: the top knuckle of the index.',
  root: [-30, 182, 6],
  joints: {
    // Glove fingers are short for the palm's thickness: the middle and distal phalanges fold flat
    // down the palm and the tips just touch it (more DIP would bury them).
    // Curled, a finger's middle phalanx points back down, so spread works in reverse on the bars:
    // over-closing the fan (index −13, pinky +17) splays the bar ends outward to meet the palm's
    // wider heel and keeps the side outlines from doubling into a thick band.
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
    // Thumb out of the palm and across the lower index/middle bars, tip resting on the middle finger.
    thumb_cmc: [45, -30, -70],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
};
