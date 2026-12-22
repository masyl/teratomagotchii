/**
 * Thumb-first four — thumb, index, middle and ring up, pinky folded: four in German, French and
 * Italian counting (the thumb counts first); in Taiwan the same hand is nine. Companion of the
 * Thumb-first three: the same facing and thumb. Not Four with the thumb folded (US/ASL), and never
 * animated into a thumb-tucked fist (the Signal for Help, cultural.md I8).
 */
export default {
  id: 'four-thumb',
  label: 'Thumb-first four',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['counting', 'calm', 'europe', 'taiwan', 'cultural'],
  description: 'Every digit up but the pinky: four in German, French and Italian counting; nine in Taiwan.',
  hotspot: 'middle_tip',
  facing: 'back',
  brief: 'Counting four from the thumb: thumb, index, middle and ring extended, the pinky curled tight. The three fingers straight up and slightly fanned, the thumb out at about 45° to the upper left as its own bar. Back of the hand toward the camera, upright, tipped toward the viewer so the curled pinky shows as a knuckle bump on the right edge.',
  // As the Thumb-first three: pitch 25 frees the thumb, the fingers' flex cancels it.
  root: [25, 0, 0],
  joints: {
    // Three fingers upright, the bind fan closed a little so they stand as parallel bars.
    index_mcp: [25, -2, 0],
    middle_mcp: [25, -1, 0],
    ring_mcp: [25, 1, 0],
    // Pinky curled tight (as in Fuck You).
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [50, 14, 0],
    pinky_pip: [115, 0, 0],
    pinky_dip: [70, 0, 0],
    thumb_cmc: [15, 15, -30],
    thumb_ip: [-10, 0, 0],
  },
};
