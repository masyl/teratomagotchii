import * as THREE from 'three';
import { CASTS, SEEN } from './shadows.js';

/**
 * What a place builds itself with (docs/REALROOM.md part 3). A place's `build(kit)` is a generator: it yields after every piece of work of a few ms, and a frame is
 * drawn between two of them.
 */
export function createKit({ root, materials, tiles, level, state }) {
  const things = new Map();
  const updates = [];
  const flags = { still: false, casts: true, seen: true };
  const kit = {
    THREE, root, tiles, level, state, things, make: materials.make,
    /**
     * A shape in a material, in `parent` (the place itself unless told). at: [x, y, z]; turn: [x, y, z] degrees; still: it never moves, and light is thrown back
     * from it: true, or { tint: linear, shape: a simpler geometry, shuts: false }; casts: a shadow; seen: a shadow can lie on it (what is seen through has none).
     */
    put(geometry, material, { at = [0, 0, 0], turn = [0, 0, 0], parent = root, order = 0, name = '', ...own } = {}) {
      const mesh = new THREE.Mesh(geometry, material);
      const { still, casts, seen } = { ...flags, ...own };
      mesh.name = name;
      mesh.position.set(...at);
      mesh.rotation.set(...turn.map((v) => THREE.MathUtils.degToRad(v)), 'YXZ');
      mesh.renderOrder = order;
      if (casts) mesh.layers.enable(CASTS);
      if (seen) mesh.layers.enable(SEEN);
      if (still) mesh.userData.still = { tint: material.userData.tint ?? [0.4, 0.4, 0.4], ...(still === true ? {} : still) };
      parent.add(mesh);
      return mesh;
    },
    group(parent = root, at = [0, 0, 0], yaw = 0) {
      const one = new THREE.Group();
      one.position.set(...at);
      one.rotation.y = THREE.MathUtils.degToRad(yaw);
      parent.add(one);
      return one;
    },
    /**
     * A thing that hands may take one day. `definition`: the 3D's own ({ id, rest, footprint, grab … } of src/objects/): never a second table. object: a Group whose
     * origin is that of the 3D's thing. show(own, state): what is to be seen of its flags { wet, full, used, on … }; state: the whole of stage.js `set`.
     */
    thing(definition, { object, show = () => {}, ...more }) {
      const one = { id: definition.id, definition, footprint: definition.footprint, rest: definition.rest ?? 0, object, show, at: null, yaw: 0, ...more };
      object.name ||= one.id;
      if (!object.parent) root.add(object);
      things.set(one.id, one);
      return one;
    },
    /** Called before every frame: update(seconds, state). */
    every: (update) => updates.push(update),
    update: (seconds, now) => updates.forEach((one) => one(seconds, now)),
  };
  return kit;
}

/** Frees shapes and materials under a node. Tiles stay: they are the world's. give: what becomes of a material (house.js). */
export function clear(node, give = (material) => material.dispose()) {
  node.traverse((one) => {
    one.geometry?.dispose();
    one.dispose?.(); // what many of one shape have for themselves
    for (const material of [one.material].flat()) if (material?.dispose) give(material);
  });
  node.removeFromParent();
}
