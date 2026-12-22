/** ASL letter T — a fist with the thumb tucked under the index, its tip showing between index and middle. */
export default {
  id: 'asl-t',
  label: 'ASL T',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['letter', 'fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'ASL fingerspelling T: a fist with the thumb tucked under the index, its tip poking out between index and middle.',
  hotspot: 'thumb_tip',
  facing: 'palm',
  brief: 'ASL T: middle, ring and pinky curled tight; the index curled over the thumb; the thumb tip pokes up between the index and middle fingers. Palm toward the viewer, upright.',
  review: { status: 'unreviewed', note: "Stylised: the rig's short thumb cannot pass under the index, so its tip shows in front of the fingers, under the raised index." },
  root: [0, 180, 0],
  joints: {
    // Index raised over the thumb: less flexed at the knuckle than the fist, so its bend stands above
    // the knuckle line, and over-closed (−18) so its bar leans out toward the thumb side, leaving a
    // notch at the bottom of the index–middle gap for the thumb tip; the tip hooks down onto it.
    index_mcp: [55, -18, 0],
    index_pip: [88, 0, 0],
    index_dip: [63, 0, 0],
    middle_mcp: [90, 2, 0],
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
    // Thumb rising almost straight up the front of the palm (not across it, as in S), its tip in
    // that notch under the index. The rig's short thumb cannot pass under the index (research §5,
    // gap 1), so the tip sits in front of the fingers rather than between them.
    thumb_cmc: [42, -40, -40],
    thumb_mcp: [15, 0, 0],
    thumb_ip: [5, 0, 0],
  },
};
