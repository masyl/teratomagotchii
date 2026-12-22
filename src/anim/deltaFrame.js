import * as THREE from 'three';
import { JOINTS } from '../rig/spec.js';

/**
 * What a motion layer (emote, ragdoll) adds over the base pose in one frame: an angle delta per
 * joint, a world rotation about the wrist (the rig origin) and a world offset of the wrist.
 */
export class DeltaFrame {
  constructor() {
    /** [Δflex, Δspread, Δtwist] per joint, in JOINTS order (degrees). */
    this.a = new Float64Array(JOINTS.length * 3);
    /** World rotation pre-multiplied onto the base facing (about the wrist). */
    this.q = new THREE.Quaternion();
    /** World offset of the wrist (u). */
    this.p = new THREE.Vector3();
  }

  reset() {
    this.a.fill(0);
    this.q.identity();
    this.p.set(0, 0, 0);
    return this;
  }

  copy(other) {
    this.a.set(other.a);
    this.q.copy(other.q);
    this.p.copy(other.p);
    return this;
  }
}

export const JOINT_INDEX = new Map(JOINTS.map((name, i) => [name, i]));
