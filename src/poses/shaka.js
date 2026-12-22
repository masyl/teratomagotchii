/**
 * Shaka — Hawaii's "hang loose": thumb and pinky out from a loose fist, the back of the hand shown,
 * held level rather than up at the ear like Call me (the same handshape, the phone reading).
 * In Chinese counting the same hand is six, sometimes with the palm toward the signer, as here
 * (cultural.md G1). In New Zealand it is also a gang salute (a reading, not a flag, as on Call me).
 */
export default {
  id: 'shaka',
  label: 'Shaka',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['greeting', 'counting', 'friendly', 'playful', 'hawaii', 'china', 'cultural'],
  description: 'Thumb and pinky out, the back of the hand shown: the Hawaiian shaka, hello or hang loose; six in Chinese counting.',
  hotspot: 'pinky_tip',
  facing: 'back',
  brief: 'Shaka / six: thumb and pinky fully extended to either side, index, middle and ring curled tight. Back of the hand toward the camera, held level: the thumb out to the upper left, the pinky out to the right, the three curled fingers as knuckle bumps along the top between them.',
  // Call me's pitch (the curled fingers show as three bumps), rolled only 20° clockwise instead of
  // 80°: the thumb and pinky spread level, not up to the ear like a phone.
  root: [45, 5, -20],
  joints: {
    // As Call me: the thumb straight, swung out and raised palmar so it stands as its own bar.
    thumb_cmc: [25, 40, -50],
    thumb_mcp: [0, 0, 0],
    thumb_ip: [0, 0, 0],
    index_mcp: [90, -8, 0],
    index_pip: [80, 0, 0],
    index_dip: [42, 0, 0],
    middle_mcp: [90, -2, 0],
    middle_pip: [80, 0, 0],
    middle_dip: [55, 0, 0],
    ring_mcp: [90, 5, 0],
    ring_pip: [80, 0, 0],
    ring_dip: [50, 0, 0],
    pinky_mcp: [24, -20, 0],
  },
};
