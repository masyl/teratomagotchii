import * as THREE from 'three';

/** From what an intent points with (a ray or a point) to places in the scene (ARCHITECTURE §7.4). */

/** An explicit point is on a thing when it is this close to its pick sphere, cm. */
const NEAR = 1.5;
/** A press stays on a thing until the ray passes its centre at this many radii. */
const LEAVE = 1.35;
const LONGEST_LIFT = 30;

export function createAim(game) {
  const { interactables, camera, slots } = game;
  const center = new THREE.Vector3();
  const near = new THREE.Vector3();
  const isFree = (it) => it.heldBy.length === 0;

  /** The camera's ray through a world point. */
  const rayTo = (point, ray = new THREE.Ray()) => {
    camera.updateMatrixWorld();
    ray.origin.setFromMatrixPosition(camera.matrixWorld);
    ray.direction.subVectors(point, ray.origin).normalize();
    return ray;
  };

  /** Where a hand lands on `it` along `ray`; null once the ray has clearly left it. */
  function surface(it, ray, target = new THREE.Vector3()) {
    it.pickCenter(center);
    ray.closestPointToPoint(center, near);
    const miss = near.distanceTo(center);
    const reach = it.pickReach ?? it.pickRadius;
    if (miss > reach * LEAVE) return null;
    if (miss < reach || it.pickReach) {
      const own = it.surfacePoint?.(ray, target);
      if (own) return own === target ? target : target.copy(own);
      return ray.intersectSphere(new THREE.Sphere(center, it.pickRadius), target) ?? target.copy(near);
    }
    return target.copy(near).sub(center).setLength(it.pickRadius).add(center);
  }

  return {
    rayTo,
    surface,
    /**
     * What `intent` points at: { it, point, ray, exact }, or null where there is nothing. Held things are
     * looked through, except those `also(it)` names, and so is what sits in a thing that `sides` hold.
     */
    resolve(intent, also = () => false, sides = []) {
      const counts = (it) => (game.near?.reaches(it) ?? true) && (isFree(it) && !slots.hosts(it).some(({ heldBy }) => heldBy.some((side) => sides.includes(side)))) || also(it);
      const near = game.near?.on ? game.near : null; // then only he counts
      if (intent.point) {
        const point = Array.isArray(intent.point) ? new THREE.Vector3(...intent.point) : intent.point.clone();
        let it = null;
        let best = Infinity;
        for (const thing of interactables.list()) {
          const d = thing.pickCenter(center).distanceTo(point) - thing.pickRadius;
          if (counts(thing) && d < NEAR && d < best) [it, best] = [thing, d];
        }
        return { it, point, ray: rayTo(point), exact: true };
      }
      if (!intent.ray) return null;
      const hit = interactables.pick(intent.ray, counts) ?? (near?.meets?.(intent.ray) ? { it: interactables.get('gotchii') } : null);
      const point = hit ? surface(hit.it, intent.ray) : (near ?? game.scenes.current)[near ? 'beside' : 'raycastSupport'](intent.ray, new THREE.Vector3());
      return point && { it: hit?.it ?? null, point, ray: intent.ray, exact: false, beside: !!near && !hit };
    },
    /** `point`, or the thing in front of it as the player sees it: hands go around, not through. */
    unblocked(point) {
      const ray = rayTo(point);
      const hit = interactables.pick(ray, isFree);
      return hit && hit.distance < ray.origin.distanceTo(point) ? hit.point : point;
    },
    /** Back along the ray from `point` until `height` above it: still under the pointer. */
    lifted(point, ray, height, target = new THREE.Vector3()) {
      const back = Math.min(LONGEST_LIFT, height / Math.max(0.3, -ray.direction.y));
      return target.copy(point).addScaledVector(ray.direction, -back);
    },
  };
}
