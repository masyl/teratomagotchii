/** Oncoming Fist 👊 — the punching face (backs of the curled fingers) toward the camera, palm down, seen a little from below and from the thumb side so the thumb curls round the bottom right. */
export default {
  id: 'oncoming-fist',
  label: 'Oncoming fist',
  glyph: '👊',
  pack: 'emoji',
  tags: ['punch', 'greeting', 'emphatic', 'emoji'],
  description: 'A fist coming straight at you: a punch, or a fist bump between friends.',
  hotspot: 'middle_knuckle',
  facing: 'side',
  brief: 'Oncoming fist / punch: a tight fist coming straight at the viewer. The four curled fingers face the camera as vertical bars (knuckles along the top), the thumb wrapped under them and curling round the bottom right. Palm down, the wrist hidden behind the fist. Hotspot: the middle knuckle, top centre.',
  // Pitch −75 / yaw 180 would point the fingers at the camera with the back up; yaw 160 brings the
  // thumb side forward so the thumb shows, roll 5 levels the knuckle line. Square on (yaw 180,
  // pitch −90) the knuckle ridge doubles into a thick ink band and the thumb disappears.
  root: [-75, 160, 5],
  joints: {
    // Curled fingers as in the launch fist (tips resting on the palm, fan over-closed).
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
    // Thumb wrapped across the middle phalanges of index and middle, as in the launch fist.
    thumb_cmc: [45, -30, -70],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
};
