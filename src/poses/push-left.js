/**
 * Leftwards Pushing Hand 🫷 — an open hand upright, palm turned to the left (pushing that way), seen
 * from behind its thumb side: the back three-quarters to the camera, thumb out on the left, the
 * fingers leaning back to the right so the heel leads the push. Push right is its mirror image.
 */
export default {
  id: 'push-left',
  label: 'Push left',
  glyph: '🫷',
  pack: 'emoji',
  tags: ['stop', 'celebration', 'cancel', 'emphatic', 'emoji'],
  description: 'Open hand pushing to the left: push it away, no thanks; with Push right, a high five or a squeeze.',
  hotspot: 'palm_center',
  facing: 'back',
  brief: 'Leftwards pushing hand: an open hand held upright, palm facing screen-left as if pushing something away. Fingers straight, a little apart, leaning back to the right; thumb out on the left, the leading side. Seen from behind the thumb side (back of the hand three-quarters to the camera), so it reads as the mirror image of Push right. Hotspot: the centre of the palm, the pushing surface.',
  // Yaw 45 turns the palm to the left (yaw 90 is edge-on, a thin slab; past 50 the far fingers merge
  // into one bar at icon size); roll -16 leans the fingers away from the push.
  root: [0, 45, -16],
  joints: {
    // Thumb opened a little off the index, nearly flat: it shows as its own bar on the leading side.
    thumb_cmc: [12, -10, -10],
    thumb_mcp: [0, 0, 0],
    thumb_ip: [-5, 0, 0],
    // Fingers bent back a touch (a firm push). Index and middle fanned a little less than at bind,
    // ring and pinky a little more: seen past the index, the far fingers each stay their own bar
    // (fanned less, the pinky hides behind the ring as an ink sliver).
    index_mcp: [-4, -3, 0],
    middle_mcp: [-4, 0, 0],
    ring_mcp: [-4, -4, 0],
    pinky_mcp: [-4, -8, 0],
  },
};
