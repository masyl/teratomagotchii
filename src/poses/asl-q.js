/**
 * ASL Q — the G handshape turned down: index and thumb both pointing down, apart
 * (docs/research/collections/sign-language.md §3a). Back of the hand to the viewer, turned 25°,
 * with the thumb swung a little wider than in G so it stands clear of the index instead of
 * hiding behind it.
 */
export default {
  id: 'asl-q',
  label: 'ASL Q',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter Q in ASL fingerspelling: G turned down, the index and thumb both pointing down.',
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'ASL Q: index straight and pointing down, the thumb pointing down beside it at a small angle with a clear gap (a downward G); middle, ring and pinky curled into the palm. Back of the hand toward the viewer, turned 25° so the knuckles read; the thumb is a short second prong on screen-right of the index.',
  review: {
    status: 'unreviewed',
    note: 'Draft, not reviewed by a Deaf signer. The thumb is opened ~30° from the index (Q\'s is near parallel) so it shows from the front; parallel, it hides behind the index, and the rig\'s short thumb ends at the knuckles, so it cannot run beside the index from any side. Close to Point down 👇: the thumb pointing down, not out, is the only difference. Handspeak draws Q from the signer\'s side.',
  },
  // Fingers down (roll 180), the back of the hand to the viewer, turned 25°.
  root: [0, 25, 180],
  joints: {
    // Index straight down, the bind fan closed.
    index_mcp: [0, -8, 0],
    // Thumb down beside it, out of the palm a little and swung clear of the index, joints straight.
    thumb_cmc: [30, -12, -20],
    thumb_mcp: [-10, 0, 0],
    thumb_ip: [-10, 0, 0],
    // Curled fingers as in Fist.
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
  },
};
