/** Wave 👋 — palm to the camera with the thumb on screen-right, as every vendor draws it, leaning 24° counter-clockwise (fingers up-left) and turned 4° for depth. */
export default {
  id: 'wave',
  label: 'Wave',
  glyph: '👋',
  pack: 'emoji',
  tags: ['greeting', 'farewell', 'friendly', 'emoji'],
  description: 'An open hand waving, tilted mid-swing: hello or goodbye.',
  // The middle fingertip is the top of the leaning hand.
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'Waving hand: open palm toward the camera, fingers relaxed and fanned with clear gaps, thumb out on screen-right. The whole hand leans counter-clockwise (~24°) so the fingers point up-left, mid-swing.',
  // Roll + leans the fingertips to screen-left (mid-swing); pitch 4 / yaw 176 give a hint of depth
  // without stacking the fingers into an ink band in the side view.
  root: [4, 176, 24],
  joints: {
    // Thumb a little more open than its rest: its own bar up and out on the right.
    thumb_cmc: [0, 10, 0],
    // Fanned wide enough (13–19° between neighbours) that every gap opens to the background just
    // above the crotch; a tighter fan leaves long ink wedges and slivers between the fingers.
    // A soft MCP/PIP curl keeps the hand relaxed rather than rigid.
    index_mcp: [2, 15, 0],
    index_pip: [4, 0, 0],
    middle_mcp: [2, 2, 0],
    middle_pip: [4, 0, 0],
    ring_mcp: [3, -9, 0],
    ring_pip: [6, 0, 0],
    pinky_mcp: [4, -15, 0],
    pinky_pip: [6, 0, 0],
  },
};
