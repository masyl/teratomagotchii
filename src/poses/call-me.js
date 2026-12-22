/** Call Me 🤙 — back to the camera, rolled 80° clockwise (thumb up and a little left, pinky down-right), pitched 45° so the curled fingers show as bars. */
export default {
  id: 'call-me',
  label: 'Call me',
  glyph: '🤙',
  pack: 'launch',
  sets: ['emoji'],
  tags: ['call', 'greeting', 'contact', 'friendly', 'hawaii', 'launch'],
  description: "Thumb and pinky out like a phone: 'call me'; in Hawaii the shaka, for hello, thanks or hang loose.",
  hotspot: 'thumb_tip',
  facing: 'back',
  brief: 'Shaka / call me: thumb and pinky fully extended, index/middle/ring curled tight. Rolled so the thumb points up (toward the ear) and the pinky reaches out and down (toward the mouth), like a phone. Back of the hand / curled knuckles mostly toward the camera, tipped so the curled fingers show as three stacked bars between thumb and pinky. The thumb must read as its own straight bar with a clear crotch, not a cone growing out of the palm.',
  root: [45, 5, -80],
  joints: {
    // Thumb straight, swung out (spread 40) and raised palmar (flex 25): it stands up as its own bar
    // with a crisp crotch at the index knuckle instead of a cone growing out of the heel.
    // The twist squares off its edge on the index side (one line into the crotch, no tick).
    thumb_cmc: [25, 40, -50],
    thumb_mcp: [0, 0, 0],
    thumb_ip: [0, 0, 0],
    // Curled fingers, fan closed; fingertips rest on the palm (not buried in it).
    index_mcp: [90, -8, 0],
    index_pip: [80, 0, 0],
    index_dip: [42, 0, 0],
    middle_mcp: [90, -2, 0],
    middle_pip: [80, 0, 0],
    middle_dip: [55, 0, 0],
    ring_mcp: [90, 5, 0],
    ring_pip: [80, 0, 0],
    ring_dip: [50, 0, 0],
    // Pinky straight and spread out; the MCP flex offsets the 45° pitch so it lies in the screen plane.
    pinky_mcp: [24, -20, 0],
  },
};
