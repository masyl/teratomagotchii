import { doorGap } from '../../objects/doorGap.js';
import { FURNITURE } from '../../room/plan.js';

/**
 * The place on the rug by the door (ARCHITECTURE §10.5), seen by somebody who sits on the floor: the bottom of the door with the light
 * under it behind Gotchii, the small TV to its right. Its objects are those of objects/floor.js.
 */
export const floor = {
  id: 'floor',
  /** On the rug, 47 cm before the door, looking at it. */
  at: { position: [48, FURNITURE.rug.top, 64], yaw: -90 },
  /** Lower than anywhere else, and less steep: the gap under the door shows over his head. */
  camera: { position: [0, 30, 50], target: [0, 10.5, -14], fov: 52, minHalfWidth: 0.42 },
  background: '#17131f',
  /** The bulb is far overhead, and the eye gets used to it, less so by day. */
  eyes: { night: 2.3, day: 1.25 },
  handLight: { room: 0.54, dark: { tint: '#b9c0ee', room: 0.36 } },
  /** How much of the small TV's light the hands take. */
  telly: 0.45,
  /** Whoever walks around the house stops behind the door. */
  doorstep: true,
  /** Touched, the small TV goes on or off. The door is knocked on, and with the ball in the hand its gap is a place for that. */
  fixtures: ({ fixture, room }) => [
    ...doorGap({ room }),
    fixture({
      id: 'telly', nameKey: 'object.telly', part: room.part('telly').group, middle: [-1, 20, 5], radius: 12,
      onPoke() {
        room.telly.set(!room.telly.on);
        room.telly.click();
      },
    }),
    ...room.doorstep.fixtures(),
  ],
  /** Nothing is laid down on the boards before the door. */
  bounds: { minX: -34.2, maxX: 34.2, minZ: -24.8, maxZ: 17 },
  surface: { cell: 3.8, x: -34.2, z: -24.8, cols: 18, rows: 11, props: [] },
  /** Each on whole squares. The squares before Gotchii stay free, for his controller. */
  spawns: {
    gotchii: [0, 0, -2],
    ball: [15.2, 0, 9.4],
    markers: [-20.9, 0, 11.3],
    paper: [-20.9, 0, 3.7],
    controller: [20.9, 0, -5.8],
    'controller-2': [-17.1, 0, -13.4],
  },
  rest: [21, 3, 17],
  narrow: {
    aspect: 0.9,
    spawns: {
      gotchii: [0, 0, -5.8],
      ball: [7.6, 0, 13.2],
      markers: [-13.3, 0, -3.9],
      paper: [-9.5, 0, 7.5],
      controller: [13.3, 0, 1.8],
      'controller-2': [13.3, 0, -13.4],
    },
    rest: [10, 3, 22],
  },
  /** To the left the door, up to its handle; to the right the TV, and the wardrobe behind it. */
  looks: { front: { yaw: 0, pitch: 0 }, left: { yaw: 26, pitch: 12 }, right: { yaw: -27, pitch: 5 } },
};
