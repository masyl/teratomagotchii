import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { clamp } from '../util/math.js';
import { worldMaterial } from '../util/pixelTexture.js';

/**
 * Stub objects: three boxes, one per grab type, that fall to the table. No tool does anything.
 * `calls[id]` (also on the interactable as `.calls`) counts each callback. Origin: the box's centre.
 */

const DEFS = [
  { id: 'sponge', size: [7, 4, 5], color: PALETTE.sponge, hands: 'one', pose: { one: 'grip' } },
  { id: 'basin', size: [15, 6, 11], color: PALETTE.enamel, hands: 'two', pose: { two: 'cup' } },
  { id: 'towel', size: [10, 3, 7], color: PALETTE.cloth, hands: 'either', pose: { one: 'grip', two: 'cup' } },
];
const CALLBACKS = ['onHover', 'onGrab', 'onRelease', 'onHeld', 'onAction'];
const GRAVITY = 400;

export function createObjects(game) {
  const { scenes, interactables, world } = game;
  const calls = {};

  const list = DEFS.map((def) => {
    const [w, h, d] = def.size;
    const object3D = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), worldMaterial({ color: def.color }));
    object3D.name = `stub-${def.id}`;
    world.add(object3D);
    calls[def.id] = Object.fromEntries(CALLBACKS.map((name) => [name, 0]));
    return interactables.add({
      id: def.id,
      kind: 'object',
      nameKey: `object.${def.id}`,
      object3D,
      pickRadius: Math.max(w, d) / 2,
      // Against the palm, sticking out on the thumb side.
      grab: { hands: def.hands, pose: def.pose, hold: { one: { offset: [-3, 3, -h / 2 - 0.5], rotation: [90, 0, 0] } }, width: w, forceMode: null, depthBias: 0 },
      touch: null,
      def,
      flags: {},
      calls: calls[def.id],
      ...Object.fromEntries(CALLBACKS.map((name) => [name, () => void calls[def.id][name]++])),
    });
  });
  const speeds = new Map(list.map((it) => [it, 0]));

  const objects = {
    calls,
    list,
    get: (id) => list.find((it) => it.id === id),
    reset() {
      for (const it of list) {
        if (it.heldBy.length) continue; // the grab system has it
        const [x, y, z] = scenes.current.spawns[it.id];
        it.object3D.position.set(x, y + it.def.size[1] / 2, z);
        it.object3D.quaternion.identity();
        speeds.set(it, 0);
      }
    },
    state: () => list.map((it) => ({ id: it.id, position: it.object3D.position.toArray(), heldBy: [...it.heldBy], flags: { ...it.flags } })),
    update(dt) {
      const { bounds, supportAt } = scenes.current;
      for (const it of list) {
        const { position, quaternion } = it.object3D;
        if (it.heldBy.length) {
          speeds.set(it, 0);
          continue;
        }
        position.x = clamp(position.x, bounds.minX, bounds.maxX);
        position.z = clamp(position.z, bounds.minZ, bounds.maxZ);
        quaternion.identity();
        const floor = (supportAt(position.x, position.z) ?? 0) + it.def.size[1] / 2;
        const speed = position.y > floor ? speeds.get(it) + GRAVITY * dt : 0;
        speeds.set(it, speed);
        position.y = Math.max(floor, position.y - speed * dt);
      }
    },
  };
  objects.reset();
  return objects;
}
