import * as THREE from 'three';

/** The things a hand can touch or take (the Interactable shape: ARCHITECTURE §8). */
export function createInteractables() {
  const things = new Map();
  const sphere = new THREE.Sphere();
  const hit = new THREE.Vector3();
  return {
    add(it) {
      if (things.has(it.id)) throw new Error(`Interactable "${it.id}" already exists`);
      it.heldBy ??= [];
      it.pickCenter ??= (target) => it.object3D.getWorldPosition(target);
      things.set(it.id, it);
      return it;
    },
    remove: (id) => things.delete(id),
    get: (id) => things.get(id),
    list: () => [...things.values()],
    /** The nearest pick sphere the ray hits → { it, point, distance } or null. `filter(it)` false skips one. */
    pick(ray, filter = null) {
      let best = null;
      for (const it of things.values()) {
        if (filter && !filter(it)) continue;
        it.pickCenter(sphere.center);
        sphere.radius = it.pickRadius;
        if (!ray.intersectSphere(sphere, hit)) continue;
        const distance = hit.distanceTo(ray.origin);
        if (!best || distance < best.distance) best = { it, point: hit.clone(), distance };
      }
      return best;
    },
  };
}
