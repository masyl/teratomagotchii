/** Thumbs Down 👎 — 👍 with the forearm turned over: palm side 40° off the camera, wrist left, so the curled fingers show as four long bars on the right and the thumb points straight down. */
export default {
  id: 'thumbs-down',
  label: 'Thumbs down',
  glyph: '👎',
  pack: 'emoji',
  tags: ['disapproval', 'dislike', 'cancel', 'emoji'],
  description: "Thumb down from a fist: no, bad, or I don't like it.",
  hotspot: 'thumb_tip',
  facing: 'palm',
  brief: 'Thumbs down: all four fingers curled tight into a fist, thumb straight down. Wrist on the left, the curled fingers stacked as four horizontal bars on the right (palm side, the vertical flip of the vendor 👍). Thumb tip is the cursor.',
  // Pitch 140 / roll 90: pinky up, thumb down, fingertips toward the camera so the middle phalanges
  // lie across the palm as long bars. Yaw −5 narrows the heel a touch and clears a sliver between
  // the outline and the curled pinky at the top left.
  root: [140, -5, 90],
  joints: {
    thumb_cmc: [0, 30, 0],
    // Curled fingers as in the launch fist, with two contact fixes for this view: ring spread 4
    // (not 7) so the ring/middle line meets the right edge without a stub, and the pinky cupped
    // more at its cmc so its bar joins the top edge instead of leaving a white wedge.
    index_mcp: [80, -13, 0],
    index_pip: [95, 0, 0],
    index_dip: [16, 0, 0],
    middle_mcp: [90, -4, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [12, 0, 0],
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 4, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [18, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
  },
};
