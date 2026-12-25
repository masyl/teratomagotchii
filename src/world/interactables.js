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
    /**
     * The nearest pick sphere the ray hits → { it, point, distance } or null. `filter(it)` false skips one. What sits in a
     * slot of another thing (ARCHITECTURE §8.2) counts before that thing, whose sphere may be around it. A flat thing says with `meets(ray)` whether the ray
     * meets it at all, and one that is `behind` everything counts last.
     * One that is not round has a wider sphere to pick it by, `pickReach`, and says the rest with `meets`.
     */
    pick(ray, filter = null) {
      const hits = [];
      for (const it of things.values()) {
        if (filter && !filter(it)) continue;
        it.pickCenter(sphere.center);
        sphere.radius = it.pickReach ?? it.pickRadius;
        if (!ray.intersectSphere(sphere, hit) || (it.meets && !it.meets(ray))) continue;
        hits.push({ it, point: hit.clone(), distance: hit.distanceTo(ray.origin) });
      }
      const hosts = new Set(hits.map(({ it }) => it.slot?.split('.')[0]));
      return hits.filter(({ it }) => !hosts.has(it.id)).sort((a, b) => !!a.it.behind - !!b.it.behind || a.distance - b.distance)[0] ?? null;
    },
  };
}
