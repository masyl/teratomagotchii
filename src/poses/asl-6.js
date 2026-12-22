/** ASL 6 — the thumb tip on the pinky tip, index, middle and ring up and apart, palm to the viewer. */
export default {
  id: 'asl-6',
  label: 'ASL 6',
  glyph: '',
  pack: 'asl-numbers',
  sets: ['lsq'],
  tags: ['counting', 'calm', 'asl', 'lsq', 'asl-numbers'],
  description: 'ASL six: the thumb touches the pinky tip, the other three fingers up and apart, palm out.',
  hotspot: 'thumb_tip',
  facing: 'palm',
  brief: 'ASL number 6 (the W handshape): index, middle and ring straight up and spread, the pinky bent down so its tip meets the thumb tip across the palm. Palm toward the viewer (thumb on screen-right), upright, tipped back and turned a little for depth.',
  // Tipped back 10° and turned 10° pinky side forward (yaw 190): the thumb's crossing and the bent
  // finger draw as clean bars; turned the other way the thumb's edge grazes the palm into wedges.
  root: [10, 190, -3],
  joints: {
    // Thumb swung all the way across (spread and twist at their limits), bent at the knuckle so its
    // tip meets the pinky's (capsule gap 0.1 u: one shared line).
    thumb_cmc: [15, -60, -70],
    thumb_mcp: [56, 0, 0],
    thumb_ip: [7, 0, 0],
    // The pinky folds mostly at its knuckle to meet the short thumb halfway.
    pinky_mcp: [100, 0, 0],
    pinky_pip: [55, 0, 0],
    pinky_dip: [11, 0, 0],
  },
  review: { status: 'unreviewed', note: 'Same handshape as W (a tap can tell them apart). Tip-to-tip; HKNC puts the thumb on the nail. Awaiting Deaf ASL and LSQ review.' },
};
