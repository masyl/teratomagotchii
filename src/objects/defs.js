import * as THREE from 'three';
import { buildBasin, buildBowl, buildBrush, buildSponge, buildSpoon, buildTowel } from './builders.js';

/**
 * The six care objects and every number that tunes them (ARCHITECTURE §9.2, §9.3; provisional).
 * Units: cm, seconds, degrees. An object's origin is the middle of its body: two hands cup it there.
 *
 * On top of the documented format:
 *   home         the place it belongs to (docs/SCENES.md): 'desk', 'bed', 'window', 'mirror', 'floor'
 *   rest         height of the origin above the table when it lies there
 *   footprint    { half: [x, z], round }: what it covers when it lies there, for the grid (ARCHITECTURE §8.1): half
 *                sizes; `round`: the same whichever way it is turned
 *   yaw          turn on the table at the start
 *   level        one-hand hold: the body stays upright in the world, however the hand is turned
 *   opening      containers: { y, radius, slack }, the surface of the content in the object's frame,
 *                and how far above it a tip already counts as dipped
 *   slots        what it offers to others (ARCHITECTURE §8.2): { name: {} }
 *   fits         where it may lie in relation to others, the first that suits wins: { slot: 'host.name', where: the parts
 *                of the host that the pointer may be on ('content', 'side', 'near' within `reach` cm), at, turn: how it
 *                lies in the host's frame, content: it lies in what the host gives, pick: { at, radius } its pick sphere
 *                there, hands: only when held in so many }, or with `beside`: a place of the grid next to the host, turned `yaw`
 *   use.reach    feeding: distance from the tip to the mouth, halfway between the controls' hover (about
 *                2.8) and press (about 0.7)
 */

/** How objects move when no hand has them, and what counts as rubbing. */
export const MOTION = {
  gravity: 400,
  /** Approach of a dropped object to upright and to the inside of the table, 1/s. */
  settle: 14,
  /** A thing whose place is behind another one goes over it this high above the table, cm. */
  hop: 15,
  /** On its way into a slot it stays this high above its place until it is over it, cm. */
  over: 6,
  /** The tip rubs when it moves faster than this, cm/s. */
  rubSpeed: 4,
  /** Smoothing of the tip's speed, 1/s. */
  rubSmoothing: 20,
  /** A tool starts to work this long after it was taken: until then the hand still reaches it, s. */
  pickUp: 0.25,
  /** What is taken off him and is this far from him, cm, within this time, s, was pulled off suddenly. */
  whisk: { reach: 15, time: 0.5 },
  /** Seconds between two drips of a wet sponge in the hand. */
  dripEvery: 0.14,
};

/**
 * A one-hand hold (§7.4: grip frame of the right hand, +Y fingertips, +Z back of the hand, −X the
 * thumb side): the object's `point` sits at `at`, its X axis along `x` and its top toward `up`.
 */
export function holdBy({ point = [0, 0, 0], at, x, up }) {
  const ex = new THREE.Vector3(...x).normalize();
  const ez = new THREE.Vector3(...x).cross(new THREE.Vector3(...up)).normalize();
  const ey = new THREE.Vector3().crossVectors(ez, ex);
  const m = new THREE.Matrix4().makeBasis(ex, ey, ez);
  const offset = new THREE.Vector3(...at).sub(new THREE.Vector3(...point).applyMatrix4(m));
  const euler = new THREE.Euler().setFromRotationMatrix(m, 'XYZ');
  return { offset: offset.toArray(), rotation: [euler.x, euler.y, euler.z].map(THREE.MathUtils.radToDeg) };
}

/** The same for a slot, in the frame of the host: where the thing lies in it. */
function lieBy(how) {
  const { offset, rotation } = holdBy(how);
  return { at: offset, turn: rotation };
}

/** The towel hangs over the basin's rim, in front and to the left: the way to the water stays free. */
const EDGE = -28;
const onRim = (degrees, radius, y) => [radius * Math.sin(THREE.MathUtils.degToRad(degrees)), y, radius * Math.cos(THREE.MathUtils.degToRad(degrees))];

