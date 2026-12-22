/**
 * ASL K — index up, middle angled forward and out, the thumb's tip against the middle finger in
 * the crotch of the two (docs/research/collections/sign-language.md §3a). Palm to the viewer,
 * turned a little so the forward middle finger reads shorter than the index.
 */
export default {
  id: 'asl-k',
  label: 'ASL K',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter K in ASL fingerspelling: index up, middle angled forward, the thumb tip against the middle finger.',
  hotspot: 'index_tip',
  facing: 'palm',
  brief: 'ASL K: index straight up, middle finger angled forward and out (bent at the knuckle) so the two make a V, the thumb pointing up between them with its tip against the base of the middle finger; ring and pinky curled down onto the palm. Palm toward the viewer, turned ~18° and tipped back a little so the curled fingers read as short bars and the middle finger as the shorter arm of the V.',
  review: {
    status: 'unreviewed',
    note: 'Draft, not reviewed by a Deaf signer. HKNC bends the middle finger to a right angle; 65° is kept so it does not point at the camera. The rig\'s short thumb meets the base of the middle finger, not its middle joint.',
  },
  // Tipped back 15°: the curled ring and pinky read as short folded bars (as in Peace).
  root: [15, 162, 3],
  joints: {
    // Index upright: flex cancels the pitch.
    index_mcp: [15, -2, 0],
    // Middle bent forward at the knuckle and swung out to the pinky side: the second arm of the V.
    middle_mcp: [65, -18, 0],
    // Thumb up the palm into the crotch, its tip on the middle finger's base (bent back a little).
    thumb_cmc: [28, -55, 0],
    thumb_mcp: [-25, 0, 0],
    thumb_ip: [-25, 0, 0],
    // Ring and pinky curled, tips tucked.
    ring_cmc: [13, 0, 0],
    ring_mcp: [85, -4, 5],
    ring_pip: [100, 0, 0],
    ring_dip: [55, 0, 0],
    pinky_cmc: [14, 3, 0],
    pinky_mcp: [85, 6, 0],
    pinky_pip: [100, 0, 0],
    pinky_dip: [55, 0, 0],
  },
};
