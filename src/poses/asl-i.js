/**
 * ASL I — fingerspelling, viewer's view: the pinky straight up from a fist, the thumb across the
 * curled fingers; palm to the viewer, tipped back so the curled fingers read as bars.
 */
export default {
  id: 'asl-i',
  label: 'ASL I',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter I of the ASL manual alphabet: the pinky straight up from a fist, the thumb across the fingers.',
  hotspot: 'pinky_tip',
  facing: 'palm',
  brief: 'ASL letter I: pinky straight up; index, middle and ring curled tight; the thumb folded across the front of the curled fingers. Palm toward the viewer, upright; the pinky is the only raised digit, on screen-left.',
  root: [20, 180, -4],
  joints: {
    // Pinky upright: flex cancels the root pitch, spread the roll.
    pinky_cmc: [6, 0, 0],
    pinky_mcp: [20, -4, 0],
    // Curled fingers as in Fist.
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
    // Thumb across the lower ends of the index and middle bars (as in Fist).
    thumb_cmc: [45, -30, -70],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
  review: {
    status: 'unreviewed',
    note: 'Not reviewed by a Deaf signer. HKNC describes the thumb closed against the index; here it crosses the curled fingers.',
  },
};
