/**
 * Folded two — Japanese finger counting, the way people count for themselves: from an open hand,
 * each number folds one more digit into the palm, thumb first (5 is a fist), then the digits open
 * again from the pinky (6–10). Two folds the thumb and the index, so the hand shows two going down
 * and eight on the way back. Palm to the camera so the folded digits read as bars on the palm.
 */
export default {
  id: 'fold-two',
  label: 'Folded two',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['counting', 'calm', 'japan', 'cultural'],
  description: 'Thumb and index folded down, three fingers up: two, and eight on the way back, when counting on the fingers in Japan.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'Japanese finger counting two: the thumb folded across the palm and the index curled down over it, middle, ring and pinky straight up side by side. Palm toward the camera, upright: three finger bars beside a curled index whose knuckle and tip sit on the palm.',
  // As Four.
  root: [8, 175, 0],
  joints: {
    // Thumb folded across the palm (as in Four).
    thumb_cmc: [31, -40, -70],
    thumb_mcp: [35, 0, -30],
    thumb_ip: [-11, 0, 0],
    // Index curled down over the thumb, the fan closed so it folds straight.
    index_mcp: [80, -8, 0],
    index_pip: [90, 0, 0],
    index_dip: [30, 0, 0],
    // Three fingers up, the fan closed most of the way.
    middle_mcp: [0, -1, 0],
    ring_mcp: [0, 2, 0],
    pinky_mcp: [0, 5, 0],
  },
};
