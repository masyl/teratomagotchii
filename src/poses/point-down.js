/**
 * Point down 👇 — back of the hand to the camera like the vendor emoji: wrist at the top, index down,
 * thumb out to screen-right. Pitched 40° (fingertips toward the camera) so the curled fingers hang
 * as three rounded loops beside the index instead of flat knuckle bumps; the index MCP flex cancels
 * the pitch so the index stays in the screen plane at full length. Yaw −3 keeps the curled fingers
 * from merging into an ink blot in the three-quarter view.
 */
export default {
  id: 'point-down',
  label: 'Point down',
  glyph: '👇',
  pack: 'emoji',
  tags: ['pointing', 'down', 'cursor', 'emoji'],
  description: 'Back of the hand, index pointing down: see below, right here, or scroll down.',
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'Backhand index pointing down: index straight down (its tip the hotspot), middle/ring/pinky curled so they hang as three rounded loops on the left of the index, thumb out to screen-right and down. Back of the hand toward the camera, wrist at the top.',
  root: [40, -3, 180],
  joints: {
    thumb_cmc: [0, 10, 0],
    thumb_mcp: [5, 0, 0],
    thumb_ip: [5, 0, 0],
    index_mcp: [40, -6, 0],
    middle_mcp: [90, -2, 0],
    middle_pip: [80, 0, 0],
    middle_dip: [55, 0, 0],
    ring_mcp: [90, 5, 0],
    ring_pip: [80, 0, 0],
    ring_dip: [50, 0, 0],
    pinky_cmc: [8, 0, 0],
    pinky_mcp: [95, 12, 0],
    pinky_pip: [80, 0, 0],
    pinky_dip: [45, 0, 0],
  },
};
