/**
 * Yes (ASL YES) — an S hand (a fist, thumb across the front of the fingers), palm to the viewer,
 * tipped 10° toward the camera as if caught on the way down of its nod. The nod is the hidden emote
 * `asl-yes-nod` (src/emotes/asl-yes-nod.js), played by the pose's `motion`.
 */
export default {
  id: 'asl-yes',
  label: 'ASL Yes',
  glyph: '',
  pack: 'sign-words',
  tags: ['approval', 'done', 'calm', 'asl', 'sign-words'],
  description: 'ASL YES: an S fist that nods twice at the wrist, like a head nodding. Drawn for illustration.',
  hotspot: 'index_pip_knuckle',
  facing: 'palm',
  brief: 'ASL YES, viewer\'s view: the dominant S hand (fist, thumb wrapped across the front of the curled index and middle) held in neutral space, palm out, bobbing down twice at the wrist like a nodding head. Static frame: the fist, upright, tipped a little toward the camera mid-nod. Sources: Lifeprint YES (https://www.lifeprint.com/asl101/pages-signs/y/yes.htm, "S" hand, wrist nods); Handspeak YES (https://www.handspeak.com/word/2443/, "S" hand bobbing down twice at the wrist).',
  // Pitch 10 tips the top of the fist toward the camera (on the way down of the nod), which also
  // sets it apart from the launch Fist (seen from below); yaw 175 / roll −4 for a hint of depth.
  root: [10, 175, -4],
  joints: {
    // The launch Fist's curl: tips resting on the palm, fan over-closed so the bars stay single lines.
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
    // S thumb: across the lower ends of the index and middle bars.
    thumb_cmc: [45, -30, -70],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
  motion: 'asl-yes-nod',
  review: { status: 'unreviewed', note: 'Handshape and nod from Lifeprint and Handspeak; the rig\'s short thumb lies low across the fist. Needs a Deaf ASL reviewer.' },
};
