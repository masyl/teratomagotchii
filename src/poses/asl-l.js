/**
 * ASL L — index up, thumb out to the side, the other fingers curled: an L for the viewer
 * (docs/research/collections/sign-language.md §3a). The same handshape as the cultural Loser L,
 * kept as its own entry (sign entries never share a brand pose).
 */
export default {
  id: 'asl-l',
  label: 'ASL L',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter L in ASL fingerspelling: index up and thumb out to the side, the other fingers curled.',
  hotspot: 'index_tip',
  facing: 'palm',
  brief: 'ASL L: index straight up and thumb straight out to the side (screen-right), level, together drawing a capital L for the viewer; middle, ring and pinky curled tight onto the palm. Palm toward the viewer, upright, tipped back a little so the curled fingers read as short folded bars.',
  review: {
    status: 'unreviewed',
    note: 'Draft, not reviewed by a Deaf signer. Same handshape as the cultural Loser L pose; the sign entry is kept separate on purpose.',
  },
  root: [10, 180, 4],
  joints: {
    // Index upright: flex cancels the pitch, spread closes the bind fan.
    index_mcp: [10, -4, 0],
    // Thumb swung out (spread), lifted off the palm and turned so it stands as its own level bar.
    thumb_cmc: [20, 48, -40],
    thumb_mcp: [-10, -15, 0],
    thumb_ip: [-10, -10, 0],
    // Curled fingers, tips tucked: short bars stepping down from the index.
    middle_mcp: [85, -2, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [30, 0, 0],
    ring_cmc: [13, 0, 0],
    ring_mcp: [85, 3, 0],
    ring_pip: [100, 0, 0],
    ring_dip: [55, 0, 0],
    pinky_cmc: [14, 3, 0],
    pinky_mcp: [85, 10, 0],
    pinky_pip: [100, 0, 0],
    pinky_dip: [55, 0, 0],
  },
};
