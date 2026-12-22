/**
 * Finger heart 🫰 — the Korean finger heart: the index bent across the top of a loose fist and the
 * thumb tip crossing it near the tip, the two tips side by side at the top-left like a tiny heart;
 * middle, ring and pinky curled as stepped bars below (the vendors' stepped backs).
 * Compromise: the rig's short thumb only reaches the index once the index is cupped at the cmc and
 * folded square at the knuckle, so the crossing sits on the front of the fist rather than above it.
 * Seen with the fingertips toward the camera and the palm up (looking onto the curled fingers), the
 * index lies diagonally over the fist and the thumb tip rises behind it at the top-left: the cross
 * of the two digits is the read, the heart is their two tips.
 */
export default {
  id: 'finger-heart',
  label: 'Finger heart',
  glyph: '🫰',
  pack: 'emoji',
  sets: ['cultural'],
  tags: ['love', 'like', 'friendly', 'korea', 'emoji'],
  description: 'Thumb and index crossed into a tiny heart: the Korean finger heart, love; elsewhere also money or a snap.',
  hotspot: 'thumb_tip',
  facing: 'side',
  brief: 'Finger heart: thumb and index crossed near their tips so the two tips sit side by side at the top like a tiny heart; middle, ring and pinky curled into a loose fist, their bars stepping down to the right. Seen onto the curled fingers, rolled so the crossing is at the top-left. Hotspot: the thumb tip, the top of the heart.',
  // Pitch 140 turns the fingertips toward the camera with the palm up and forward (the curled
  // fingers face the viewer as bars; at 120 the back of the fist was seen edge-on and filled with
  // ink); yaw −25 and roll −40 lean the fist so the index lies diagonally up to the right and the
  // thumb tip rises beside its tip at the top-left, the two tips side by side like a tiny heart.
  root: [140, -25, -40],
  joints: {
    // Thumb raised along the side of the folded index, tip up past it.
    thumb_cmc: [35, -10, 15],
    thumb_mcp: [2, 0, 0],
    thumb_ip: [26, 0, 0],
    // Index cupped at the cmc and folded square at the knuckle: a straight bar across the fist.
    index_cmc: [24, 0, -9],
    index_mcp: [95, -2, 10],
    index_pip: [27, 0, 0],
    index_dip: [1, 0, 0],
    // Loose fist, the curl varying so the three bars step instead of lining up.
    middle_mcp: [95, -2, 0],
    middle_pip: [83, 0, 0],
    middle_dip: [40, 0, 0],
    ring_mcp: [58, 5, 0],
    ring_pip: [81, 0, 0],
    ring_dip: [40, 0, 0],
    pinky_cmc: [6, 0, 0],
    pinky_mcp: [73, 12, 0],
    pinky_pip: [65, 0, 0],
    pinky_dip: [40, 0, 0],
  },
};
