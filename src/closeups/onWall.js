import * as THREE from 'three';
import { WORLD_LAYER } from '../render/layers.js';

/** A pointer this far beside it still means it, cm. */
const SLACK = 0.8;

/**
 * Hangs `root` at the wall spot `id` (ARCHITECTURE §10.1) as a fixture of the same name, whose touch opens a close-up. It is flat:
 * a pointer means it only where its ray meets `front`, a panel of `size` cm.
 */
export function hangOnWall({ room, events, interactables, scenes }, { id, root, front, size: [w, h] }) {
  root.traverse((node) => node.layers.set(WORLD_LAYER));
  room.spot(id).group.add(root);
  root.updateWorldMatrix(true, true);

  const plane = new THREE.Plane();
  const normal = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const hit = new THREE.Vector3();
  /** Where the ray meets the plane of its front, when that is on it or just beside it. */
  function meets(ray) {
    front.getWorldDirection(normal);
    if (ray.direction.dot(normal) >= 0) return null; // from behind the wall
    if (!ray.intersectPlane(plane.setFromNormalAndCoplanarPoint(normal, front.getWorldPosition(middle)), hit)) return null;
    const { x, y } = front.worldToLocal(middle.copy(hit));
    return Math.abs(x) <= w / 2 + SLACK && Math.abs(y) <= h / 2 + SLACK ? hit : null;
  }

  const thing = {
    id,
    kind: 'fixture',
    nameKey: `object.${id}`,
    object3D: root,
    pickRadius: Math.hypot(w, h) / 2 + SLACK,
    pickCenter: (target) => root.getWorldPosition(target),
    meets,
    surfacePoint: (ray, target) => (meets(ray) ? target.copy(hit) : null),
    grab: null,
    touch: { poke: true, stroke: false, press: false },
  };
  /** Within reach only from the desk. */
  function reach() {
    interactables.remove(id);
    if (scenes.current.def.part === 'desk') interactables.add(thing);
  }
  events.on('scene', reach);
  reach();
}
