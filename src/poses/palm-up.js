/** Palm Up 🫴 — profile from the thumb side like the vendor art (palm up, tipped 6° away so the cup does not fill with ink), rolled 14° so the fingers rise to the right. */
export default {
  id: 'palm-up',
  label: 'Palm up',
  glyph: '🫴',
  pack: 'emoji',
  tags: ['offer', 'ask', 'calm', 'emoji'],
  description: 'Open hand held out palm up: offering something, or asking for it.',
  hotspot: 'palm_center',
  facing: 'side',
  brief: 'Open hand held out palm up, as if offering something or asking for it. Seen from the thumb side: wrist on the left, fingers pointing right and softly cupped upward, their tips stepping up behind the index (index lowest and longest, pinky highest), thumb raised on the near side as its own peak with a clear crotch. The hotspot is the centre of the palm, where the offered thing would sit.',
  // Yaw 84 turns the thumb side to the camera with the palm facing up and a touch away, which keeps
  // the hollow of the cup hidden behind the near edge (tipped toward the camera, the far finger roots
  // crowd into an ink blot there). Roll −76 lays the hand down, fingertips 14° above horizontal.
  root: [0, 84, -76],
  joints: {
    // Thumb swung toward the index (spread −40) and raised palmar (flex 45): it stands up from the
    // heel as a peak instead of pointing at the camera.
    thumb_cmc: [45, -40, 0],
    // Fan closed so the fingers stack behind the index; the curl grows index → pinky, so each
    // fingertip rises clear of the one in front and reads as its own bump.
    index_mcp: [10, -8, 0],
    index_pip: [12, 0, 0],
    index_dip: [5, 0, 0],
    middle_mcp: [22, -2, 0],
    middle_pip: [26, 0, 0],
    middle_dip: [11, 0, 0],
    ring_mcp: [34, 5, 0],
    ring_pip: [41, 0, 0],
    ring_dip: [17, 0, 0],
    pinky_mcp: [46, 12, 0],
    pinky_pip: [55, 0, 0],
    pinky_dip: [23, 0, 0],
  },
};
