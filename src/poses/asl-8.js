/** ASL 8 — the thumb tip on the middle tip, index, ring and pinky up, palm to the viewer. */
export default {
  id: 'asl-8',
  label: 'ASL 8',
  glyph: '',
  pack: 'asl-numbers',
  sets: ['lsq'],
  tags: ['counting', 'calm', 'asl', 'lsq', 'asl-numbers'],
  description: 'ASL eight: the thumb touches the middle fingertip, index, ring and pinky up, palm out.',
  hotspot: 'thumb_tip',
  facing: 'palm',
  brief: 'ASL number 8: index, ring and pinky straight up, the middle finger bent down so its tip meets the thumb tip, leaving a gap in the middle of the fan. Palm toward the viewer (thumb on screen-right), upright, tipped back and turned a little for depth.',
  // Tipped back 10° and turned 10° pinky side forward, as in ASL 6.
  root: [10, 190, -3],
  joints: {
    thumb_cmc: [45, -30, -60],
    thumb_mcp: [24, 0, 0],
    thumb_ip: [20, 0, 0],
    middle_mcp: [69, 0, 0],
    middle_pip: [70, 0, 0],
    middle_dip: [36, 0, 0],
  },
  review: { status: 'unreviewed', note: 'Tip-to-tip contact; HKNC puts the thumb on the nail. Awaiting Deaf ASL and LSQ review.' },
};
