/**
 * Pointer 👆 — the brand mark / classic OS hand cursor (see docs/ARCHITECTURE.md, "Poses").
 * Facing: back of the hand to the camera. The palm is tipped 22° fingertips-toward-camera and the
 * index flexed the same 22° back at its knuckle, so the index stays parallel to the screen at full
 * length while the palm foreshortens and the curled fingers drop lower: the index rises about as
 * far above the knuckles as in the mark. A small clockwise roll (−4°, index re-straightened with
 * spread) steepens the knuckle staircase and lifts the thumb toward the mark's 45°; yaw +3 keeps
 * the curled pinky from poking out of the right edge.
 */
export default {
  id: 'pointer',
  label: 'Pointer',
  glyph: '👆',
  pack: 'launch',
  sets: ['emoji'],
  tags: ['pointing', 'cursor', 'select', 'calm', 'launch'],
  description: 'Index up, the other fingers curled, back of the hand out: the classic pointer cursor, ready to click.',
  hotspot: 'index_tip',
  facing: 'back',
  brief: 'The classic pointer cursor from the reference mark: index straight up (its tip the hotspot), middle/ring/pinky curled so their knuckles read as a staircase of round bumps stepping down to the right, thumb out to screen-left and up at about 45°. Back of the hand toward the camera, upright, a slight tilt for depth.',
  root: [22, 3, -4],
  joints: {
    // Thumb: near bind, opened a little so more of it clears the palm, up-left like the mark.
    thumb_cmc: [0, 10, 0],
    thumb_mcp: [5, 0, 0],
    thumb_ip: [5, 0, 0],
    // Index: flex cancels the root pitch, spread closes the bind fan and cancels the roll → vertical.
    index_mcp: [22, -4, 0],
    // Curled fingers: MCP flex rises middle → ring → pinky so the knuckle bumps step down; PIP/DIP
    // chosen so each fingertip rests on the palm (clearance ≈ 0).
    middle_mcp: [85, -2, 0],
    middle_pip: [85, 0, 0],
    middle_dip: [50, 0, 0],
    ring_mcp: [95, 5, 0],
    ring_pip: [80, 0, 0],
    ring_dip: [30, 0, 0],
    // Pinky: cupped a little at the cmc (and tucked 2° toward the ring) so its knuckle rounds off the
    // corner below the ring's and the right edge stays straight; the skinned palm follows, so the
    // tip still rests on it. The small twist keeps the curl from becoming an ink blot in ¾ view.
    pinky_cmc: [8, 2, 0],
    pinky_mcp: [100, 10, -10],
    pinky_pip: [55, 0, 0],
    pinky_dip: [50, 0, 0],
  },
};
