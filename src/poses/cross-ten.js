/**
 * Crossed ten — Chinese counting: one way to show ten on one hand is the middle finger crossed
 * over the extended index, shown to the observer (others are a fist, or two crossed index fingers
 * on two hands). The shape is the crossed fingers of luck (🤞), whose readings come with it: a
 * lie when hidden, rude in Vietnam when aimed at someone (cultural.md D4).
 * Palm to the camera: the index in front, the middle crossing behind it, a clear X over the fist.
 */
export default {
  id: 'cross-ten',
  label: 'Crossed ten',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['counting', 'luck', 'calm', 'china', 'cultural', 'sensitive'],
  description: 'Middle finger crossed over the index, an X like 十: ten in Chinese counting; elsewhere, fingers crossed for luck.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'Chinese counting ten: index and middle raised and crossed, the middle wrapped over the back of the index so the two make an X above the knuckles; ring and pinky curled, the thumb folded over them. Palm toward the camera, upright: the index crosses in front, both fingertips clear of each other at the top.',
  // Palm forward, turned 5° and tipped back 10° so the curled ring and pinky read as bars.
  root: [10, 175, 0],
  joints: {
    // Index leaning over toward the pinky side and a little palmar; middle hyperextended (dorsal)
    // and leaning toward the thumb side, so it passes behind the index (seen from the palm) without
    // cutting through it, crossing at the index's middle phalanx.
    index_mcp: [28, -24, 0],
    middle_mcp: [-22, 26, -10],
    middle_pip: [10, 0, 0],
    // Ring and pinky curled (as in Fist), the thumb over them.
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 7, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
    thumb_cmc: [48, -16, -70],
    thumb_mcp: [26, 0, -30],
    thumb_ip: [-13, 0, 0],
  },
};
