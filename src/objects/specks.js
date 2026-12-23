import * as THREE from 'three';
import { worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';
import { MOTION } from './defs.js';

/**
 * Small cubes in the air: a fine spray, a wisp of smoke (cosmetic). They are part of the room, not of the thing they come from. They
 * slow down in the air, go where a wind takes them, and shrink to nothing.
 */
export function createSpecks(game, { name, count, size, color, emissive }) {
  const geometry = new THREE.BoxGeometry(size, size, size);
  const material = worldMaterial({ color, emissive });
  const all = Array.from({ length: count }, () => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.visible = false;
    game.world.add(mesh);
    return { mesh, velocity: new THREE.Vector3(), age: 0, life: 1, drag: 0, falls: 0 };
  });
  const air = new THREE.Vector3();
  let next = 0;

  return {
    /** One, at `point` with `velocity` (cm/s). life: s; drag: how fast the air stops it, 1/s; falls: the part of gravity that it feels (below 0 it rises). */
    emit(point, velocity, { life = 0.5, drag = 4, falls = 0.1 } = {}) {
      const one = all[next++ % count];
      one.mesh.visible = true;
      one.mesh.position.copy(point);
      one.mesh.scale.setScalar(1);
      one.velocity.copy(velocity);
      Object.assign(one, { age: 0, life, drag, falls });
    },
    /** `wind(point, target)` → the speed of the air there, cm/s; none: it stands still. */
    update(dt, wind = null) {
      for (const one of all) {
        const { mesh, velocity } = one;
        if (!mesh.visible) continue;
        one.age += dt;
        velocity.lerp(wind ? wind(mesh.position, air) : air.set(0, 0, 0), 1 - Math.exp(-one.drag * dt));
        velocity.y -= MOTION.gravity * one.falls * dt;
        mesh.position.addScaledVector(velocity, dt);
        const left = 1 - one.age / one.life;
        mesh.scale.setScalar(Math.max(0.35, Math.min(1, left * 2)));
        if (left <= 0 || mesh.position.y < (game.scenes.current.supportAt(mesh.position.x, mesh.position.z) ?? 0)) mesh.visible = false;
      }
    },
    clear() {
      for (const { mesh } of all) mesh.visible = false;
    },
    /** How many are in the air. */
    get count() {
      return all.filter(({ mesh }) => mesh.visible).length;
    },
  };
}

/** Drops that a spray leaves on things and on the table: they stay on the thing where it goes, get smaller and are gone. */
export function createBeads(game, { name, count, size, color, emissive, lasts }) {
  const rng = mulberry32(31);
  const geometry = new THREE.BoxGeometry(size, size, size);
  const material = worldMaterial({ color, emissive });
  const all = Array.from({ length: count }, () => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.visible = false;
    game.world.add(mesh);
    return { mesh, on: null, at: new THREE.Vector3(), left: 0, big: 1 };
  });
  const air = new THREE.Vector3();
  let next = 0;
  return {
    /** At `point` (world), on the thing `on`, or on the table: null. */
    put(point, on) {
      const one = all[next++ % count];
      Object.assign(one, { on, left: 1, big: 0.65 + 0.7 * rng() });
      one.mesh.visible = true;
      if (on) on.body.updateWorldMatrix(true, false);
      one.at.copy(point);
      if (on) on.body.worldToLocal(one.at);
    },
    update(dt, wind = null) {
      for (const one of all) {
        const { mesh, on, at } = one;
        if (!mesh.visible) continue;
        mesh.position.copy(at);
        if (on) {
          if (on.kind !== 'fixture' && !game.objects.list.includes(on)) one.left = 0;
          on.body.localToWorld(mesh.position);
        }
        // A wind dries them.
        const blown = wind ? wind(mesh.position, air).length() / 60 : 0;
        one.left -= (dt / lasts) * (1 + 5 * blown);
        mesh.scale.setScalar(one.big * Math.min(1, Math.max(0, one.left) * 1.6 + 0.3));
        if (one.left <= 0) mesh.visible = false;
      }
    },
    clear() {
      for (const { mesh } of all) mesh.visible = false;
    },
    get count() {
      return all.filter(({ mesh }) => mesh.visible).length;
    },
  };
}