export const OBJECT_DEFS = [
  {
    id: 'sponge',
    nameKey: 'object.sponge',
    category: 'washing',
    home: 'desk',
    grab: {
      hands: 'one',
      pose: { one: 'grip' },
      // Flat against the palm, sticking out past the thumb.
      hold: { one: holdBy({ at: [-3, 3.5, -3.2], x: [1, 0.15, 0], up: [0, 0, 1] }) },
      depthBias: 0.6,
    },
    pickRadius: 5,
    rest: 2.2,
    footprint: { half: [4.8, 3.4] },
    build: buildSponge,
    tip: [0, -1, 0],
    tipRadius: 2.4,
    needs: 'wet',
    takes: { from: 'basin', flag: 'wet' },
    gives: null,
    use: { kind: 'wash', rate: 0.25, zone: null, rub: true },
    fits: [
      { slot: 'basin.water', where: ['content'], content: true, at: [0.8, 1.7, -0.6], turn: [3, 24, 4], pick: { at: [0, 0, 0], radius: 3.8 } },
      { slot: 'basin.rim', where: ['side', 'near'], reach: 2.5, at: [2, 4.5, -5.4], turn: [30, 0, 0], pick: { at: [0, 0, 0], radius: 3.8 } },
    ],
  },
  {
    id: 'basin',
    nameKey: 'object.basin',
    category: 'washing',
    home: 'desk',
    grab: { hands: 'two', pose: { two: 'cup' }, width: 18, depthBias: 0.6 },
    pickRadius: 8,
    rest: 3.5,
    footprint: { half: [9.5, 9.5], round: true },
    build: buildBasin,
    tip: null,
    tipRadius: 0,
    needs: null,
    takes: null,
    gives: 'wet',
    opening: { y: 1.8, radius: 7.6, slack: 0.8 },
    slots: { water: {}, rim: {}, edge: {} },
    use: null,
  },
  {
    id: 'towel',
    nameKey: 'object.towel',
    category: 'care',
    home: 'desk',
    grab: {
      hands: 'either',
      pose: { one: 'grip', two: 'cup' },
      hold: { one: holdBy({ at: [-4, 3, -3.6], x: [1, 0, 0], up: [0, 0, 1] }) },
      width: 16,
      depthBias: 0.6,
    },
    pickRadius: 6,
    rest: 1.8,
    footprint: { half: [5.7, 4.6] },
    level: true,
    build: buildTowel,
    tip: [0, 0, 0],
    tipRadius: 2.6,
    needs: null,
    takes: null,
    gives: null,
    use: { kind: 'dry', rate: 0.35, zone: null, rub: true },
    fits: [
      { slot: 'basin.edge', where: ['content', 'side', 'near'], reach: 2.5, at: onRim(EDGE, 8.3, 3.85), turn: [0, EDGE, 0], pick: { at: [-0.6, -1.5, 0.8], radius: 3.2 } },
      { slot: 'gotchii.top', where: ['side'], at: [0, 1.1, 0], pick: { at: [0, -1.5, 0], radius: 5 } },
    ],
  },
  {
    id: 'brush',
    nameKey: 'object.brush',
    category: 'brushing',
    home: 'desk',
    grab: {
      hands: 'one',
      pose: { one: 'grip' },
      // By the neck, across the palm: the head past the thumb, leaning to the fingertips,
      // the bristles away from the palm.
      hold: { one: holdBy({ point: [2.6, -0.9, 0], at: [-1.2, 2.6, -2.4], x: [0.8, -0.6, 0], up: [0.25, 0.35, -0.9] }) },
      depthBias: 0.6,
    },
    pickRadius: 5.5,
    rest: 2,
    footprint: { half: [8.4, 3.3] },
    build: buildBrush,
    tip: [-4, 1.6, 0],
    tipRadius: 2.2,
    needs: null,
    takes: null,
    gives: null,
    use: { kind: 'brush', rate: 0.25, zone: 'hair', rub: true },
    closeWork: { lift: 0.15, tip: [-6.6, 1.7, 0] },
    // Its handle to the player.
    fits: [{ slot: 'gotchii.side', beside: true, where: ['side', 'near'], reach: 5, yaw: -90 }],
  },
  {
    id: 'spoon',
    nameKey: 'object.spoon',
    category: 'feeding',
    home: 'desk',
    grab: {
      hands: 'one',
      pose: { one: 'pinch' },
      // The handle between the thumb and index pads, the bowl of the spoon ahead of them.
      hold: { one: holdBy({ point: [3, 0.2, 0], at: [-2.9, -0.2, -4.8], x: [0.8, -0.35, 0.3], up: [0.2, -0.1, 1] }) },
      depthBias: 0.6,
    },
    pickRadius: 5.5,
    rest: 1,
    footprint: { half: [7.9, 2.8] },
    yaw: -90,
    build: buildSpoon,
    tip: [-4.8, 0.6, 0],
    tipRadius: 2.2,
    needs: 'loaded',
    takes: { from: 'bowl', flag: 'loaded' },
    gives: null,
    use: { kind: 'feed', amount: 0.2, zone: 'mouth', rub: false, reach: 1.8 },
    // It stands in the mush, the handle up and away from the player.
    fits: [{
      slot: 'bowl.mush', where: ['content', 'side', 'near'], reach: 2.5, content: true,
      ...lieBy({ point: [-4.8, 0, 0], at: [-0.8, 1.2, 1.6], x: [0.3, 0.82, -0.49], up: [0, 0.4, 1] }),
      pick: { at: [3.6, 0, 0], radius: 3.4 },
    }, {
      // Across the rim, empty, its handle to the front and the left: at home there where the table has no squares to spare. No press leaves it there.
      slot: 'bowl.rim', where: [], at: [-1.9, 3.7, 1.6], turn: [0, -140, 0], pick: { at: [4.6, 0, 0], radius: 3 },
    }],
  },
  {
    id: 'bowl',
    nameKey: 'object.bowl',
    category: 'feeding',
    home: 'desk',
    grab: {
      hands: 'either',
      pose: { one: 'grip', two: 'cup' },
      // By its side, clear of the palm so the mush stays in sight.
      hold: { one: holdBy({ at: [-7.6, 4, -4.6], x: [1, 0, 0], up: [0, 0, 1] }) },
      width: 13,
      // None: raised, the fingers under it show through the mush.
      depthBias: 0,
    },
    pickRadius: 6,
    rest: 2.6,
    footprint: { half: [6.4, 6.4], round: true },
    level: true,
    build: buildBowl,
    tip: null,
    tipRadius: 0,
    needs: null,
    takes: null,
    gives: 'food',
    opening: { y: 1.6, radius: 4.9, slack: 0.8 },
    slots: { mush: {}, rim: {} },
    use: null,
  },
];
