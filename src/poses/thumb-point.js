/**
 * Thumb point — pointing with the thumb, the fingers curled: among Malays and Javanese (Malaysia,
 * Indonesia) the polite way to point, since pointing with the index is rude. Thumbs Up's fist and
 * facing turned 72° further clockwise: the wrist on the left, the thumb along the top pointing
 * right and a little up, the curled fingers stacked under it as four bars.
 */
export default {
  id: 'thumb-point',
  label: 'Thumb point',
  glyph: '',
  pack: 'cultural',
  tags: ['pointing', 'next', 'calm', 'southeast-asia', 'cultural'],
  description: 'Pointing with the thumb, fingers curled: the polite way to point in Malaysia and Indonesia.',
  hotspot: 'thumb_tip',
  facing: 'side',
  brief: 'Thumb point: all four fingers curled tight into a fist, the thumb straight out as its own bar, pointing to the right and a little up. Wrist on the left, the thumb along the top edge of the fist, the curled fingers stacked under it as four short bars (Thumbs Up turned onto its side). Thumb tip is the hotspot.',
  // Thumbs Up is [70, −5, −90]; 72° more clockwise lays the thumb down to the right, 18° above level.
  // Yaw −12 (not −5): turned on its side, the knuckle creases otherwise leave stray ink dots on the
  // back of the hand at 300–360 px.
  root: [70, -12, -162],
  joints: {
    // As Thumbs Up: the thumb straight and swung away from the index, its own bar.
    thumb_cmc: [0, 36, 0],
    index_mcp: [80, -13, 0],
    index_pip: [95, 0, 0],
    index_dip: [16, 0, 0],
    middle_mcp: [90, -4, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [12, 0, 0],
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 7, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
  },
};
