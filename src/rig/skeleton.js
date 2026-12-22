import * as THREE from 'three';
import { BONES, BONE_MAP, JOINTS, MARKERS } from './spec.js';

const D2R = Math.PI / 180;
const _euler = new THREE.Euler();
const _m = new THREE.Matrix4();
const _one = new THREE.Vector3(1, 1, 1);
const _mid = new THREE.Vector3();

/**
 * [flex, spread, twist] in degrees → joint offset quaternion (relative to the bone's bind frame).
 * Intrinsic Z (spread) → X (flex) → Y (twist): spread swings about the dorsal axis, flex then bends
 * about the swung lateral axis, twist spins the segment about its own length.
 */
export function anglesToQuaternion(angles = [0, 0, 0], target = new THREE.Quaternion()) {
  const [flex = 0, spread = 0, twist = 0] = angles;
  _euler.set(-flex * D2R, twist * D2R, spread * D2R, 'ZXY');
  return target.setFromEuler(_euler);
}

/**
 * Every rotation has two Euler triples (a, b, c) and (a + 180, 180 − b, c + 180) for the middle
 * angle b, and a whole family of them where cos b = 0 (gimbal lock: only a ± c is fixed). The
 * inverses below return the triple nearest to a hint, so values outside ±90 on the middle axis
 * (flex up to 115, yaw 180) come back as they were written.
 */
const BIND_ANGLES = [0, 0, 0];
/** Below this |cos| of the middle angle the outer two are treated as one (gimbal lock). */
const LOCK = 1e-9;
const _cand = [
  [0, 0, 0],
  [0, 0, 0],
];

/** Degrees into (−180, 180]. */
function wrap180(a) {
  return a - 360 * Math.ceil((a - 180) / 360);
}

/** Writes into `target` whichever candidate triple is nearer to `hint`, each angle unwrapped next to it. */
function pickNearest(candidates, count, hint, target) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < count; i++) {
    const c = candidates[i];
    let d = 0;
    for (let k = 0; k < 3; k++) d += wrap180(c[k] - hint[k]) ** 2;
    if (d < bestD - 1e-9) {
      bestD = d;
      best = i;
    }
  }
  for (let k = 0; k < 3; k++) target[k] = hint[k] + wrap180(candidates[best][k] - hint[k]);
  return target;
}

/**
 * Inverse of anglesToQuaternion: [flex, spread, twist] in degrees, the solution nearest to `hint`
 * (default bind, which returns every triple inside JOINT_LIMITS as written; checked by
 * scripts/rig-selftest.mjs). Pass the previous angles as the hint to follow a joint continuously.
 * At exactly flex ±90 (lock) only spread ± twist is defined: it is split as near to the hint as
 * the rotation allows.
 */
export function quaternionToAngles(q, target = [0, 0, 0], hint = BIND_ANGLES) {
  const e = _m.makeRotationFromQuaternion(q).elements;
  // M = Rz(spread) Rx(−flex) Ry(twist); e is column-major (m_rc = e[(c − 1) * 4 + r − 1]).
  const m11 = e[0];
  const m21 = e[1];
  const m31 = e[2];
  const m12 = e[4];
  const m22 = e[5];
  const m32 = e[6];
  const m33 = e[10];
  const cos = Math.hypot(m31, m33);
  if (cos > LOCK) {
    const flex = -Math.atan2(m32, cos) / D2R;
    const spread = Math.atan2(-m12, m22) / D2R;
    const twist = Math.atan2(-m31, m33) / D2R;
    _cand[0][0] = flex;
    _cand[0][1] = spread;
    _cand[0][2] = twist;
    _cand[1][0] = 180 - flex;
    _cand[1][1] = spread + 180;
    _cand[1][2] = twist + 180;
    return pickNearest(_cand, 2, hint ?? BIND_ANGLES, target);
  }
  // Flex ±90: x = −flex = ±90 fixes spread + twist (x = +90) or spread − twist (x = −90).
  const h = hint ?? BIND_ANGLES;
  const s = m32 > 0 ? 1 : -1;
  const fixed = Math.atan2(m21, m11) / D2R;
  const d = wrap180(fixed - (h[1] + s * h[2]));
  _cand[0][0] = -90 * s;
  _cand[0][1] = h[1] + d / 2;
  _cand[0][2] = h[2] + (s * d) / 2;
  return pickNearest(_cand, 1, h, target);
}

