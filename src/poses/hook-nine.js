/**
 * Hook Nine — mainland Chinese counting: 9 is the index bent into a hook (Taiwan shows 9 with four
 * digits instead; Hong Kong uses both).
 * Facing: fist face to the camera, turned 20° (pinky side forward), so the curled finger bars and
 * the thumb read as a fist and the hook bends out to the right of it, past its edge (seen from the
 * thumb side the hook tip lands on the curled middle finger and the two merge into one lump).
 */
export default {
  id: 'hook-nine',
  label: 'Hook nine',
  glyph: '',
  pack: 'cultural',
  sets: ['counting'],
  tags: ['counting', 'calm', 'china', 'cultural'],
  description: 'Index crooked into a hook above a fist: the number nine in mainland Chinese counting.',
  hotspot: 'index_pip_knuckle',
  facing: 'palm',
  brief: 'Chinese counting nine: a fist (middle, ring, pinky curled tight, their middle phalanges as bars, thumb across them) with the index raised and crooked into a hook: straight from the knuckle, bent hard at the middle joint, tip pointing down. Palm side toward the camera, turned a little so the index rises as a fourth bar at the right of the fist and its hook curls out to the right instead of straight at the viewer. Hotspot: the top of the hook (the bent middle joint).',
  // Yaw −160 turns the fist face 20° (pinky side forward): any further and the curled middle finger
  // covers the index's base, leaving a white sliver between two lines. Pitch −10 looks a little
  // down onto the fist so the bars stay short; roll −8 leans the index out to the right.
  root: [-10, -160, -8],
  joints: {
    // Hook: the knuckle leans back 15° to lift the bend above the bars; spread +20 moves the index
    // out of the fist toward the thumb side, and the twists turn the bend plane toward the screen
    // so the hook curls right instead of straight at the viewer.
    index_mcp: [-15, 20, 20],
    index_pip: [100, 0, 10],
    index_dip: [75, 0, 0],
    // Curled fingers and thumb as in Fist: bars down the palm, tips just touching it.
    middle_mcp: [90, -4, 0],
    middle_pip: [95, 0, 0],
    middle_dip: [12, 0, 0],
    ring_cmc: [8, 0, 0],
    ring_mcp: [90, 7, 0],
    ring_pip: [101, 0, 0],
    ring_dip: [16, 0, 0],
    pinky_cmc: [12, 0, 0],
    pinky_mcp: [95, 17, 0],
    pinky_pip: [95, 0, 0],
    pinky_dip: [12, 0, 0],
    thumb_cmc: [45, -30, -70],
    thumb_mcp: [30, 0, 0],
    thumb_ip: [40, 0, 0],
  },
};
