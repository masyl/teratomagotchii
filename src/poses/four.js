/**
 * Four — four fingers up, the thumb folded across the palm: four in China and the US, and one (and
 * nine) when counting on the fingers in Japan, where the thumb folds first (cultural.md I7).
 * Palm to the camera, as a number is shown to someone: the folded thumb reads as a bar crossing
 * the palm, which the back of the hand would hide. Never animate it into a fist closing over the
 * tucked thumb: that is the Signal for Help (cultural.md I8, R9).
 */
export default {
  id: 'four',
  label: 'Four',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['counting', 'calm', 'china', 'japan', 'cultural', 'sensitive'],
  description: 'Four fingers up, the thumb folded across the palm: four in China and the US; one or nine counting to yourself in Japan.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'Counting four: index, middle, ring and pinky straight up side by side, touching, the thumb folded across the palm toward the ring finger. Palm toward the camera, upright, turned a touch: four clear finger bars over a palm crossed by the thumb.',
  // As Stop, less turned: yaw 175 keeps all four bars their full width; pitch 8 tips the palm up.
  root: [8, 175, 0],
  joints: {
    // The bind fan closed most of the way: four parallel bars that share their lines.
    index_mcp: [0, -3, 0],
    middle_mcp: [0, -1, 0],
    ring_mcp: [0, 2, 0],
    pinky_mcp: [0, 5, 0],
    // Thumb swung across the palm (spread and twist at their limits), bent at the MCP so it lies
    // on the palm toward the ring finger, its tip straightened a touch.
    thumb_cmc: [31, -40, -70],
    thumb_mcp: [35, 0, -30],
    thumb_ip: [-11, 0, 0],
  },
};
