import * as THREE from 'three';
import { clamp, damp } from '../util/math.js';

/**
 * Things in hands: who holds what, where it sits in the grip and how far the fingers close on it
 * (ARCHITECTURE §7.4, held transform). No decision is taken here.
 */

const D2R = Math.PI / 180;
/** How fast a taken thing slides into the hand, 1/s. */
const SETTLE = 20;
const SQUEEZE_RATE = 14;
/** Hard things keep the palms on their sides whatever the squeeze. */
const HARD = [0.94, 1];
/** Where the closing fingers cross, in the grip frame (x, y), cm. */
const FINGER_SPOTS = [[-3, 3], [0, 3], [3, 3], [-3, 5.5], [0, 5.5], [3, 5.5]];
const REACH = 30;
/** A thing this thick (cm) leaves the grip pose as it is; one this thin closes it to THIN_GRASP. */
const THICK = 6;
const THIN = 1;
const THIN_GRASP = 0.72;
const ONE = new THREE.Vector3(1, 1, 1);
const MIRROR_X = new THREE.Matrix4().makeScale(-1, 1, 1);
const MIRROR_Z = new THREE.Matrix4().makeScale(1, 1, -1);

export function createHolds(game) {
  const { hands } = game;
  const held = { left: null, right: null };
  const grip = new THREE.Matrix4();
  const matrix = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  /**
   * The thing in the grip frame of `side`. Holds are authored for the right hand; the left one gets the
   * mirror image. A mirrored thing is the thing itself seen across its own plane z = 0 (every tool is
   * symmetric there), so its working end stays the working end.
   */
  function holdMatrix(it, side, target) {
    const { offset = [0, 0, 0], rotation = [0, 0, 0] } = it.grab.hold?.one ?? {};
    const euler = new THREE.Euler(rotation[0] * D2R, rotation[1] * D2R, rotation[2] * D2R);
    target.compose(a.fromArray(offset), new THREE.Quaternion().setFromEuler(euler), ONE);
    return side === 'left' ? target.premultiply(MIRROR_X).multiply(MIRROR_Z) : target;
  }

  /** Where the thing belongs now → position, quaternion. */
  function place(hold) {
    if (hold.sides.length === 1) {
      const [side] = hold.sides;
      hands[side].gripMatrix(matrix).multiply(holdMatrix(hold.it, side, local));
    } else {
      hands.left.markerWorld('palm_center', a);
      hands.right.markerWorld('palm_center', b);
      position.addVectors(a, b).multiplyScalar(0.5);
      const x = b.sub(a).normalize();
      const z = a.crossVectors(x, c.set(0, 1, 0)).normalize();
      const y = c.crossVectors(z, x);
      matrix.makeBasis(x, y, z).setPosition(position);
    }
    matrix.decompose(position, quaternion, scale);
  }

  /** How far the fingers close: from the thing's far side, felt with rays where they cross. */
  function graspFor(it, side) {
    if (it.grab.pose?.one === 'pinch') return 0;
    const meshes = [];
    it.object3D.updateWorldMatrix(true, true);
    it.object3D.traverseVisible((o) => o.isMesh && meshes.push(o));
    // Grip frame → the thing's frame → the world, wherever the thing is now.
    holdMatrix(it, side, local).invert().premultiply(it.object3D.matrixWorld);
    const caster = new THREE.Raycaster();
    caster.far = REACH;
    b.set(0, 0, 1).transformDirection(local);
    let depth = 0;
    for (const [x, y] of FINGER_SPOTS) {
      caster.set(a.set(x, y, -REACH).applyMatrix4(local), b);
      const hit = caster.intersectObjects(meshes, false)[0];
      if (hit) depth = Math.max(depth, REACH - hit.distance);
    }
    return THIN_GRASP * (1 - clamp((depth - THIN) / (THICK - THIN)));
  }

  const setHands = (hold, it, bias) => {
    for (const side of hold.sides) {
      held[side] = it && hold;
      hands[side].holding = it?.id ?? null;
      hands[side].material.uniforms.uDepthBias.value = bias;
    }
  };

  /** Ease from where the thing is now to where it belongs. */
  function settleFrom(hold) {
    place(hold);
    const { object3D } = hold.it;
    hold.offset.subVectors(object3D.position, position);
    hold.turn.copy(quaternion).invert().premultiply(object3D.quaternion);
    hold.settled = 0;
  }

  return {
    of: (side) => held[side],
    all: () => [...new Set([held.left, held.right])].filter(Boolean),
    pair: () => held.left !== null && held.left === held.right,

    take(it, sides) {
      const hold = { it, sides, spread: 1, goal: 1, grasp: sides.length === 1 ? graspFor(it, sides[0]) : 0, offset: new THREE.Vector3(), turn: new THREE.Quaternion(), settled: 0 };
      it.heldBy.length = 0;
      it.heldBy.push(...sides);
      setHands(hold, it, it.grab.depthBias ?? 0);
      settleFrom(hold);
      return hold;
    },

    /** Two hands → one: the thing stays with `side`. */
    narrow(hold, side) {
      setHands(hold, null, 0);
      hold.sides = [side];
      hold.it.heldBy.splice(0, 2, side);
      hold.grasp = graspFor(hold.it, side);
      hold.spread = hold.goal = 1;
      setHands(hold, hold.it, hold.it.grab.depthBias ?? 0);
      settleFrom(hold);
    },

    letGo(hold) {
      setHands(hold, null, 0);
      hold.it.heldBy.length = 0;
    },

    /** Between the palms now, cm. */
    width: (hold) => (hold.it.grab.width ?? hold.it.pickRadius * 2) * (hold.it.kind === 'object' ? clamp(hold.spread, ...HARD) : hold.spread),

    /** From the palm to the thing's working point (its tip, else its origin), world. */
    reach(hold, useTip, target) {
      const { it } = hold;
      target.set(0, 0, 0);
      // In the thing's own frame, which does not depend on where it has settled so far.
      if (useTip && it.tipWorld) it.object3D.worldToLocal(it.tipWorld(target));
      else if (useTip && it.def?.tip) target.fromArray(it.def.tip);
      const hand = hands[hold.sides[0]];
      // As the hand is aimed, before it was turned out of the way (separation.js).
      hand.gripMatrix(grip).premultiply(matrix.makeRotationFromQuaternion(quaternion.copy(hand.tilted).invert())).setPosition(0, 0, 0);
      holdMatrix(it, hold.sides[0], local);
      return target.applyMatrix4(local).applyMatrix4(grip);
    },

    /** Where the hands put the thing now, on its way into the grip included; world. */
    matrix(hold, target) {
      place(hold);
      position.addScaledVector(hold.offset, 1 - hold.settled);
      return target.compose(position, hold.turn.clone().slerp(new THREE.Quaternion(), hold.settled).multiply(quaternion), ONE);
    },

    /** Step 3 of the frame: write the transforms, then tell the things. */
    update(dt) {
      for (const hold of this.all()) {
        const { it, sides } = hold;
        hold.spread = damp(hold.spread, hold.goal, SQUEEZE_RATE, dt);
        hold.settled = damp(hold.settled, 1, SETTLE, dt);
        place(hold);
        it.object3D.position.copy(position).addScaledVector(hold.offset, 1 - hold.settled);
        it.object3D.quaternion.copy(hold.turn).slerp(new THREE.Quaternion(), hold.settled).multiply(quaternion);
        it.object3D.updateMatrixWorld(true);
        it.onHeld?.({ dt, sides: [...sides], squeeze: sides.length === 2 ? clamp(1 - hold.spread) * 2 : 0, spread: hold.spread });
      }
    },
  };
}
