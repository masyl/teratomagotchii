import { desk } from '../../src/scene/defs/desk.js';

/**
 * The places of the checks (`launch({ places: true })`): the game's desk and two that only try the way a place is made (ARCHITECTURE §10),
 * whatever places the game has. They stand on the room's own bed and rug.
 */
const view = {
  camera: { position: [0, 36, 44], target: [0, 4, -4], fov: 52, minHalfWidth: 0.42 },
  bounds: { minX: -34.2, maxX: 34.2, minZ: -24.8, maxZ: 17 },
};

export const DEFS = [
  desk,
  {
    id: 'bed',
    at: { position: [-80, -21.4, 165], yaw: 0 },
    ...view,
    spawns: { gotchii: [0, 0, -5.8], blanket: [-17.1, 0, 5.6], pillow: [11.4, 0, 5.6] },
    looks: { front: { yaw: 0, pitch: 0 }, left: { yaw: 55, pitch: 10 }, right: { yaw: -55, pitch: 10 } },
  },
  {
    // It faces the door: turned in the room. It gives no place to the objects of the rug: they find one.
    id: 'floor',
    at: { position: [65, -71.2, 66], yaw: -90 },
    ...view,
    spawns: { gotchii: [0, 0, -2] },
  },
];
