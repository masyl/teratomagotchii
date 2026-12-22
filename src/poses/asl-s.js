/** ASL letter S — a fist, palm to the viewer, thumb across the front of the curled fingers. */
export default {
  id: 'asl-s',
  label: 'ASL S',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['letter', 'fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'ASL fingerspelling S: a fist with the thumb wrapped across the front of the curled fingers.',
  hotspot: 'index_pip_knuckle',
  facing: 'palm',
  brief: 'ASL S: all four fingers curled tight into the palm, their middle phalanges as bars on the front of the fist, the thumb folded across the front of the index and middle bars (not alongside like A, not tucked between like T). Palm toward the viewer, upright.',
  review: { status: 'unreviewed', note: "Thumb across the lower front of the index and middle bars: the rig's short thumb cannot cross higher." },
  // Square on, seen from below like the launch Fist (pitch −30): the thumb then reads as a band
  // across the lower ends of the index and middle bars (the S cue, vs A's thumb at the side); at
  // −10 it only shows as a curl under the middle bar.
  root: [-30, 180, 0],
  joints: {
    // The launch Fist: bars down the palm, tips just touching it, the fan over-closed so the bar
    // ends splay to the palm's heel and the side outlines stay single lines.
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
    // Thumb off the palm and across the lower ends of the index and middle bars, tip on the middle.
    thumb_cmc: [45, -30, -70],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
};
