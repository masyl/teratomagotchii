/**
 * Bathroom (ASL BATHROOM / TOILET) — the T hand: a fist whose thumb tip pokes up between the index
 * (curled over it) and the middle finger, palm to the viewer, seen a little from above. The shake
 * side to side is the hidden emote `asl-bathroom-shake`.
 */
export default {
  id: 'asl-bathroom',
  label: 'ASL Bathroom',
  glyph: '',
  pack: 'sign-words',
  tags: ['ask', 'place', 'calm', 'asl', 'sign-words'],
  description: 'ASL BATHROOM: a T hand, palm out, shaken side to side a couple of times. Drawn for illustration.',
  hotspot: 'thumb_tip',
  facing: 'palm',
  brief: 'ASL BATHROOM (also TOILET): the dominant T hand (fist, thumb tucked up between the index and middle fingers, index curled over it), palm out, shaken side to side a couple of times (some signers twist it). Static frame: the T, upright, palm to the viewer: three curled bars on the left, the index curled over the thumb tip on the right. Sources: Lifeprint TOILET/BATHROOM (https://www.lifeprint.com/asl101/pages-signs/t/toilet.htm, "t" hand, palm away, shake side to side; twisting also seen).',
  // Pitch 15 looks a little down onto the top of the fist, where the thumb tip comes up between the
  // index and middle.
  root: [15, 180, 0],
  joints: {
    // Index curled less than a fist (it drapes over the thumb tip).
    index_mcp: [75, -8, 0],
    index_pip: [70, 0, 0],
    index_dip: [30, 0, 0],
    // Middle, ring and pinky: the launch Fist's curl.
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
    // Thumb straight up the front of the palm, swung toward the index/middle gap.
    thumb_cmc: [35, -45, -10],
    thumb_mcp: [0, 0, 0],
    thumb_ip: [0, 0, 0],
  },
  motion: 'asl-bathroom-shake',
  review: { status: 'unreviewed', note: 'The rig\'s short thumb only reaches the knuckle row, so the tuck is shallow; check the T against a Deaf ASL reviewer.' },
};