/** Pose `root` [pitch, yaw, roll] in degrees → facing quaternion (camera-frame X, then Y, then Z). */
export function facingToQuaternion(root = [0, 0, 0], target = new THREE.Quaternion()) {
  const [pitch = 0, yaw = 0, roll = 0] = root;
  _euler.set(pitch * D2R, yaw * D2R, roll * D2R, 'ZYX');
  return target.setFromEuler(_euler);
}

/**
 * Inverse of facingToQuaternion: [pitch, yaw, roll] in degrees. Without a hint it returns the
 * triple with |pitch| ≤ 90, so every root with |pitch| < 90 comes back as written (yaw 180 = palm
 * to the camera stays yaw 180); with a hint, the triple nearest to it.
 */
export function quaternionToFacing(q, target = [0, 0, 0], hint = null) {
  const e = _m.makeRotationFromQuaternion(q).elements;
  // M = Rz(roll) Ry(yaw) Rx(pitch).
  const m11 = e[0];
  const m21 = e[1];
  const m31 = e[2];
  const m12 = e[4];
  const m22 = e[5];
  const m32 = e[6];
  const m33 = e[10];
  const cos = Math.hypot(m32, m33);
  if (cos > LOCK) {
    const pitch = Math.atan2(m32, m33) / D2R;
    const yaw = Math.atan2(-m31, cos) / D2R;
    const roll = Math.atan2(m21, m11) / D2R;
    _cand[0][0] = pitch;
    _cand[0][1] = yaw;
    _cand[0][2] = roll;
    _cand[1][0] = pitch + 180;
    _cand[1][1] = 180 - yaw;
    _cand[1][2] = roll + 180;
    if (hint) return pickNearest(_cand, 2, hint, target);
    const c = _cand[Math.abs(pitch) <= 90 ? 0 : 1];
    for (let k = 0; k < 3; k++) target[k] = wrap180(c[k]);
    return target;
  }
  // Yaw ±90: pitch − roll (yaw +90) or pitch + roll (yaw −90) is fixed.
  const h = hint ?? BIND_ANGLES;
  const s = m31 < 0 ? 1 : -1;
  const fixed = Math.atan2(s * m12, m22) / D2R;
  const d = wrap180(fixed - (h[0] - s * h[2]));
  _cand[0][0] = h[0] + d / 2;
  _cand[0][1] = 90 * s;
  _cand[0][2] = h[2] - (s * d) / 2;
  return pickNearest(_cand, 1, h, target);
}

