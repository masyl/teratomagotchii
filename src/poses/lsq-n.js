/**
 * LSQ N — the hand bent forward over the wrist, the backs of index and middle hanging down side by
 * side over a hidden thumb, ring and pinky curled (Institut Raymond-Dewar chart, 2004).
 */
export default {
  id: 'lsq-n',
  label: 'LSQ N',
  glyph: '',
  pack: 'lsq',
  tags: ['fingerspelling', 'calm', 'quebec', 'lsq'],
  description: 'LSQ letter N: the hand tipped forward, index and middle hanging down over the thumb.',
  hotspot: 'middle_tip',
  facing: 'back',
  brief: 'LSQ N: the hand bent forward over the wrist, knuckles on top, the backs of index and middle hanging straight down side by side (two long bars), ring and pinky curled up short beside them, the thumb tucked under the fingers out of sight.',
  // As in LSQ M: the hand bent forward over the wrist, the hanging fingers' backs to the viewer.
  root: [-75, 180, 0],
  joints: {
    // Index and middle bent 90° at the knuckles, pressed together.
    index_mcp: [90, -11, 0],
    middle_mcp: [90, -2, 0],
    // Ring and pinky curled at their middle joints, knuckles nearly straight: two short knobs
    // beside the hanging pair (as in LSQ M).
    ring_cmc: [8, 0, 0],
    ring_mcp: [10, 7, 0],
    ring_pip: [112, 0, 0],
    ring_dip: [80, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [10, 17, 0],
    pinky_pip: [112, 0, 0],
    pinky_dip: [80, 0, 0],
    thumb_cmc: [25, -60, -70],
    thumb_mcp: [-18, 0, 0],
    thumb_ip: [40, 0, 0],
  },
  review: { status: 'unreviewed', note: 'From the IRD chart (2004) and one interpreter photo. Awaiting Deaf LSQ review.' },
};
