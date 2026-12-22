/**
 * ASL M — index, middle and ring folded down over the thumb, the pinky curled; the thumb's tip
 * should show between the ring and the pinky (docs/research/collections/sign-language.md §3a).
 * The rig's thumb is too short to reach that gap, so this is the closest readable version: three
 * long folded fingers over a hidden thumb whose tip shows under the ring finger, by the pinky.
 */
export default {
  id: 'asl-m',
  label: 'ASL M',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter M in ASL fingerspelling: three fingers folded over the thumb, its tip showing by the pinky.',
  hotspot: 'index_pip_knuckle',
  facing: 'palm',
  brief: 'ASL M: index, middle and ring folded down at the knuckles and middle joints, side by side, draped over the thumb that lies across the palm under them; the pinky curled tighter and lower; the thumb tip peeks out at the bottom between the ring and the pinky. Palm toward the viewer, tipped back 20° and turned 10° so the three folded fingers read as three long bars and the pinky as a short one.',
  review: {
    status: 'unreviewed',
    note: 'Draft, not reviewed by a Deaf signer. Approximation: the rig\'s thumb cannot reach between the ring and pinky (it stops under the ring finger), so the pinky leans in to meet its tip; the count of folded fingers (3) carries the letter. See sign-language.md §5 gaps 1 and 3.',
  },
  // Tipped back 20° (seen a little from above): the folded fingers cover the thumb's body.
  root: [20, 190, 0],
  joints: {
    // Thumb across the palm, as far toward the pinky as it reaches, tip under the ring finger.
    thumb_cmc: [31, -60, -70],
    thumb_mcp: [31, -15, -30],
    thumb_ip: [34, -10, 9],
    // Index, middle, ring folded over it: long bars hanging in front of the thumb.
    index_mcp: [60, -8, 0],
    index_pip: [95, 0, 0],
    index_dip: [40, 0, 0],
    middle_mcp: [60, -4, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [40, 0, 0],
    ring_mcp: [60, -8, 0],
    ring_pip: [95, 0, 0],
    ring_dip: [40, 0, 0],
    // Pinky curled tight and low (cupped at the cmc), leaning in to meet the thumb tip (curled,
    // − spread brings its end toward the thumb): a short bump beside three long bars.
    pinky_cmc: [25, 0, 0],
    pinky_mcp: [100, -5, 0],
    pinky_pip: [110, 0, 0],
    pinky_dip: [40, 0, 0],
  },
};
