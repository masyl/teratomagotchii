/**
 * ASL C — fingerspelling, viewer's view: the hand curved into a C, seen from the pinky edge so the
 * opening faces screen-right and the letter reads the right way round for the viewer (10° past
 * the edge toward the palm, so the side views are not edge-on).
 */
export default {
  id: 'asl-c',
  label: 'ASL C',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter C of the ASL manual alphabet: fingers and thumb curved into a C, open toward the viewer’s right.',
  hotspot: 'index_tip',
  facing: 'side',
  brief: 'ASL letter C: the four fingers together and curved, the thumb curved below them, opposite the fingertips, with a clear gap between: the hand draws a C. Seen from the pinky edge (palm toward screen-right), so the back of the hand is the C’s spine on the left, the fingers its top arc and the thumb its bottom arc.',
  root: [0, -100, 0],
  joints: {
    // Fingers curved together, each a little more than the one behind it (index the outer arc,
    // pinky the inner one): seen from the pinky edge their tips step down as separate round ends
    // instead of stacking into one blot of ink.
    index_mcp: [25, -8, 0],
    index_pip: [35, 0, 0],
    index_dip: [15, 0, 0],
    middle_mcp: [35, -2, 0],
    middle_pip: [45, 0, 0],
    middle_dip: [20, 0, 0],
    ring_mcp: [45, 5, 0],
    ring_pip: [55, 0, 0],
    ring_dip: [25, 0, 0],
    pinky_mcp: [55, 12, 0],
    pinky_pip: [60, 0, 0],
    pinky_dip: [30, 0, 0],
    // Thumb out of the palm toward the opening and swung up toward the fingers: the C's lower arc.
    thumb_cmc: [55, -40, -50],
    thumb_mcp: [5, 0, 0],
    thumb_ip: [10, 0, 0],
  },
  review: {
    status: 'unreviewed',
    note: 'Not reviewed by a Deaf signer.',
  },
};
