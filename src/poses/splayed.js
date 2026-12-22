/** Splayed 🖐️ — palm to the camera with the thumb on screen-right, as the vendors draw it, upright, tipped back 6° and turned 5° for depth, every digit fanned wide. */
export default {
  id: 'splayed',
  label: 'Splayed',
  glyph: '🖐️',
  pack: 'emoji',
  sets: ['counting'],
  tags: ['counting', 'greeting', 'celebration', 'grab', 'friendly', 'emoji', 'sensitive'],
  description: 'Open palm, all five fingers spread: five, hello or a high five; pushed at someone in Greece, an insult.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'Hand with fingers splayed: open palm toward the camera, upright, all five digits straight and spread wide apart with clear gaps between them, thumb well out on screen-right.',
  root: [6, 175, -2],
  joints: {
    // The thumb's own rest direction (up and out, ~45°) reads best: more spread lays it flat as a
    // stub at the side of the palm, palmar flex shortens it.
    thumb_cmc: [0, 6, 0],
    // Fan far wider than bind (index +24°, middle +5°, ring −15°, pinky −30° from the hand axis):
    // every gap opens to the background just above the crotch. A tighter fan leaves long ink
    // wedges with hairline slivers of background between the fingers.
    index_mcp: [0, 16, 0],
    middle_mcp: [0, 3, 0],
    ring_mcp: [0, -10, 0],
    pinky_mcp: [0, -18, 0],
  },
};
