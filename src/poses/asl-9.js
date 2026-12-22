/** ASL 9 — the thumb tip on the index tip (the F handshape), middle, ring and pinky up, palm to the viewer. */
export default {
  id: 'asl-9',
  label: 'ASL 9',
  glyph: '',
  pack: 'asl-numbers',
  sets: ['lsq'],
  tags: ['counting', 'calm', 'asl', 'lsq', 'asl-numbers'],
  description: 'ASL nine: the thumb touches the index fingertip, middle, ring and pinky up and apart, palm out.',
  hotspot: 'thumb_tip',
  facing: 'palm',
  brief: 'ASL number 9 (the F handshape): the index bent down so its tip meets the thumb tip, middle, ring and pinky straight up and spread. Palm toward the viewer (thumb on screen-right), upright, tipped back and turned a little for depth.',
  // Turned 32° thumb side forward: the index and thumb close a visible ring on the right (head-on,
  // the bent index foreshortens into a stub and the ring disappears).
  root: [10, 148, 4],
  joints: {
    thumb_cmc: [35, -23, -44],
    thumb_mcp: [10, 0, 0],
    thumb_ip: [16, 0, 0],
    index_mcp: [61, 0, 0],
    index_pip: [58, 0, 0],
    index_dip: [47, 0, 0],
  },
  review: { status: 'unreviewed', note: 'Same handshape as F (a tap can tell them apart). Awaiting Deaf ASL and LSQ review.' },
};
