/** Raised back of hand 🤚 — back of the hand to the camera with the thumb on screen-left, as the vendors draw it (the mirror read of ✋ `stop`), upright with a slight turn for depth. */
export default {
  id: 'raised-back',
  label: 'Raised back',
  glyph: '🤚',
  pack: 'emoji',
  tags: ['ask', 'stop', 'wait', 'calm', 'emoji'],
  description: "The back of a raised hand, fingers together: asking for a turn to speak, or a calm 'hold on'.",
  hotspot: 'middle_tip',
  facing: 'back',
  brief: 'Raised back of hand: the back of the hand toward the camera, upright, four fingers straight and pressed together (one shared line between neighbours), thumb alongside the index and slightly away, on screen-left.',
  // Yaw + brings the thumb side forward a little, pitch + tips the fingertips a touch toward the
  // viewer, roll +1 cancels the slight clockwise lean they add so the middle finger stays vertical.
  // Bigger turns stack the fingers into an ink band in the side view.
  root: [6, 6, 1],
  joints: {
    // Thumb a little closer to the index than at rest and lifted off the palm plane, so it reads as
    // its own rounded bar beside the palm (not a flap) in the front and three-quarter views.
    thumb_cmc: [4, -6, 4],
    // Close the bind fan so the four fingers stand parallel and touching.
    index_mcp: [0, -8, 0],
    middle_mcp: [0, -2, 0],
    ring_mcp: [0, 5, 0],
    pinky_mcp: [0, 12, 0],
  },
};
