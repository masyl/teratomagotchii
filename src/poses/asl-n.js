/**
 * ASL N — index and middle folded down over the thumb, ring and pinky curled, the thumb's tip
 * showing between the middle and ring fingers (docs/research/collections/sign-language.md §3a).
 * Closest readable version on this rig: two long folded fingers over the thumb, its tip at the
 * bottom of the middle/ring gap.
 */
export default {
  id: 'asl-n',
  label: 'ASL N',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter N in ASL fingerspelling: two fingers folded over the thumb, its tip between middle and ring.',
  hotspot: 'index_pip_knuckle',
  facing: 'palm',
  brief: 'ASL N: index and middle folded down at the knuckles and middle joints, side by side, draped over the thumb that lies across the palm under them; ring and pinky curled tight; the thumb tip peeks out at the bottom between the middle and ring fingers. Palm toward the viewer, tipped back 20° and turned 5° so the two folded fingers read as two long bars beside two short ones.',
  review: {
    status: 'unreviewed',
    note: 'Draft, not reviewed by a Deaf signer. Approximation: the thumb tip reaches the middle/ring gap only at the bottom of the folded fingers; the count of folded fingers (2) carries the letter. See sign-language.md §5 gaps 1 and 3.',
  },
  root: [20, 185, 0],
  joints: {
    // Thumb across the palm under the folded fingers, tip against the curled ring finger.
    thumb_cmc: [44, -37, -70],
    thumb_mcp: [61, -9, -30],
    thumb_ip: [36, -10, 13],
    // Index and middle folded over it: two long bars.
    index_mcp: [60, -8, 0],
    index_pip: [95, 0, 0],
    index_dip: [40, 0, 0],
    middle_mcp: [60, -2, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [40, 0, 0],
    // Ring and pinky curled tight: two short bars.
    ring_cmc: [8, 0, 0],
    ring_mcp: [95, -4, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [25, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 8, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
  },
};
