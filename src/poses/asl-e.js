/**
 * ASL E — fingerspelling, viewer's view: the fingers bent down so their tips rest on the thumb,
 * which lies across the palm under them. The rig's short thumb only reaches the fingertips low
 * on the palm, so the fingers curl further than in the real E: from the front it is close to a
 * fist, told apart by the thumb running straight under all four fingertips.
 */
export default {
  id: 'asl-e',
  label: 'ASL E',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter E of the ASL manual alphabet: fingertips bent down onto the thumb, which lies across the palm.',
  hotspot: 'index_pip_knuckle',
  facing: 'palm',
  brief: 'ASL letter E: the four fingers bent at the middle joints, fingertips resting on top of the thumb; the thumb folded across the palm just under the fingertips. Palm toward the viewer; the thumb reads as a horizontal bar under the four finger bars (not crossing them, as in S).',
  root: [-20, 180, 0],
  joints: {
    // Fingers bent at the knuckles and middle joints, tips coming down onto the thumb.
    index_mcp: [70, -8, 0],
    index_pip: [95, 0, 0],
    index_dip: [50, 0, 0],
    middle_mcp: [70, -2, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [50, 0, 0],
    ring_cmc: [6, 0, 0],
    ring_mcp: [70, 5, 0],
    ring_pip: [95, 0, 0],
    ring_dip: [50, 0, 0],
    pinky_cmc: [10, 0, 0],
    pinky_mcp: [65, 12, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [50, 0, 0],
    // Thumb across the palm right under the fingertips (solved on the capsules: index, middle and
    // ring tips touch it), its tip turned down toward the pinky.
    thumb_cmc: [31, -47, -70],
    thumb_mcp: [70, -15, 0],
    thumb_ip: [-10, 0, 0],
  },
  review: {
    status: 'unreviewed',
    note: 'Not reviewed by a Deaf signer. Closest readable version: the short rig thumb cannot reach up under the nails, so the fingers curl lower onto it.',
  },
};
