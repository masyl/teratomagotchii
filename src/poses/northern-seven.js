/**
 * Northern seven — northern Chinese counting, the most common seven: the tips of the thumb, index
 * and middle pinched together, pointing up; ring and pinky folded (all five tips together, Pinched,
 * is seven too). Companion of the Southern seven.
 * Pinched's view and bud (thumb side, three-quarter from below the wrist): the thumb crosses up
 * from the heel to the index, the middle closes on them as the apex, and the ring and pinky fold
 * down behind as a short curl. Compromise, as in Pinched: the rig's short thumb meets the index
 * just below its tip and the middle tip sits beside them, not on the thumb (cultural.md E3, R1).
 */
export default {
  id: 'northern-seven',
  label: 'Northern seven',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['counting', 'calm', 'china', 'cultural'],
  description: 'Thumb, index and middle fingertips pinched together, pointing up: seven in northern Chinese counting.',
  hotspot: 'middle_tip',
  facing: 'side',
  brief: 'Northern Chinese seven: the thumb, index and middle fingertips gathered into one bud pointing up, the ring and pinky folded into the palm. Seen from the thumb side and a little from below the wrist, as Pinched: the thumb crossing up in front to the index, the middle tip as the apex, the folded ring and pinky low behind them.',
  // As Pinched, turned 16° further to the thumb side and leaned 3° more, so the folded ring and
  // pinky show as their own curl on the left instead of a stack of bars.
  root: [-130, 55, 170],
  joints: {
    // Thumb and index as in Pinched: the thumb pad pressed on the index just below its DIP.
    thumb_cmc: [23, -41, 0],
    thumb_mcp: [-2, 0, 0],
    thumb_ip: [0, 0, 0],
    index_mcp: [68, -30, -20],
    index_pip: [33, 0, 0],
    index_dip: [11, 0, 0],
    // Middle: flexed a little more than in Pinched, closed toward the index and untwisted, so its
    // tip presses on the index tip at the apex (one shared line, no wedge).
    middle_mcp: [52, 2, 0],
    middle_pip: [50, 0, 0],
    middle_dip: [18, 0, 0],
    // Ring and pinky folded into the palm, the tips resting on it.
    ring_cmc: [4, 0, 0],
    ring_mcp: [75, 6, 0],
    ring_pip: [105, 0, 0],
    ring_dip: [50, 0, 0],
    pinky_cmc: [8, 0, 0],
    pinky_mcp: [80, 10, 0],
    pinky_pip: [105, 0, 0],
    pinky_dip: [45, 0, 0],
  },
};
