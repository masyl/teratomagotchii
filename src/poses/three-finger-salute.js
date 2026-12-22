/**
 * Three-finger salute — the Scout sign (worldwide since 1908) and, from The Hunger Games, a
 * pro-democracy sign in TH, MM and HK. Palm to the camera, as it is shown to others: the only
 * facing where the thumb visibly crosses the palm to hold the pinky down.
 */
export default {
  id: 'three-finger-salute',
  label: 'Three-finger salute',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['salute', 'promise', 'protest', 'solidarity', 'counting', 'southeast-asia', 'cultural', 'sensitive'],
  description: 'Three fingers up, thumb holding the pinky: three in the US, the Scout sign, a pro-democracy salute in Southeast Asia.',
  hotspot: 'middle_tip',
  facing: 'palm',
  brief: 'Three-finger salute / Scout sign: index, middle and ring straight up and pressed together, pinky curled down, the thumb folded across the palm with its tip pressing on the curled pinky, holding it down. Palm toward the camera, upright: the thumb reads as a bar crossing the lower palm diagonally to the pinky at the far edge.',
  // Turned 5° off square (thumb side forward): square on, the thumb's top edge grazes the palm's
  // edge under the index knuckle and the two outlines merge into a wedge of ink.
  root: [0, 175, 0],
  joints: {
    // The three raised fingers: close the bind fan so they stand parallel and touching.
    index_mcp: [0, -8, 0],
    middle_mcp: [0, -2, 0],
    ring_mcp: [0, 5, 0],
    // The rig's thumb is short (it cannot reach a pinky curled flat on the palm), so the pinky meets
    // it halfway: cupped forward at the cmc, swung toward the thumb and twisted so its curl ends
    // near the middle of the palm, where it still shows as a fat bar beside the ring.
    pinky_cmc: [21, 6, 0],
    pinky_mcp: [91, 18, 20],
    pinky_pip: [105, 0, 0],
    pinky_dip: [44, 0, 0],
    // Thumb swung all the way across (spread and twist at their limits), bent at the MCP so its
    // tip comes down on the curled pinky, the end straightened a touch; pressed in ~1.5 u, so the
    // contact is one shared line, not a wedge.
    thumb_cmc: [18, -60, -70],
    thumb_mcp: [53, 0, 0],
    thumb_ip: [-15, 0, 0],
  },
};
