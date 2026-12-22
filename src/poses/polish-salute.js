/**
 * Polish salute — index and middle raised and pressed together, the thumb holding the ring and
 * pinky down: the Polish Armed Forces' two-finger salute (given at the brow) and the Cub Scout
 * salute of some associations ("the two ears of the wolf"). Not the UK "two-fingered salute",
 * which is the Reversed V. Palm to the camera, as it is shown, so the thumb crosses the palm.
 */
export default {
  id: 'polish-salute',
  label: 'Polish salute',
  glyph: '',
  pack: 'cultural',
  tags: ['salute', 'calm', 'poland', 'cultural'],
  description: 'Index and middle up and together, thumb on the curled fingers: the Polish two-finger salute, also a Cub Scout one.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'Two-finger salute: index and middle straight up, side by side and touching (one shared line between them), ring and pinky curled tight, the thumb folded across the palm with its tip pressed on the curled ring finger. Palm toward the camera, upright, turned a little so the thumb reads as a bar across the lower palm.',
  // Turned 5° (thumb side forward) like the Three-finger salute, tipped back 10° so the thumb reads
  // across the curled fingers; the raised fingers' flex cancels the pitch.
  root: [10, 175, 0],
  joints: {
    // The raised pair: flex cancels the root pitch, spread closes the bind fan so they touch.
    index_mcp: [10, -8, 0],
    middle_mcp: [10, -2, 0],
    // Ring and pinky curled down (as in Peace), so the thumb can reach the ring.
    ring_cmc: [13, 0, 0],
    ring_mcp: [85, -4, 5],
    ring_pip: [100, 0, 0],
    ring_dip: [55, 0, 0],
    pinky_cmc: [14, 3, 0],
    pinky_mcp: [85, 6, 0],
    pinky_pip: [100, 0, 0],
    pinky_dip: [55, 0, 0],
    // Thumb across the palm, tip pressed on the curled ring (Peace's thumb).
    thumb_cmc: [30, -54, -60],
    thumb_mcp: [60, -6, 0],
    thumb_ip: [15, 0, 0],
  },
};
