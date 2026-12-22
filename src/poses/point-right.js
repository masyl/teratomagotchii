/**
 * Point right 👉 — back of the hand to the camera like the vendor emoji, rolled 90° clockwise so the
 * thumb lies on top. Pitched 45° (fingertips toward the camera) so the curled fingers stack as three
 * bars under the index, as in the vendor art; the index MCP flex cancels the pitch so the index
 * stays in the screen plane at full length.
 */
export default {
  id: 'point-right',
  label: 'Point right',
  glyph: '👉',
  pack: 'emoji',
  tags: ['pointing', 'next', 'cursor', 'emoji'],
  description: 'Back of the hand, index pointing right: look over there, this one, or next.',
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'Backhand index pointing right: index straight out to screen-right (its tip the hotspot), middle/ring/pinky curled so they stack as three rounded bars under it, thumb on top along the index, its tip raised a little. Back of the hand toward the camera, wrist on the left.',
  root: [45, 3, -90],
  joints: {
    // Thumb tucked toward the index (spread −5) and lifted off the back a touch, so it rides on top
    // with a crease line where it overlaps the hand.
    thumb_cmc: [10, -5, 0],
    thumb_mcp: [5, 0, 0],
    thumb_ip: [5, 0, 0],
    index_mcp: [45, -6, 0],
    middle_mcp: [90, -2, 0],
    middle_pip: [80, 0, 0],
    middle_dip: [55, 0, 0],
    ring_mcp: [90, 5, 0],
    ring_pip: [80, 0, 0],
    ring_dip: [50, 0, 0],
    pinky_cmc: [8, 0, 0],
    pinky_mcp: [90, 12, 0],
    pinky_pip: [80, 0, 0],
    pinky_dip: [45, 0, 0],
  },
};
