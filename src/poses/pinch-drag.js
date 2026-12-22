/**
 * Pinch & drag 🤏 — the hand cursor while dragging (docs/ARCHITECTURE.md, "Cursor contexts").
 * Seen from the thumb side and the fingertips (camera in the hand frame ≈ radial 0.55, distal 0.8,
 * dorsal 0.1), nearly square to the loop that the thumb and index close, so the loop shows with
 * daylight inside it: the thumb is the nearest digit, rising from the heel on the left, and the
 * index arches over from its knuckle and comes down onto the thumb tip at the top-left, where the
 * pinch point is (the derived `pinch` marker, between their pads: the hotspot on the contact).
 * The hand's body hangs below-right of it, like the pointer's. Middle curls loosely beside the
 * index; ring and pinky fold in behind it, out of the loop and with no slivers of ink.
 * The rig's thumb is short (its tip reaches ~48 u from the CMC), so the index folds ~90° at the
 * knuckle with the knuckle cupped forward (index_cmc) for the tips to meet: they press ~0.3 u
 * into each other just past their pads (pads ~4 u apart), and the loop's opening is about 6 u
 * across: about the most this thumb allows (a straighter index or thumb loses the contact).
 */
export default {
  id: 'pinch-drag',
  label: 'Pinch & drag',
  glyph: '🤏',
  pack: 'cursor',
  tags: ['grab', 'select', 'calm', 'cursor'],
  description: 'Thumb and index fingertips pinched together on a point, the other fingers curled: holding what is being dragged.',
  hotspot: 'pinch',
  facing: 'side',
  brief: "Pinch & drag: the thumb and index fingertips pressed together on the point being dragged (the hotspot is the pinch point between their pads), closing a small loop with daylight inside. Seen from the thumb side and the fingertips: the thumb nearest, rising from the heel, the index arching over to meet it at the top-left like a pointer's fingertip, middle loosely curled beside it, ring and pinky folded behind. Reads at cursor size as a hand pinching something small.",
  // Pitch 83 turns the fingertips toward the camera, yaw 34 brings the thumb side round, roll 4
  // puts the pinch at the top-left with the body below-right.
  root: [83, 34, 4],
  joints: {
    // Thumb flexed palmar at the CMC, swung out and twisted so its tip faces the index tip, bent
    // at the MCP and tipped back at the IP: the loop's lower side.
    thumb_cmc: [31, 22, -38],
    thumb_mcp: [43, 0, 0],
    thumb_ip: [-12, 0, 0],
    // Index cupped forward at the cmc, folded ~90° at the knuckle (spread and twist aim it at the
    // thumb), the rest gently bent: the loop's upper side, its tip down onto the thumb's.
    index_cmc: [22, 0, 0],
    index_mcp: [93, -20, 11],
    index_pip: [44, 0, 0],
    index_dip: [5, 0, 0],
    // Middle loosely curled; ring and pinky folded at the knuckle behind it.
    middle_mcp: [52, -4, 0],
    middle_pip: [58, 0, 0],
    middle_dip: [26, 0, 0],
    ring_mcp: [94, -12, 0],
    ring_pip: [30, 0, 0],
    ring_dip: [5, 0, 0],
    pinky_cmc: [8, 0, 0],
    pinky_mcp: [95, 3, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [37, 0, 0],
  },
};
