/**
 * Southern seven — coastal southern Chinese counting: 7 is the L of thumb and index with the index
 * pointing down. Loser L's handshape and palm-to-camera facing turned upside down (as the research
 * drafts it: C1's joints, a new root): the index hangs straight down, the thumb points left from
 * the top, the curled fingers' bars beside the index. Palm side, so it never reads as Point down
 * (the back of the hand, the thumb hanging to the right), and so the viewer sees a 7 the right way
 * round (bar on top, stroke down from its right end). An early draft showed the back ("back, rolled");
 * the source gives no palm direction (en.wikipedia.org/wiki/Chinese_number_gestures).
 */
export default {
  id: 'southern-seven',
  label: 'Southern seven',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['counting', 'calm', 'china', 'cultural'],
  description: 'Thumb out and index pointing down, an upside-down L: seven in coastal southern Chinese counting.',
  hotspot: 'index_tip',
  facing: 'palm',
  brief: 'Southern Chinese seven: index straight down and thumb straight out to the side at a right angle (an upside-down L: the index the upright, the thumb the bar across the top pointing screen-left), middle/ring/pinky curled tight beside the index. Palm toward the camera, wrist at the top.',
  // Loser L ([20, 180, 5]) turned 180° on screen.
  root: [20, 180, -175],
  joints: {
    thumb_cmc: [15, 55, -30],
    thumb_mcp: [0, -15, 0],
    thumb_ip: [0, -10, 0],
    index_mcp: [20, -6, 0],
    middle_mcp: [85, -2, 0],
    middle_pip: [85, 0, 0],
    middle_dip: [50, 0, 0],
    ring_mcp: [95, 5, 0],
    ring_pip: [80, 0, 0],
    ring_dip: [30, 0, 0],
    pinky_cmc: [8, 2, 0],
    pinky_mcp: [100, 10, -10],
    pinky_pip: [55, 0, 0],
    pinky_dip: [50, 0, 0],
  },
};
