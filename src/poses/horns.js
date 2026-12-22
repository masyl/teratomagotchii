/** Horns 🤘 — palm to the camera, hand leaning back 28° (fingertips away, as if raised overhead), so the thumb reads as a bar across the middle of the fist with the two curled knuckles above it. */
export default {
  id: 'horns',
  label: 'Horns',
  glyph: '🤘',
  pack: 'launch',
  sets: ['emoji'],
  tags: ['music', 'celebration', 'playful', 'italy', 'launch', 'sensitive'],
  description: 'Index and pinky up, thumb holding the others: rock on; aimed at someone in Italy, it calls them a cuckold.',
  hotspot: 'index_tip',
  facing: 'palm',
  brief: 'Sign of the horns: index and pinky straight up in a V, middle and ring curled tight onto the palm, thumb folded across them and pressing on their tips, holding them down. Palm toward the camera so the thumb lock reads; index tip is the cursor.',
  // Pitch + leans the fingertips away from the viewer: the thumb then crosses the middle of the
  // fist (not the bottom of two long finger loops), its top line joins the outline at the index
  // base, and the curled middle/ring read as two knuckle bumps between the horns. Roll 3 evens the V.
  root: [28, 178, 3],
  joints: {
    // Thumb comes off the palm (cmc flex) and lies across the curled fingertips; the extra
    // spread and IP flex carry the tip over the ring's tip so it reads as holding both.
    thumb_cmc: [45, -56, -65],
    thumb_mcp: [20, 0, -30],
    thumb_ip: [50, 0, 0],
    // The two horns: a little extra fan so the V reads symmetric.
    index_mcp: [0, 4, 0],
    pinky_cmc: [8, 0, 0],
    pinky_mcp: [0, 2, 0],
    // Curled middle and ring, tips resting on the palm, pressed together.
    middle_mcp: [85, -2, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [25, 0, 0],
    ring_cmc: [14, 0, 0],
    ring_mcp: [92, 5, 0],
    ring_pip: [100, 0, 0],
    ring_dip: [35, 0, 0],
  },
};
