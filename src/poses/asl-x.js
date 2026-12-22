/** ASL letter X — the index crooked into a hook over a fist. */
export default {
  id: 'asl-x',
  label: 'ASL X',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['letter', 'fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'ASL fingerspelling X: the index raised and crooked into a hook, the other fingers in a fist.',
  hotspot: 'index_pip_knuckle',
  facing: 'palm',
  brief: 'ASL X: a fist with the index raised and bent into a hook at its middle joint, the thumb across the curled middle finger. Palm forward, turned a little toward the signer\'s left; the hook must read in profile.',
  review: { status: 'unreviewed', note: "Palm forward, turned toward the signer's left so the hook reads in profile; charts vary on this angle." },
  // Palm forward, turned 15° toward the signer's left (pinky side forward), seen a little from below
  // and leaning 12° clockwise: the fist face shows its bars and the hook stands in profile at the
  // top-right, curling to the right. Side-on (yaw −110, the research draft) the bars and the hook
  // pile into one lump of ink.
  root: [-10, -165, -12],
  joints: {
    // The Hook nine hook, the knuckle leaning back all the way (−25) so the bend stands clear above
    // the bars; spread and twist turn the bend plane toward the screen.
    index_mcp: [-25, 20, 20],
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
};
