/**
 * LSQ M — the hand bent forward over the wrist, the backs of index, middle and ring hanging down
 * side by side over a hidden thumb, the pinky curled (Institut Raymond-Dewar chart, 2004).
 */
export default {
  id: 'lsq-m',
  label: 'LSQ M',
  glyph: '',
  pack: 'lsq',
  tags: ['fingerspelling', 'calm', 'quebec', 'lsq'],
  description: 'LSQ letter M: the hand tipped forward, index, middle and ring hanging down over the thumb.',
  hotspot: 'middle_tip',
  facing: 'back',
  brief: 'LSQ M: the hand bent forward over the wrist, knuckles on top, the backs of index, middle and ring hanging straight down side by side (three long bars), the pinky curled up short beside them, the thumb tucked under the fingers out of sight.',
  // Pitch −75 from palm-to-viewer bends the hand forward over the wrist: the back faces up, the
  // knuckles come toward the viewer, and the fingers bent 90° at the knuckles hang down with their
  // backs to the viewer at nearly full length, as in the IRD photo. Yaw 180 (the research's flat
  // view) keeps the bars vertical and the hand's mass hidden behind them: turned to 160–172, that
  // mass shows at the right as an ink blob or a mug handle at icon size.
  root: [-75, 180, 0],
  joints: {
    // Bent 90° at the knuckles, the fan over-closed so the three press together (shared lines,
    // no slivers of ink between them).
    index_mcp: [90, -11, 0],
    middle_mcp: [90, -2, 0],
    ring_mcp: [90, 8, 0],
    // Pinky curled at its middle joints with the knuckle nearly straight: with the hand tipped
    // forward it shows as a short knob beside the hanging fingers (curled into the palm as in a
    // fist, it would hang down as a fourth bar, two-thirds as long).
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [10, 17, 0],
    pinky_pip: [112, 0, 0],
    pinky_dip: [80, 0, 0],
    // Thumb across the palm under the hanging fingers, its tip touching the middle finger: hidden
    // from the front, a plausible tuck from the side.
    thumb_cmc: [25, -60, -70],
    thumb_mcp: [-18, 0, 0],
    thumb_ip: [40, 0, 0],
  },
  review: { status: 'unreviewed', note: 'From the IRD chart (2004) and one interpreter photo. Awaiting Deaf LSQ review.' },
};
