/**
 * Rightwards Pushing Hand 🫸 — an open hand upright, palm turned to the right and three-quarters
 * toward the camera, thumb out on the right (the leading side), the fingers leaning back to the left
 * so the heel leads the push. Vendors draw a left hand here (the mirror of 🫷); a right hand shows
 * its palm instead, the way Point left mirrors Point right.
 */
export default {
  id: 'push-right',
  label: 'Push right',
  glyph: '🫸',
  pack: 'emoji',
  tags: ['stop', 'celebration', 'cancel', 'emphatic', 'emoji'],
  description: 'Open hand pushing to the right: push it away, no thanks; with Push left, a high five or a squeeze.',
  hotspot: 'palm_center',
  facing: 'palm',
  brief: 'Rightwards pushing hand: an open hand held upright, palm facing screen-right as if pushing something away. Fingers straight, a little apart, leaning back to the left; thumb out on the right, the leading side. The palm three-quarters to the camera, so it reads as the mirror image of Push left. Hotspot: the centre of the palm, the pushing surface.',
  // Yaw -135 turns the palm to the right and toward the camera (Push left's yaw 45, from the other
  // side); roll 16 leans the fingers away from the push.
  root: [0, -135, 16],
  joints: {
    // Thumb opened a little off the index, nearly flat: it shows as its own bar on the leading side.
    thumb_cmc: [12, -10, -10],
    thumb_mcp: [0, 0, 0],
    thumb_ip: [-5, 0, 0],
    // Fingers bent back a touch (a firm push) and fanned a little less than at bind.
    index_mcp: [-4, -3, 0],
    middle_mcp: [-4, 0, 0],
    ring_mcp: [-4, 2, 0],
    pinky_mcp: [-4, 5, 0],
  },
};
