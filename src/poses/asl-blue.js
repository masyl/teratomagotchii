/**
 * Blue (ASL BLUE) — the B hand (four fingers straight and together, thumb folded across the palm),
 * palm to the viewer, turned 20° as if mid-twist. The forearm twist is the hidden emote
 * `asl-blue-twist`.
 */
export default {
  id: 'asl-blue',
  label: 'ASL Blue',
  glyph: '',
  pack: 'sign-words',
  tags: ['color', 'calm', 'asl', 'sign-words'],
  description: 'ASL BLUE: a B hand twisted back and forth from the elbow, a couple of times. Drawn for illustration.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'ASL BLUE: the dominant B hand (fingers straight and together, thumb folded across the palm) held at a comfortable angle, twisted or shaken back and forth from the elbow; the wrist does not bend. Static frame: the B, upright, palm out, turned a little mid-twist and leaning slightly. Sources: Lifeprint BLUE (https://www.lifeprint.com/asl101/pages-signs/b/blue.htm, "b" hand, twist/shake from the elbow).',
  // Yaw 160 turns the thumb side forward (mid-twist), roll 8 leans the fingertips left a touch.
  root: [5, 160, 8],
  joints: {
    // Fingers straight and touching (the bind fan closed); a little cupping on ring and pinky.
    index_mcp: [0, -8, 0],
    middle_mcp: [0, -2, 0],
    ring_cmc: [3, 0, 0],
    ring_mcp: [0, 5, 0],
    pinky_cmc: [6, 0, 0],
    pinky_mcp: [0, 12, 0],
    // B thumb: folded across the palm.
    thumb_cmc: [70, -30, -70],
    thumb_mcp: [60, 0, 0],
    thumb_ip: [40, 0, 0],
  },
  motion: 'asl-blue-twist',
  review: { status: 'unreviewed', note: 'Lifeprint allows any comfortable angle; palm out chosen for legibility. Needs a Deaf ASL reviewer.' },
};
