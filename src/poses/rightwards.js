/** Rightwards Hand 🫱 — back of the hand to the camera like the vendors (Twemoji: no palm crease), rolled 88° clockwise so the fingers point right and the thumb stands up. */
export default {
  id: 'rightwards',
  label: 'Rightwards hand',
  glyph: '🫱',
  pack: 'emoji',
  tags: ['deal', 'greeting', 'next', 'friendly', 'emoji'],
  description: 'Flat hand reaching to the right, thumb up: ready to shake hands, or showing the way.',
  hotspot: 'middle_tip',
  facing: 'back',
  brief: 'A flat hand reaching to the right, ready for a handshake: four fingers straight and pressed together pointing right, thumb raised up off the index with a clear crotch. Back of the hand toward the camera, a slight turn so the top (thumb) edge comes forward. Hotspot: the middle fingertip, the furthest point right.',
  // Yaw 12 brings the thumb edge a little toward the camera so the side views are not edge-on;
  // pitch 6 tips the fingertips toward the viewer and the MCP flex below lays them back flat.
  root: [6, 12, -88],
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
