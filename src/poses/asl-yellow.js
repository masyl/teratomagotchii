/**
 * Yellow (ASL YELLOW) — the Y hand (thumb and pinky out, the other three curled), palm to the
 * viewer. The twist at the wrist is the hidden emote `asl-yellow-twist`.
 */
export default {
  id: 'asl-yellow',
  label: 'ASL Yellow',
  glyph: '',
  pack: 'sign-words',
  tags: ['color', 'calm', 'asl', 'sign-words'],
  description: 'ASL YELLOW: a Y hand (thumb and pinky out) twisted at the wrist a couple of times. Drawn for illustration.',
  hotspot: 'pinky_tip',
  facing: 'palm',
  brief: 'ASL YELLOW: the dominant Y hand (thumb and pinky extended, index, middle and ring curled), twisted at the wrist a couple of times; some signers add a small sideways movement. Static frame: the Y upright, palm out (thumb on screen-right, pinky up-left), tipped back a little. Sources: Lifeprint YELLOW (https://www.lifeprint.com/asl101/pages-signs/y/yellow.htm, "Y" hand, twist a couple of times at the wrist).',
  // Palm out with the thumb on screen-right; yaw 170 and pitch 10 for depth.
  root: [10, 170, 0],
  joints: {
    // Index, middle and ring curled (the launch Fist's curl).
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
    // Pinky straight, flared out from the fist.
    pinky_mcp: [0, -18, 0],
    // Thumb straight out to the side.
    thumb_cmc: [0, 40, 0],
  },
  motion: 'asl-yellow-twist',
  review: { status: 'unreviewed', note: 'Same Y handshape as Call me, palm out. Needs a Deaf ASL reviewer.' },
};
