/** Pick spheres, cm. Around the lamp's head: its middle is up the shade from the opening. */
const LAMP_HEAD = { middle: [0, 2.5, 0], radius: 6 };
/** Around the radio's case. */
const RADIO_BODY = { middle: [0, 5.5, 0], radius: 9 };

/** The place at Toma's desk: the part of the room it plays on, its view, and where things are (ARCHITECTURE §10). */

export const desk = {
  id: 'desk',
  /** The part of the room it plays on, and where its origin is in the room's plan. */
  part: 'desk',
  at: { position: [0, 0, 0], yaw: 0 },
  camera: {
    position: [0, 36, 44],
    /** High enough for the head of the lamp to show under the bar. */
    target: [0, 4, -4],
    fov: 52,
    /** The least that shows on each side of the middle, as a slope: a narrow screen widens the fov for it. */
    minHalfWidth: 0.42,
  },
  /** Never seen from inside the room. */
  background: '#17131f',
  /** What can be touched there besides Gotchii and the objects. The radio's touch opens its close-up (closeups/defs/radio.js). */
  fixtures: ({ fixture, room, part: { lamp, radio } }) => [
    fixture({ id: 'lamp', nameKey: 'object.lamp', part: lamp.head, ...LAMP_HEAD, outlined: lamp.group, onPoke: () => room.lights.set('lamp', !room.lights.get('lamp')) }),
    fixture({ id: 'radio', nameKey: 'object.radio', part: radio.group, ...RADIO_BODY, ownGrid: true }),
  ],
  /** Where things may be put, whole: whole squares of `surface`, 6 cm or more from the scenery. */
  bounds: { minX: -38, maxX: 38, minZ: -24.8, maxZ: 17 },
  /**
   * The invisible grid of the table top (ARCHITECTURE §8.1): the corner at the back left, the squares, and what stands
   * there for good: `at` [x, z], `half` its half sizes.
   */
  surface: {
    cell: 3.8,
    x: -38,
    z: -43.8,
    cols: 20,
    rows: 16,
    props: [
      { id: 'lamp', at: [-36, -36], half: [4.8, 4.8] },
      { id: 'books', at: [-17.5, -35.5], half: [7.9, 4.6] },
      { id: 'pencils', at: [-4.5, -38], half: [2.8, 2.8] },
      { id: 'radio', at: [20.5, -36], half: [8.8, 4] },
      { id: 'cactus', at: [36, -36], half: [4.4, 4.4] },
    ],
  },
  /** Each on whole squares, and no two share one, on both layouts. */
  spawns: {
    gotchii: [0, 0, -2],
    sponge: [-32.3, 0, 1.8],
    basin: [-28.5, 0, -15.3],
    towel: [-13.3, 0, 11.3],
    brush: [13.3, 0, 13.2],
    spoon: [30.4, 0, 3.7],
    bowl: [30.4, 0, -13.4],
    jar: [-15.2, 0, -17.2],
  },
  /** Where the right hand lies when nobody drives it; x is mirrored for the left. */
  rest: [22, 3, 16],
  /** On an upright screen (width / height below `aspect`) everything stands closer to the middle. */
  narrow: {
    aspect: 0.9,
    spawns: {
      gotchii: [0, 0, -5.8],
      sponge: [-13.3, 0, 1.8],
      basin: [-17.1, 0, -15.3],
      towel: [-9.5, 0, 11.3],
      brush: [9.5, 0, 13.2],
      spoon: [15.2, 0, -0.1],
      bowl: [22.8, 0, -17.2],
      jar: [11.4, 0, -21],
    },
    /** The spoon lies across the bowl at the start: the squares it would lie on (its place above, while the bowl is elsewhere) are free for what is brought here. The
     *  bowl is far to the right so that its handle leaves the radio free to touch. */
    seats: { spoon: 'bowl.rim' },
    rest: [10, 3, 22],
  },
  looks: { front: { yaw: 0, pitch: 0 }, left: { yaw: 55, pitch: 16 }, right: { yaw: -55, pitch: 16 } },
};
