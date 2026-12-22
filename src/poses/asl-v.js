/** ASL letter V — index and middle up in a V, palm to the viewer, thumb holding the ring and pinky. */
export default {
  id: 'asl-v',
  label: 'ASL V',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['letter', 'fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'ASL fingerspelling V: index and middle up and spread in a V, the thumb holding down the others.',
  hotspot: 'index_tip',
  facing: 'palm',
  brief: 'ASL V: index and middle extended and spread in a clear V, ring and pinky curled tight, the thumb folded across them. Palm toward the viewer, upright.',
  review: { status: 'unreviewed', note: 'Thumb folded over the curled ring and pinky; the handshape of the number 2, here palm forward.' },
  // Upright and square (Peace leans and turns a little), tipped back 10° for the folded bars.
  root: [10, 180, 0],
  joints: {
    // A clear V, ~29° apart.
    index_mcp: [0, 11, 0],
    middle_mcp: [0, -10, 0],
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
