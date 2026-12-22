/**
 * ASL B — fingerspelling, viewer's view: four fingers straight up and together, the thumb folded
 * across the palm. Turned 12° to the thumb side and tipped back a touch, like Stop, for depth.
 */
export default {
  id: 'asl-b',
  label: 'ASL B',
  glyph: '',
  pack: 'asl-alphabet',
  tags: ['fingerspelling', 'calm', 'asl', 'asl-alphabet'],
  description: 'The letter B of the ASL manual alphabet: a flat hand, fingers up and together, the thumb folded across the palm.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'ASL letter B: index, middle, ring and pinky straight up and pressed together; the thumb folded across the palm toward the ring and pinky bases. Palm toward the viewer, upright; the folded thumb reads as a bar crossing the lower palm.',
  root: [6, 168, 3],
  joints: {
    // Close the bind fan so the four fingers stand parallel and touching (as Stop).
    index_mcp: [0, -8, 0],
    middle_mcp: [0, -2, 0],
    ring_cmc: [3, 0, 0],
    ring_mcp: [0, 5, 0],
    pinky_cmc: [6, 0, 0],
    pinky_mcp: [0, 12, 0],
    // Thumb out of the palm plane, swung toward the fingers and twisted pad-in, then curled across.
    thumb_cmc: [70, -30, -70],
    thumb_mcp: [60, 0, 0],
    thumb_ip: [40, 0, 0],
  },
  review: {
    status: 'unreviewed',
    note: 'Not reviewed by a Deaf signer. The thumb crosses low on the palm (the rig palm is tall), below the finger bases.',
  },
};
