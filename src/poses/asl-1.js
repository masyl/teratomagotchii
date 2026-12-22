/**
 * ASL 1 — index up, palm toward the signer: the citation form, so the viewer sees the back of the
 * hand. Unlike the Pointer, the thumb is closed over the curled middle finger (hidden from the front).
 */
export default {
  id: 'asl-1',
  label: 'ASL 1',
  glyph: '',
  pack: 'asl-numbers',
  sets: ['lsq'],
  tags: ['counting', 'calm', 'asl', 'lsq', 'asl-numbers'],
  description: 'ASL one: the index up, the thumb closed over the curled fingers, palm toward the signer.',
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'ASL number 1: index straight up, middle/ring/pinky curled, thumb closed across them on the palm side (not out like the Pointer). Back of the hand toward the viewer (palm toward the signer), upright, tipped a little toward the viewer for depth.',
  // Pitch + tips the fingertips toward the viewer (the knuckle bumps drop a little); the index flex
  // cancels it so the index stays upright at full length. Yaw 4 shows a sliver of the thumb side.
  root: [16, 4, 0],
  joints: {
    index_mcp: [16, -6, 0],
    // Curled fingers as in the Pointer: the knuckle bumps step down to the pinky.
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
    // Thumb across the palm, its pad pressed on the curled middle finger (hidden behind the hand
    // from the front; a clear contact from the side).
    thumb_cmc: [22, -29, -51],
    thumb_mcp: [7, 0, 0],
    thumb_ip: [21, 0, 0],
  },
  review: { status: 'unreviewed', note: 'Palm-back citation form (Lifeprint); palm-forward in a series. Awaiting Deaf ASL and LSQ review.' },
};
