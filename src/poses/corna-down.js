/**
 * Horns down — mano cornuta pointed at the ground: wards off bad luck or the evil eye in IT and the
 * Mediterranean (like knocking on wood); in US college sports, the "Horns Down" taunt. Back of the
 * hand to the camera, fingers down, the way the hand naturally turns over; tipped toward the viewer
 * so the curled middle and ring rise as knuckle bumps between the horns (from the palm side the
 * upside-down thumb lock reads as a tangle at icon size).
 */
export default {
  id: 'corna-down',
  label: 'Horns down',
  glyph: '',
  pack: 'cultural',
  tags: ['luck', 'mocking', 'italy', 'us', 'cultural', 'sensitive'],
  description: "Horns pointing down: wards off bad luck in Italy; in US college sports, the 'Horns Down' taunt.",
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'Horns pointing down (corna against bad luck): index and pinky straight and spread in a wide V pointing at the ground, middle and ring curled tight with the thumb folded over them on the palm side. Back of the hand toward the camera, fingers down, tipped toward the viewer so the curled middle and ring show as two small knuckle bumps between the horns; the index tip, lowest, is the hotspot.',
  // Pitch 35 tips the fingertips toward the viewer before the roll turns the hand over; yaw −12
  // brings the pinky edge forward a little, which keeps the curled middle from grazing the index
  // in the three-quarter view (a sliver of ink otherwise).
  root: [35, -12, 180],
  joints: {
    // The horns: opened wider than bind into a clear V; the flex keeps them in the screen plane
    // against the root pitch.
    index_mcp: [10, 10, 0],
    pinky_cmc: [8, 0, 0],
    pinky_mcp: [10, -8, 0],
    // Middle and ring curled tight (tips on the palm), so only their knuckles show between the
    // horns: a looser curl reads as two short fingers.
    middle_mcp: [90, -2, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [25, 0, 0],
    ring_cmc: [10, 0, 0],
    ring_mcp: [92, 4, 0],
    ring_pip: [100, 0, 0],
    ring_dip: [35, 0, 0],
    // Thumb across the curled middle and ring (as in Horns), hidden behind the palm from the front.
    thumb_cmc: [45, -56, -65],
    thumb_mcp: [20, 0, -30],
    thumb_ip: [50, 0, 0],
  },
};
