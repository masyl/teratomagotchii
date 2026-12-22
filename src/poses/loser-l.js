/**
 * Loser L — US "loser" taunt (1990s; northern CN: the number 8). Palm to the camera: only a right
 * hand seen from the palm side draws the L the right way round for the viewer (from the back it is
 * a mirrored ⅃). Leaned back 20° so the raised thumb shows as its own bar off the palm.
 */
export default {
  id: 'loser-l',
  label: 'Loser L',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['insult', 'counting', 'mocking', 'us', 'china', 'cultural', 'sensitive'],
  description: "Thumb and index in an L: the US 'loser' taunt; in northern Chinese counting, the number eight.",
  hotspot: 'index_tip',
  facing: 'palm',
  brief: 'Loser L: index straight up and thumb straight out to the side at a right angle, together drawing a capital L for the viewer (index the upright, thumb the foot pointing screen-right); middle/ring/pinky curled tight. Palm toward the camera, upright, tipped back a little so the thumb reads as its own bar with a crease at its base, not a wedge of web.',
  // Pitch + with the palm forward leans the fingertips away; the index flex below cancels it, so
  // only the palm and thumb tip back. Roll 5 lifts the thumb level.
  root: [20, 180, 5],
  joints: {
    // Thumb swung out to the side (spread) and lifted a little off the palm (flex); the MCP/IP
    // spread bends the free part back up, so the foot of the L is level and its top edge curves
    // into the index as one concave line. More flex lays it over the palm with ticks at both ends.
    thumb_cmc: [15, 55, -30],
    thumb_mcp: [0, -15, 0],
    thumb_ip: [0, -10, 0],
    // Index upright: flex cancels the root pitch, spread closes the bind fan.
    index_mcp: [20, -6, 0],
    // Curled fingers (as Pointer): knuckle bumps step down away from the index.
    middle_mcp: [85, -2, 0],
    middle_pip: [85, 0, 0],
    middle_dip: [50, 0, 0],
    ring_mcp: [95, 5, 0],
    ring_pip: [80, 0, 0],
    ring_dip: [30, 0, 0],
    pinky_cmc: [8, 2, 0],
    pinky_mcp: [100, 10, -10],
    pinky_pip: [55, 0, 0],
    pinky_dip: [50, 0, 0],
  },
};
