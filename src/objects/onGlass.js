import * as THREE from 'three';
import { MIRROR } from '../room/plan.js';

/**
 * Photos stuck on the wardrobe mirror (docs/SCENES.md 5.2, camera and markers; ARCHITECTURE §9.8). Along the edges of the glass there are
 * places for them, each a small fixture with one slot. They are there only for a photo in the hand: nothing else ever points at them.
 */

/** Where a photo can go: x, y of its middle, from the middle of the glass at the height of the trunk's top, cm; and how it hangs, degrees. The middle of the glass stays free. */
const PLACES = [
  [-12, 5.2, 4], [-12.3, 14, -5], [-12, 23.2, 3], [-12.2, 33, -3],
  [12.2, 7, -4], [11.9, 16.2, 5], [12.1, 35.8, 3],
];
/** Before the stickers that are on the glass already, cm. */
const OUT = 0.45;
/** A photo that is held over the glass goes to the nearest free place, when that is within, cm. */
const REACH = 10;
const D2R = Math.PI / 180;

const idOf = (i) => `glass-${i + 1}`;
const isPhoto = (it) => it?.def?.made === 'photo';
/** Whether a photo in this slot is stuck on the glass. */
export const isStuck = (slot) => !!slot?.startsWith('glass-');

/** How a photo is there, for its `fits`: flat on the glass, its picture to who looks into it. */
export const ON_GLASS = PLACES.map((_, i) => ({ slot: `${idOf(i)}.photo`, where: ['side'], at: [0, 0, 0], turn: [90, 0, 0], pick: { at: [0, 0, 0], radius: 5.2 }, says: { in: 'stick', out: 'peel' } }));

/** The places on the glass, for the `fixtures` of the scene (ARCHITECTURE §10). */
export function glassPlaces({ game, room }) {
  const door = room.group.getObjectByName('mirror');
  const plane = new THREE.Plane();
  const normal = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const local = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const held = (side) => game.controls?.holding(side);
  const free = (i) => !game.slots.guest(`${idOf(i)}.photo`);

  /** Where the ray meets the glass above the trunk, in the frame of the mirror, or null. */
  function meet(ray) {
    normal.set(0, 0, 1).transformDirection(door.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(normal, middle.setFromMatrixPosition(door.matrixWorld));
    if (ray.direction.dot(normal) >= 0 || !ray.intersectPlane(plane, at)) return null;
    door.worldToLocal(at);
    return at.y > 0 && Math.abs(at.x) < MIRROR.width / 2 + 1 ? at : null;
  }
  const away = ([x, y], p) => Math.hypot(p.x - x, p.y - y);

  return PLACES.map((place, i) => {
    const [x, y, tilt] = place;
    return {
      id: idOf(i),
      kind: 'fixture',
      nameKey: 'object.photo',
      object3D: door,
      pickRadius: REACH,
      pickCenter: (target) => door.localToWorld(target.set(x, y, OUT)),
      /** Only with a photo in the hand, and only the nearest of those that are free. */
      meets(ray) {
        if (!isPhoto(held('left')) && !isPhoto(held('right'))) return false;
        const p = free(i) && meet(ray);
        return !!p && away(place, p) < REACH && PLACES.every((other, k) => k === i || away(other, p) >= away(place, p) || !free(k));
      },
      surfacePoint(ray, target) {
        const p = meet(ray);
        return p ? door.localToWorld(target.copy(p)) : null;
      },
      grab: null,
      touch: { poke: false, stroke: false, press: false },
      slots: { photo: {} },
      seat: (_, target) => target.copy(door.matrixWorld).multiply(local.makeRotationZ(tilt * D2R).setPosition(x, y, OUT)),
    };
  });
}
