/**
 * LSQ X — the X handshape (the index crooked into a hook over a fist); selecting it plays the
 * chart's curved arrow down (emote lsq-x). Seen as in Hook nine: the fist face turned 20°, so the
 * hook bends out past the fist's edge instead of straight at the viewer.
 */
export default {
  id: 'lsq-x',
  label: 'LSQ X',
  glyph: '',
  pack: 'lsq',
  tags: ['fingerspelling', 'calm', 'quebec', 'lsq'],
  description: 'LSQ letter X: the index crooked into a hook over a fist, with a small hooking motion down.',
  hotspot: 'index_pip_knuckle',
  facing: 'palm',
  brief: 'LSQ X: a fist (middle, ring, pinky curled tight, thumb across them) with the index raised and crooked into a hook, bent hard at its middle joint. Palm side toward the viewer, turned a little so the hook curls out past the fist; the chart adds a curved arrow down (the emote lsq-x).',
  root: [-10, -160, -8],
  motion: 'lsq-x',
  joints: {
    // The hook: the knuckle leans back to lift the bend above the bars, spread and twist turn the
    // bend toward the screen plane (as in Hook nine).
    index_mcp: [-15, 20, 20],
    index_pip: [100, 0, 10],
    index_dip: [75, 0, 0],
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
    thumb_cmc: [45, -30, -70],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
  review: { status: 'unreviewed', note: "The meaning of the chart's curved arrow is unconfirmed. Awaiting Deaf LSQ review." },
};
