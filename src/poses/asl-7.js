/** ASL 7 — the thumb tip on the ring tip, index, middle and pinky up, palm to the viewer. */
export default {
  id: 'asl-7',
  label: 'ASL 7',
  glyph: '',
  pack: 'asl-numbers',
  sets: ['lsq'],
  tags: ['counting', 'calm', 'asl', 'lsq', 'asl-numbers'],
  description: 'ASL seven: the thumb touches the ring fingertip, index, middle and pinky up, palm out.',
  hotspot: 'thumb_tip',
  facing: 'palm',
  brief: 'ASL number 7: index, middle and pinky straight up, the ring finger bent down so its tip meets the thumb tip, leaving a gap between middle and pinky. Palm toward the viewer (thumb on screen-right), upright, tipped back and turned a little for depth.',
  // Tipped back 10° and turned 10° pinky side forward, as in ASL 6: the bent ring reads as a loop.
  root: [10, 190, -3],
  joints: {
    // The draft left a 3.3 u gap; the thumb swings 8° further across and the ring bends 10° more at
    // its knuckle, so the tips press (−1 u) into one shared line.
    thumb_cmc: [36, -48, -70],
    thumb_mcp: [36, 0, 0],
    thumb_ip: [21, 0, 0],
    ring_mcp: [84, 3, 0],
    ring_pip: [68, 0, 0],
    ring_dip: [41, 0, 0],
  },
  review: { status: 'unreviewed', note: 'Tip-to-tip contact; HKNC puts the thumb on the nail. Awaiting Deaf ASL and LSQ review.' },
};
