/**
 * The place on Toma's bed, seen from its pillow: the duvet is the surface, the foot board and the room up to the desk are
 * behind it (ARCHITECTURE §10, §10.3). Its objects are those of objects/bed.js.
 */
export const bed = {
  id: 'bed',
  part: 'bed',
  /** On the duvet (`FURNITURE.bed.top`), in the middle of the bed's width. */
  at: { position: [-80, -20, 170], yaw: 0 },
  camera: { position: [0, 36, 44], target: [0, 4, -4], fov: 52, minHalfWidth: 0.42 },
  background: '#17131f',
  /** The bulb is twice as far as from the desk, and the eye gets used to it, less so by day. */
  eyes: { night: 1.9, day: 1.1 },
  /** The lamp whose light the hands have as they come near it. */
  handLamp: 'nightstand',
  /** The lamp on the nightstand, in the look to the right: a touch puts it on or off. */
  fixtures: ({ fixture, room, part: { nightlamp } }) => [
    fixture({ id: 'nightstand', nameKey: 'object.nightlamp', part: nightlamp.head, middle: [0, 0.5, 0], radius: 9, outlined: nightlamp.group, onPoke: () => room.lights.set('nightstand', !room.lights.get('nightstand')) }),
  ],
  /** The duvet lies flat a little beyond it (room/bed.js). */
  bounds: { minX: -34.2, maxX: 34.2, minZ: -24.8, maxZ: 17 },
  surface: { cell: 3.8, x: -34.2, z: -24.8, cols: 18, rows: 11, props: [] },
  /** Each on whole squares. The middle of the front stays free, to lay something down before him. */
  spawns: {
    gotchii: [0, 0, -2],
    blanket: [-20.9, 0, -17.2],
    pillow: [22.8, 0, -13.4],
    bottle: [20.9, 0, 1.8],
    rabbit: [-15.2, 0, 1.8],
    musicbox: [-24.7, 0, -5.8],
    flashlight: [11.4, 0, 9.4],
  },
  rest: [22, 3, 16],
  narrow: {
    aspect: 0.9,
    /** Before him there is room for a bowl. */
    spawns: {
      gotchii: [0, 0, -5.8],
      blanket: [13.3, 0, 1.8],
      pillow: [-15.2, 0, -13.4],
      bottle: [-13.3, 0, 13.2],
      rabbit: [19, 0, -17.2],
      musicbox: [-13.3, 0, 5.6],
      flashlight: [15.2, 0, 9.4],
    },
    rest: [10, 3, 22],
  },
  /** To the left the window, near the foot; to the right the nightstand, beside the pillow. */
  looks: { front: { yaw: 0, pitch: 0 }, left: { yaw: 19, pitch: 37 }, right: { yaw: -108, pitch: 8 } },
};
