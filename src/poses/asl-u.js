/** ASL letter U — index and middle up and together, palm to the viewer, thumb holding the ring and pinky. */
export default {
  id: 'asl-u',
  label: 'ASL U',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['letter', 'fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'ASL fingerspelling U: index and middle straight up and pressed together, the thumb holding down the others.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'ASL U: index and middle extended straight up and touching (one shared line between them), ring and pinky curled tight, the thumb folded across them. Palm toward the viewer, upright.',
  review: { status: 'unreviewed', note: 'Thumb folded over the curled ring and pinky, as in V.' },
  // Tipped back 10° so the curled ring and pinky read as folded bars under the thumb.
  root: [10, 180, 0],
  joints: {
    // Index and middle: the bind fan closed, so they stand parallel and share one line.
    index_mcp: [0, -8, 0],
    middle_mcp: [0, -2, 0],
    // Ring, pinky and the thumb across them as in Peace.
    ring_cmc: [13, 0, 0],
    ring_mcp: [85, -4, 5],
    ring_pip: [100, 0, 0],
    ring_dip: [55, 0, 0],
    pinky_cmc: [14, 3, 0],
    pinky_mcp: [85, 6, 0],
    pinky_pip: [100, 0, 0],
    pinky_dip: [55, 0, 0],
    thumb_cmc: [30, -54, -60],
    thumb_mcp: [60, -6, 0],
    thumb_ip: [15, 0, 0],
  },
};
