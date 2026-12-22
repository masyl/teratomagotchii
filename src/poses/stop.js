/** Stop ✋ — palm to the camera, yawed 15° so the thumb side comes forward, palm tipped up a touch, near upright. */
export default {
  id: 'stop',
  label: 'Stop',
  glyph: '✋',
  pack: 'launch',
  sets: ['emoji'],
  tags: ['stop', 'greeting', 'wait', 'emphatic', 'launch'],
  description: "Flat palm raised toward you, fingers together: stop or wait, a hello, or 'talk to the hand'.",
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: "Raised hand, 'talk to the hand'. All four fingers straight and pressed together (adducted, touching), thumb alongside the index, slightly away. Palm flat toward the camera, upright; a small turn and tilt for depth, never enough to hide a finger.",
  // Yaw 165, not 150: a 30° turn thins the fingers below the icon's chunky bars and leaves the
  // three-quarter view nearly edge-on. pitch + with the palm forward tips the fingertips away from
  // the camera (palm faces slightly up, a "push"); roll 4 cancels the lean that pitch + yaw add.
  root: [8, 165, 4],
  joints: {
    // Thumb a little in front of the palm, fanned slightly off the index; enough flex that its base
    // overlaps the palm with a clear crease line (a thumb, not a mitten stub). Tip bent back a
    // touch like a firm "stop".
    thumb_cmc: [14, -8, -15],
    thumb_mcp: [-10, 0, 0],
    thumb_ip: [-10, 0, 0],
    // Close the bind fan so the four fingers stand parallel and touching.
    index_mcp: [0, -8, 0],
    middle_mcp: [0, -2, 0],
    ring_cmc: [3, 0, 0],
    ring_mcp: [0, 5, 0],
    pinky_cmc: [6, 0, 0],
    pinky_mcp: [0, 12, 0],
  },
};
