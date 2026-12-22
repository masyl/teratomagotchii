/** ASL letter Y — thumb and pinky out, the other fingers curled, palm to the viewer. */
export default {
  id: 'asl-y',
  label: 'ASL Y',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['letter', 'fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'ASL fingerspelling Y: thumb and pinky stretched out, the three middle fingers curled, palm out.',
  hotspot: 'pinky_tip',
  facing: 'palm',
  brief: 'ASL Y: thumb and pinky extended and spread wide, index, middle and ring curled tight. Palm toward the viewer, upright: the pinky up and out to screen-left, the thumb out to screen-right.',
  review: { status: 'unreviewed', note: 'Thumb and pinky spread wide, palm forward.' },
  root: [10, 180, 0],
  joints: {
    // Index, middle and ring curled as in the launch Fist.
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
    // Pinky straight, flared out to screen-left; the Love you thumb out to screen-right with a clear
    // crotch, the two making the arms of the Y.
    pinky_mcp: [0, -18, 0],
    thumb_cmc: [20, 0, -30],
    thumb_mcp: [-10, 0, 0],
    thumb_ip: [-10, 0, 0],
  },
};
