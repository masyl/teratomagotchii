/** Leftwards hand 🫲 — Rightwards hand's handshape seen from the palm (Twemoji draws its crease), rolled 88° counter-clockwise so the fingers point left and the thumb stands up: still a right hand. */
export default {
  id: 'leftwards',
  label: 'Leftwards hand',
  glyph: '🫲',
  pack: 'emoji',
  tags: ['deal', 'greeting', 'back', 'friendly', 'emoji'],
  description: 'Flat hand reaching to the left, thumb up: ready to shake hands, or showing the way back.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'A flat hand reaching to the left, ready for a handshake: four fingers straight and pressed together pointing left, thumb raised up off the index with a clear crotch. Palm toward the camera, a slight turn so the top (thumb) edge comes forward. Hotspot: the middle fingertip, the furthest point left.',
  // Rightwards' facing seen from the other side: yaw 168 brings the thumb edge 12° toward the camera,
  // pitch 6 tips the fingertips toward the viewer and the MCP flex below lays them back flat.
  root: [6, 168, 88],
  joints: {
    // Thumb opened away from the index and bent back a touch: it stands up as its own rounded bar.
    thumb_cmc: [5, 22, 0],
    thumb_mcp: [-5, 0, 0],
    thumb_ip: [-5, 0, 0],
    // Fan closed so the four fingers lie parallel and touching (one shared line between each pair).
    index_mcp: [6, -8, 0],
    middle_mcp: [6, -2, 0],
    ring_cmc: [3, 0, 0],
    ring_mcp: [6, 5, 0],
    pinky_cmc: [6, 0, 0],
    pinky_mcp: [6, 12, 0],
  },
};