function frameQuaternion(dir, target = new THREE.Quaternion()) {
  const y = new THREE.Vector3(...dir).normalize();
  const z = new THREE.Vector3(0, 0, 1);
  z.addScaledVector(y, -z.dot(y)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return target.setFromRotationMatrix(_m.makeBasis(x, y, z));
}

/**
 * The bone hierarchy built from spec.js. Bones are real THREE.Bone objects (so SkeletonHelper and
 * a future THREE.Skeleton/glTF export work), but matrices for skinning and markers are computed
 * here in the hand frame, independent of where the rig sits in the scene.
 */
export class HandSkeleton {
  constructor() {
    this.defs = BONES;
    this.joints = JOINTS;
    /**
     * This skeleton's markers (MARKERS by default). A rig may move a marker's rigid offset onto its
     * own surface; HandRig does, for its fuller glove.
     */
    this.markers = Object.fromEntries(Object.entries(MARKERS).map(([name, m]) => [name, m.between ? { ...m } : { ...m, offset: [...m.offset] }]));
    /** @type {Map<string, THREE.Bone>} */
    this.bones = new Map();
    /** Bind local rotation of each bone (relative to its parent). */
    this.bindLocal = new Map();
    /** Current joint offset (relative to bind) — what poses set. */
    this.offsets = new Map();
    /** Bind matrix of each bone in the hand frame, and its inverse. */
    this.bindMatrices = new Map();
    this.inverseBindMatrices = new Map();
    /** Current matrix of each bone in the hand frame (valid after update()). */
    this.matrices = new Map();

    const frames = new Map();
    for (const def of BONES) {
      const q = frameQuaternion(def.dir);
      const head = new THREE.Vector3(...def.head);
      frames.set(def.name, { q, head });

      const bone = new THREE.Bone();
      bone.name = def.name;
      if (def.parent) {
        const p = frames.get(def.parent);
        const pInv = p.q.clone().invert();
        bone.position.copy(head).sub(p.head).applyQuaternion(pInv);
        bone.quaternion.copy(pInv).multiply(q);
        this.bones.get(def.parent).add(bone);
      } else {
        bone.position.copy(head);
        bone.quaternion.copy(q);
      }
      this.bones.set(def.name, bone);
      this.bindLocal.set(def.name, bone.quaternion.clone());
      this.offsets.set(def.name, new THREE.Quaternion());

      const bind = new THREE.Matrix4().compose(head, q, _one);
      this.bindMatrices.set(def.name, bind);
      this.inverseBindMatrices.set(def.name, bind.clone().invert());
      this.matrices.set(def.name, bind.clone());
    }
    /** Root bone ('hand'); add it under the rig's facing object. */
    this.root = this.bones.get('hand');
  }

  setJointQuaternion(name, q) {
    const bone = this.bones.get(name);
    if (!bone) return;
    this.offsets.get(name).copy(q);
    bone.quaternion.multiplyQuaternions(this.bindLocal.get(name), q);
  }

  setJointAngles(name, angles) {
    this.setJointQuaternion(name, anglesToQuaternion(angles));
  }

  /** Current [flex, spread, twist] of a joint, nearest to `hint` (default bind; see quaternionToAngles). */
  getJointAngles(name, target, hint) {
    return quaternionToAngles(this.offsets.get(name), target, hint);
  }

  /** All joints back to bind. */
  reset() {
    const identity = new THREE.Quaternion();
    for (const name of this.joints) this.setJointQuaternion(name, identity);
  }

  /** Recompute this.matrices (hand frame) from the bones' local transforms. */
  update() {
    for (const def of BONES) {
      const bone = this.bones.get(def.name);
      const target = this.matrices.get(def.name);
      _m.compose(bone.position, bone.quaternion, bone.scale);
      if (def.parent) target.multiplyMatrices(this.matrices.get(def.parent), _m);
      else target.copy(_m);
    }
  }

  /** Skinning matrix (current × inverse bind), hand frame. */
  getSkinMatrix(name, target = new THREE.Matrix4()) {
    return target.multiplyMatrices(this.matrices.get(name), this.inverseBindMatrices.get(name));
  }

  /**
   * Marker position in the hand frame (valid after update()), rigid on the marker's bone. HandRig
   * skins its markers like the surface instead (HandRig.getMarkerWorld); this is the fallback.
   */
  getMarker(name, target = new THREE.Vector3()) {
    const marker = this.markers[name];
    if (!marker) throw new Error(`Unknown marker "${name}"`);
    if (marker.between) {
      // A derived marker: the midpoint of two others.
      this.getMarker(marker.between[0], target);
      return target.add(this.getMarker(marker.between[1], _mid)).multiplyScalar(0.5);
    }
    return target.set(...marker.offset).applyMatrix4(this.matrices.get(marker.bone));
  }

  hasBone(name) {
    return BONE_MAP.has(name);
  }
}
