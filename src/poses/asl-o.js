/**
 * ASL O — every fingertip curved round to meet the thumb tip: the hand makes an O
 * (docs/research/collections/sign-language.md §3a). Seen from the thumb side, where the ring of
 * index and thumb faces the camera; from the citation view (the pinky edge) the rig's short pinky
 * and ring cannot close the ring and hide its opening.
 */
export default {
  id: 'asl-o',
  label: 'ASL O',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter O in ASL fingerspelling: all the fingertips curved round to meet the thumb, making an O.',
  hotspot: 'thumb_tip',
  facing: 'side',
  brief: 'ASL O: all four fingers curved in one round arc, their tips meeting the thumb tip, so the hand draws an O. Seen from the thumb side, turned a little toward the palm: the index and thumb make a closed ring with a dark opening, the other fingers stacked behind it.',
  review: {
    status: 'unreviewed',
    note: 'Draft, not reviewed by a Deaf signer. Shown from the thumb side, not the viewer\'s citation view (the pinky edge): there the rig\'s ring and pinky are too short to meet the thumb and cover the opening. Only the index touches the thumb tip.',
  },
  root: [0, 80, 0],
  joints: {
    // Index in a round arc, its tip on the thumb tip (the O's top and front).
    index_mcp: [46, -5, 0],
    index_pip: [59, 0, 0],
    index_dip: [55, 0, 0],
    // Thumb out of the palm and up, nearly straight: the O's lower side.
    thumb_cmc: [33, -28, -45],
    thumb_mcp: [5, -10, 1],
    thumb_ip: [-8, -7, -2],
    // The other fingers in the same arc, stacked behind the index.
    middle_mcp: [52, -2, 0],
    middle_pip: [62, 0, 0],
    middle_dip: [60, 0, 0],
    ring_mcp: [55, 5, 0],
    ring_pip: [65, 0, 0],
    ring_dip: [55, 0, 0],
    pinky_mcp: [58, 12, 0],
    pinky_pip: [65, 0, 0],
    pinky_dip: [50, 0, 0],
  },
};
