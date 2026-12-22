import * as THREE from 'three';
import { applyShape, fitShape, graspOf, graspShape } from '../control/fingerModel.js';
import { anglesToQuaternion, facingToQuaternion, quaternionToAngles } from '../rig/skeleton.js';
import { JOINTS, MARKERS } from '../rig/spec.js';
import { clamp, damp } from '../util/math.js';

/*
 * What a hand's joints and facing are this frame: a blend between pose objects with a spring ease,
 * then the grasp (the fingers closed toward a fist), then a joint overlay. No centring: Hand places
 * the result. Everything is in the right-hand authoring frame.
 */

const ZETA = 0.74;
/** Normalised natural frequency: about 0.7 % of the way is left at the end of the blend. */
const OMEGA = 5 / ZETA;
const OMEGA_D = OMEGA * Math.sqrt(1 - ZETA * ZETA);
const springRaw = (t) => 1 - Math.exp(-ZETA * OMEGA * t) * (Math.cos(OMEGA_D * t) + ((ZETA * OMEGA) / OMEGA_D) * Math.sin(OMEGA_D * t));
const SPRING_END = springRaw(1);

/** Spring step response on t 0..1: starts at rest, about 3 % overshoot, exactly 1 at the end. */
function springEase(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return springRaw(t) + (1 - SPRING_END) * t;
}

/** Slerp along the arc as given (the ends are aligned beforehand); `t` may overshoot 1. */
function slerpPast(out, a, b, t) {
  const theta = Math.acos(clamp(a.dot(b), -1, 1));
  const sin = Math.sin(theta);
  let s = 1 - t;
  let u = t;
  if (sin > 1e-4) {
    s = Math.sin(s * theta) / sin;
    u = Math.sin(u * theta) / sin;
  }
  return out.set(a.x * s + b.x * u, a.y * s + b.y * u, a.z * s + b.z * u, a.w * s + b.w * u).normalize();
}

/** Flip `q` (same rotation) to the side of `ref`, for the shortest arc. */
function alignTo(q, ref) {
  if (q.dot(ref) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
}

/** How fast a grasp and a facing override follow what was asked, 1/s. */
const GRASP_RATE = 18;
const FACING_RATE = 14;
const EPS = 1e-3;

const makeState = () => ({ facing: new THREE.Quaternion(), joints: new Map(JOINTS.map((name) => [name, new THREE.Quaternion()])) });
const _q = new THREE.Quaternion();

export class HandPoser {
  constructor(skeleton) {
    this.skeleton = skeleton;
    this.pose = null;
    /** Facing of this frame. */
    this.facing = new THREE.Quaternion();
    /** Hotspot of this frame: marker name → weight, summing to 1 (two or more only during a blend). */
    this.hotspots = new Map();

    this._from = makeState();
    this._to = makeState();
    this._now = makeState();
    this._hotFrom = new Map();
    this._t = 1;
    this._duration = 0;

    this._grasp = 0;
    this._graspGoal = 0;
    this._overlay = null;
    this._facingGoal = null;
    this._facingNow = new THREE.Quaternion();
    this._facingWeight = 0;
    this._overridden = false;
    this._angles = {};
    this._shaped = {};
  }

  /** Start toward `pose` from what is shown now; the same pose object again changes nothing. */
  setPose(pose, duration) {
    if (pose === this.pose) return;
    if (!MARKERS[pose.hotspot]) throw new Error(`Pose "${pose.id}": unknown hotspot "${pose.hotspot}"`);
    const { _from: from, _to: to, _now: now } = this;
    from.facing.copy(now.facing);
    facingToQuaternion(pose.root, to.facing);
    alignTo(to.facing, from.facing);
    for (const [name, q] of to.joints) {
      from.joints.get(name).copy(now.joints.get(name));
      anglesToQuaternion(pose.joints?.[name], q);
      alignTo(q, from.joints.get(name));
    }
    this._hotFrom = new Map(this.hotspots);
    this._duration = this.pose ? duration : 0;
    this._t = 0;
    this.pose = pose;
  }

  /** [pitch, yaw, roll] instead of the pose's root, or null. */
  setFacing(root) {
    this._facingGoal = root ? facingToQuaternion(root, this._facingGoal ?? new THREE.Quaternion()) : null;
  }

  setGrasp(g) {
    this._graspGoal = clamp(g ?? 0);
  }

  setJoints(partial) {
    for (const name of Object.keys(partial ?? {})) if (!JOINTS.includes(name)) throw new Error(`Unknown joint "${name}"`);
    this._overlay = partial;
  }

  /** Jump to the pose, the grasp and the facing asked for. */
  finish() {
    this._t = 1;
    this._grasp = this._graspGoal;
    this._facingWeight = this._facingGoal ? 1 : 0;
    if (this._facingGoal) {
      this._facingNow.copy(this._facingGoal);
      this._overridden = true;
    }
  }

  /** Advance by dt and write every joint to the skeleton and this.facing / this.hotspots. */
  update(dt) {
    this._t = this._duration > 0 ? Math.min(1, this._t + dt / this._duration) : 1;
    const e = springEase(this._t);
    const { _from: from, _to: to, _now: now } = this;
    slerpPast(now.facing, from.facing, to.facing, e);
    for (const [name, q] of now.joints) slerpPast(q, from.joints.get(name), to.joints.get(name), e);

    const w = clamp(e);
    this.hotspots.clear();
    for (const [name, weight] of this._hotFrom) if (weight * (1 - w) > EPS) this.hotspots.set(name, weight * (1 - w));
    this.hotspots.set(this.pose.hotspot, (this.hotspots.get(this.pose.hotspot) ?? 0) + w);

    this._updateFacing(dt);
    for (const [name, q] of now.joints) this.skeleton.setJointQuaternion(name, q);
    this._applyGrasp(dt);
    for (const [name, angles] of Object.entries(this._overlay ?? {})) this.skeleton.setJointAngles(name, angles);
  }

  _updateFacing(dt) {
    const goal = this._facingGoal;
    this._facingWeight = damp(this._facingWeight, goal ? 1 : 0, FACING_RATE, dt);
    if (goal) {
      if (!this._overridden) {
        this._facingNow.copy(goal);
        alignTo(this._facingNow, this._now.facing);
      }
      this._facingNow.slerp(goal, 1 - Math.exp(-FACING_RATE * dt));
    }
    // The side is picked once, when the override starts: picking the shorter way round each frame
    // would jump when the pose and the override pass 180° apart.
    this._overridden = !!goal || this._facingWeight > EPS;
    if (this._overridden) slerpPast(this.facing, this._now.facing, this._facingNow, this._facingWeight);
    else this.facing.copy(this._now.facing);
  }

  _applyGrasp(dt) {
    this._grasp = damp(this._grasp, this._graspGoal, GRASP_RATE, dt);
    if (this._grasp < EPS) return;
    const { _angles: angles, _shaped: shaped } = this;
    for (const [name, q] of this._now.joints) angles[name] = quaternionToAngles(q, angles[name], this.pose.joints?.[name]);
    const p0 = fitShape(angles);
    const g0 = graspOf(p0);
    applyShape(angles, p0, graspShape(p0, g0 + this._grasp * (1 - g0), g0), shaped);
    for (const [name, a] of Object.entries(shaped)) this.skeleton.setJointQuaternion(name, anglesToQuaternion(a, _q));
  }
}
