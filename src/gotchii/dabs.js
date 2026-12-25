import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { HAIR } from './hairConfig.js';
import { makeAnchor, updateAnchor } from './shape.js';

/** Dabs of a cream on his skin (ARCHITECTURE §9.12), the hair cream or the hair removal cream: each lies there, is rubbed flat or sinks in by itself, and is gone; what comes of it then is in patches.js. */

/** So many at once; one more, and the oldest is in at once. */
const MOST = 5;
/** The last part of its time it goes into the skin. */
const GOES = 0.6;
/** So near it is rubbed. */
const NEAR = HAIR.cream.near * (Math.PI / 180);
const UP = new THREE.Vector3(0, 1, 0);

/** `sunk(dir)`: one is in. */
export function createDabs(shape, sunk, { color = '#fbf7ee', emissive = '#45413a' } = {}) {
  const group = new THREE.Group();
  const cream = worldMaterial({ color, emissive });
  // A blob, and the peak it has from the tube. All are there from the start: the renderers dress what they find.
  const blob = new THREE.IcosahedronGeometry(1.25, 1).scale(1, 0.62, 1);
  const peak = new THREE.ConeGeometry(0.55, 1.3, 6).rotateZ(0.35).translate(0.12, 0.75, 0);
  const pool = Array.from({ length: MOST }, () => {
    const body = new THREE.Group().add(new THREE.Mesh(blob, cream), new THREE.Mesh(peak, cream));
    body.visible = false;
    // (Like his hair: no hand is held back by it.)
    for (const mesh of body.children) mesh.name = 'hair';
    group.add(body);
    return { body, anchor: makeAnchor(UP), at: 0, rubbed: 0, age: 0, isOn: false, order: 0 };
  });
  let order = 0;

  const finish = (dab) => {
    dab.isOn = dab.body.visible = false;
    sunk(dab.anchor.dir.clone());
  };
  return {
    group,
    get count() {
      return pool.filter(({ isOn }) => isOn).length;
    },
    put(dir) {
      const oldest = [...pool].sort((a, b) => a.order - b.order)[0];
      const dab = pool.find(({ isOn }) => !isOn) ?? (finish(oldest), oldest);
      dab.anchor.dir.copy(dir);
      updateAnchor(dab.anchor);
      Object.assign(dab, { at: 0, rubbed: 0, age: 0, isOn: true, order: ++order });
    },
    /** Whether there is cream at `dir`. */
    lies: (dir) => pool.some(({ isOn, anchor }) => isOn && anchor.dir.angleTo(dir) < NEAR),
    /** Something moves `cm` over his skin at `dir`. → whether there was cream */
    rub(dir, cm) {
      let any = false;
      for (const dab of pool) {
        if (!dab.isOn || dab.age < 0.25 || dab.anchor.dir.angleTo(dir) > NEAR) continue;
        any = true;
        dab.rubbed = Math.min(1, dab.rubbed + cm / HAIR.cream.rubs);
      }
      return any;
    },
    /** All of it is in now, or gone. */
    clear() {
      for (const dab of pool) dab.isOn = dab.body.visible = false;
    },
    /** Where they lie, the first one first. */
    list: () => pool.filter(({ isOn }) => isOn).sort((a, b) => a.order - b.order).map(({ anchor }) => anchor.dir),
    update(dt, visible) {
      group.visible = visible;
      for (const dab of pool) {
        if (!dab.isOn) continue;
        dab.age += dt;
        dab.at = Math.min(1, dab.at + dt / HAIR.cream.sinks);
        const in_ = Math.max(dab.at, dab.rubbed);
        if (in_ >= 1) {
          finish(dab);
          continue;
        }
        const { body, anchor } = dab;
        const { position, normal, size } = shape.surface(anchor);
        // It comes out of the tube, is spread by what rubs it, and goes in.
        const comes = clamp(dab.age / 0.18);
        const gone = clamp((in_ - GOES) / (1 - GOES));
        const wide = comes * lerp(1, 1.55, dab.rubbed) * lerp(1, 0.75, gone) * size;
        body.visible = size > 0.05;
        body.scale.set(wide, Math.max(0.02, comes * lerp(1, 0.4, dab.rubbed) * (1 - gone) * size), wide);
        body.position.copy(position).addScaledVector(normal, 0.05);
        body.quaternion.setFromUnitVectors(UP, normal);
      }
    },
  };
}
