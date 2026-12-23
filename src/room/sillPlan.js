/**
 * The numbers of the windowsill that its model (sill.js) and its place (scene/defs/window.js) share, cm. `at`: the origin of the place in
 * the frame of the window's wall: before the pane on the side of the desk. `out`: how far the board stands out of the wall.
 */
export const SILL = { at: [-2, 2.5], out: 16 };
/** What always stands there, from that origin: `half` its half sizes on the surface. */
export const SILL_PROPS = [
  { id: 'plant', at: [-19, -11.4], half: [3.7, 3.7] },
  { id: 'avocado', at: [17.1, -11.4], half: [3.7, 3.7] },
];
