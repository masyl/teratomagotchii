/**
 * Point left 👈 — a right hand pointing left that reads at once from the front: palm toward the
 * camera (a right hand's back would put the thumb underneath, the curled fingers on top), rolled
 * 90° counter-clockwise so the thumb lies on top, along the index. Point right's handshape and
 * pitch: the curled fingers stack as three bars under the index, which stays in the screen plane at
 * full length, so the two read as mirror images. The hand cursor's pose over a select box when its
 * body fits on the right (src/ui/CursorSelect.js).
 */
export default {
  id: 'point-left',
  label: 'Point left',
  glyph: '👈',
  pack: 'emoji',
  tags: ['pointing', 'cursor', 'select', 'attention', 'emoji'],
  description: 'Palm side, index pointing left: look over there, this one, or back.',
  hotspot: 'index_tip',
  facing: 'palm',
  brief: 'Index pointing left (its tip the hotspot): index straight out to screen-left, middle/ring/pinky curled so they stack as three rounded bars under it, thumb on top along the index. Palm toward the camera, wrist on the right: the mirror image of Point right.',
  root: [45, 180, 90],
  joints: {
    // As Point right: the thumb tucked toward the index rides on top of it.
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
