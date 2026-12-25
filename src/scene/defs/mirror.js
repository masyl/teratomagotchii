import { glassPlaces } from '../../objects/onGlass.js';
import { MIRROR } from '../../room/plan.js';

/**
 * The place before the wardrobe mirror (ARCHITECTURE §10.4): the lid of the trunk is the table, the tall glass stands behind it, the
 * open wardrobe on its left, the bed and the nightstand on its right. Its objects are those of objects/mirror.js.
 */
export const mirror = {
  id: 'mirror',
  /** On the lid, 29.7 cm before the glass, looking away from the desk. */
  at: { position: [MIRROR.at[0], MIRROR.at[1], MIRROR.at[2] - 29.7], yaw: 180 },
  /** Less steep than at the desk: the glass shows up to the place where Toma's face would be, and the front edge of the lid still shows. */
  camera: { position: [0, 34, 48], target: [0, 14, -10], fov: 52, minHalfWidth: 0.42 },
  background: '#17131f',
  /** The bulb is twice as far as from the desk, and the eye gets used to it, less so by day. */
  eyes: { night: 1.9, day: 1.1 },
  /** The lid, but for its edge. On the right the bed is near. */
  bounds: { minX: -41.8, maxX: 26.6, minZ: -24.8, maxZ: 17 },
  surface: { cell: 3.8, x: -41.8, z: -24.8, cols: 18, rows: 11, props: [] },
  /** What else is at home here finds its own place (§9.4). */
  spawns: { gotchii: [0, 0, -5.8], camera: [-20.9, 0, 1.8] },
  rest: [21, 3, 16],
  narrow: { aspect: 0.9, spawns: { gotchii: [0, 0, -5.8], camera: [-13.3, 0, 5.6] }, rest: [10, 3, 22] },
  /** Where photos can be stuck on the glass. */
  fixtures: glassPlaces,
  /** From near (§10.7) the eye is lower than elsewhere: his reflection stays in the picture. */
  near: { level: 19, high: 30 },
  looks: { front: { yaw: 0, pitch: 0 }, left: { yaw: 32, pitch: 14 }, right: { yaw: -42, pitch: 10 } },
};
