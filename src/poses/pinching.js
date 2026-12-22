/**
 * Pinching 🤏 — "a tiny bit": the index on top and the thumb under it both reaching to the left, a
 * small gap between their tips, like Apple's and Samsung's; middle, ring and pinky curled tight into
 * the palm, hidden behind the index. Seen from the back turned toward the thumb side: from the palm
 * side the curled fingers fill the gap.
 * The rig's short thumb only gets near the index tip when the index bends almost square at the
 * knuckle and the thumb swings far forward (opposed, flexed 74°): the two then point left one above
 * the other, the gap opening to the background between them (surfaces ~17 u apart, so the ink of
 * both outlines leaves a clear notch at the 6 u stroke, never a wedge).
 */
export default {
  id: 'pinching',
  label: 'Pinching',
  glyph: '🤏',
  pack: 'emoji',
  sets: ['cultural'],
  tags: ['small', 'wait', 'playful', 'emoji'],
  description: "Thumb and index held a hair apart: a tiny amount, 'just a little', or 'this close'.",
  hotspot: 'pinch',
  facing: 'side',
  brief: 'Pinching hand, "a little bit": index and thumb both pointing to the screen-left with a small, clearly open gap between their tips (the index above, the thumb below), middle/ring/pinky curled tight into the palm. Back of the hand turned to show the thumb side, the curled fingers hidden behind the index. Hotspot: the pinch point between the two pads.',
  // Yaw 60 shows the thumb side and the back (seen from the palm side the curled fingers fill the
  // gap), pitch 10 tips the fingertips toward the camera so the index lies level, leading left.
  root: [10, 60, 0],
  joints: {
    // Thumb swung far forward and toward the index, its tip bent back so the pad faces up.
    thumb_cmc: [74, -20, -24],
    thumb_mcp: [21, 0, 0],
    thumb_ip: [-20, 0, 0],
    // Index square at the knuckle and nearly straight beyond: a bar reaching left over the thumb.
    index_cmc: [8, 0, 0],
    index_mcp: [80, -15, 0],
    index_pip: [12, 0, 0],
    // Middle, ring and pinky curled tight, tucked behind the index from this side.
    middle_mcp: [90, -2, 0],
    middle_pip: [100, 0, 0],
    middle_dip: [45, 0, 0],
    ring_mcp: [92, 5, 0],
    ring_pip: [100, 0, 0],
    ring_dip: [45, 0, 0],
    pinky_cmc: [6, 0, 0],
    pinky_mcp: [95, 12, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [45, 0, 0],
  },
};
