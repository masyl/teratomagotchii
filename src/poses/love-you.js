/** Love you 🤟 — palm to the camera like the vendor emoji (thumb on screen-right), tipped back 22° so the curled middle/ring read as two folded bars between the index and pinky. */
export default {
  id: 'love-you',
  label: 'Love you',
  glyph: '🤟',
  pack: 'emoji',
  /** Also the ASL sign I-LOVE-YOU, one-handed with no movement: listed with the sign words. */
  sets: ['sign-words'],
  tags: ['love', 'like', 'friendly', 'asl', 'emoji'],
  description: "Thumb, index and pinky out: 'I love you' in American Sign Language, the letters I, L and Y at once.",
  hotspot: 'index_tip',
  facing: 'palm',
  brief: 'ASL "I love you": index and pinky straight up, middle and ring curled tight onto the palm, thumb extended out to the side (screen-right) with a clear crotch. Palm toward the camera, upright, tipped back a little so the two curled fingers read as folded bars. Unlike the horns, the thumb is out, not holding the curled fingers.',
  root: [22, 178, 3],
  joints: {
    // Thumb out and up-right, lifted off the palm plane (flex) and twisted so it stands as its own
    // bar with a crotch at the index base; MCP/IP hyperextended a touch for a cocked tip.
    thumb_cmc: [20, 0, -30],
    thumb_mcp: [-10, 0, 0],
    thumb_ip: [-10, 0, 0],
    // Index and pinky up, near parallel.
    index_mcp: [0, -2, 0],
    pinky_cmc: [8, 0, 0],
    pinky_mcp: [0, 6, 0],
    // Middle and ring curled tight, tips resting on the palm, pressed together.
    middle_mcp: [85, -2, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [25, 0, 0],
    ring_cmc: [14, 0, 0],
    ring_mcp: [92, 5, 0],
    ring_pip: [100, 0, 0],
    ring_dip: [35, 0, 0],
  },
};
