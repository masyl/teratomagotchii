/**
 * Reversed V — the V sign with the back of the hand to the viewer (the "two-fingered salute"): an
 * insult in the UK, Ireland, Australia, New Zealand and South Africa. The palm-out V is Peace.
 * Back of the hand to the camera, tipped toward the viewer so the curled ring and pinky rise as
 * knuckle bumps beside the V; the thumb rests against the side of the fist as in Fuck You.
 */
export default {
  id: 'reversed-v',
  label: 'Reversed V',
  glyph: '',
  pack: 'cultural',
  tags: ['insult', 'defiant', 'hostile', 'uk', 'cultural', 'rude'],
  description: 'A V with the back of the hand out: an insult in the UK, Ireland, Australia, New Zealand and South Africa.',
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'Reversed V: index and middle straight up in a clear V, ring and pinky curled tight, the thumb folded against the side of the fist (a rounded bump low on the left edge). Back of the hand toward the camera (the side the insult shows), upright, tipped toward the viewer so the curled fingers read as knuckle bumps to the right of the V.',
  // Pitch 22 tips the fingertips toward the viewer: the curled ring and pinky show as knuckle bumps
  // (square on they flatten into the back), the V stays almost full length.
  root: [22, 0, 0],
  joints: {
    // The V: opened symmetrically from the bind fan (index 17° to the thumb side, middle 7° the other
    // way), the same ~25° opening as Peace.
    index_mcp: [0, 9, 0],
    middle_mcp: [0, -9, 0],
    // Curled as in Fist: tips resting on the palm, fan over-closed.
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 7, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
    // Thumb against the side of the fist, its tip bent in (as in Fuck You): from the back it is a
    // rounded bump on the left edge, not across the palm.
    thumb_cmc: [10, -19, 15],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
};
