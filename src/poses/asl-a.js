/**
 * ASL A — fingerspelling, viewer's view (docs/research/collections/sign-language.md §3a): a fist
 * with the palm to the viewer and the thumb upright along the side of the index. Turned 30° to the
 * thumb side, so the thumb shows as its own bar beside the curled fingers instead of hiding behind
 * the index (square on, it merges into the fist's edge and the letter reads as S or a plain fist).
 * Signers hold A palm forward or angled the other way (toward their left): the turn is a drawing
 * choice forced by the short thumb, kept as small as still shows the bar.
 */
export default {
  id: 'asl-a',
  label: 'ASL A',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter A of the ASL manual alphabet: a fist, palm out, the thumb upright against the side of the index.',
  hotspot: 'thumb_tip',
  facing: 'palm',
  brief: 'ASL letter A: all four fingers curled tight into the palm (their middle phalanges read as bars on the front of the fist), the thumb straight up along the radial side of the curled index, its tip near the top of the fist. Palm toward the viewer, thumb on screen-right; the thumb must read as a separate upright bar, not part of the fist outline.',
  // Yaw 150 brings the thumb side forward; pitch 12 tips the top away a little so the bars stay
  // tall; roll 6 lifts the thumb side so its tip comes level with the bars' tops.
  root: [12, 150, 6],
  joints: {
    // Curled fingers as in Fist (tips just on the palm).
    index_mcp: [80, -13, 0],
    index_pip: [95, 0, 0],
    index_dip: [16, 0, 0],
    middle_mcp: [90, -4, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [12, 0, 0],
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 7, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
    // Thumb swung up beside the index (spread toward it) and a little out of the palm plane, its
    // tip bent back toward the index so it hugs the fist's side (touching it) as a straight bar.
    thumb_cmc: [20, -12, -20],
    thumb_mcp: [0, -12, 0],
    thumb_ip: [0, -8, 0],
  },
  review: {
    status: 'unreviewed',
    note: 'Not reviewed by a Deaf signer. The rig thumb is short: its tip stops below the index middle knuckle instead of reaching it, and the hand is turned 30° to the thumb side (signers hold A palm forward) so the thumb shows at all.',
  },
};
