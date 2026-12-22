/**
 * ASL G — fingerspelling, viewer's view: the index pointing across the body (screen-right) with
 * the thumb above it, the other fingers curled; the back of the hand faces the viewer.
 */
export default {
  id: 'asl-g',
  label: 'ASL G',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter G of the ASL manual alphabet: index and thumb pointing sideways, parallel, the other fingers curled.',
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'ASL letter G: index straight, pointing to screen-right; the thumb above it pointing the same way, nearly parallel, with a small gap; middle, ring and pinky curled. Back of the hand toward the viewer, the hand on its side.',
  // Pitch 20 tips the fingertips toward the viewer so the curled fingers show as knuckle bumps
  // under the index; the index MCP flex cancels it, so the index stays level at full length.
  root: [20, 0, -90],
  joints: {
    index_mcp: [20, -4, 0],
    // Curled fingers as in Pointer (tuned for the same back view, tipped 20°): knuckle bumps
    // stepping away from the index, tips resting on the palm.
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
    // Thumb swung toward the index so it runs nearly parallel above it.
    thumb_cmc: [10, -15, 0],
  },
  review: {
    status: 'unreviewed',
    note: 'Not reviewed by a Deaf signer. The short rig thumb ends near the index knuckle, so it reads as a stub above the index rather than a full parallel digit; at icon size G is hard to tell from Point right.',
  },
};
