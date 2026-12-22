import * as THREE from 'three';
import { BONE_MAP, JOINTS } from '../rig/spec.js';
import { anglesToQuaternion, quaternionToAngles } from '../rig/skeleton.js';
import { DeltaFrame } from './deltaFrame.js';
import { EmoteController } from './EmoteController.js';
import { Ragdoll } from './Ragdoll.js';

/*
 * Motion layers drawn over the base pose (what the PoseController shows): emotes and the ragdoll.
 * Every layer adds a DeltaFrame — joint angle deltas, a world rotation about the wrist and a
 * world offset — and the sum is written to the rig once per frame, after poseController.update().
 * Layers run in order and see what the ones before drew (frame): the ragdoll, last, blends that
 * toward its limp shape. The two do not play together: the ragdoll turning on blends a playing
 * emote out, and app.playEmote turns the ragdoll off.
 *
 * Deltas are added to the base's ANGLE TRIPLES, decoded nearest to the pose's authored angles (so a
 * fist's 100° PIP does not fold back), then soft-clamped to JOINT_LIMITS. When no layer is active
 * the base is written back exactly (poseController.restoreBase()), so every layer returns to the
 * pose bit for bit.
 */

const N = JOINTS.length;
const ZERO = [0, 0, 0];
/** Joint angles may pass a limit by up to this much (degrees), compressed: a cartoon overshoot. */
const SOFT = 10;

/** a past [lo, hi] compressed to at most SOFT beyond it (identity inside). */
function softClamp(a, lo, hi) {
  if (a > hi) return hi + SOFT * Math.tanh((a - hi) / SOFT);
  if (a < lo) return lo - SOFT * Math.tanh((lo - a) / SOFT);
  return a;
}

const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _inverse = new THREE.Matrix4();
const _angles = [0, 0, 0];

export class MotionLayers {
  /**
   * @param rig            HandRig or CapsuleRig
   * @param poseController the base: it must expose baseState, restoreBase(), overlaid, hotspotOverride
   * @param options        { settings, camera, getPose (pose id → pose, for an emote's set: { pose }),
   *                        element (the stage: pointer pixels → u for the ragdoll) }
   */
  constructor(rig, poseController, { settings = {}, camera = null, getPose = null, element = null } = {}) {
    this.rig = rig;
    this.poseController = poseController;
    this.settings = settings;
    this.camera = camera;
    /** The base this frame: facing, wrist position, joint quaternions and decoded angles. */
    this.base = {
      facing: new THREE.Quaternion(),
      position: new THREE.Vector3(),
      quats: JOINTS.map(() => new THREE.Quaternion()),
      angles: new Float64Array(N * 3),
    };
    this.frame = new DeltaFrame();
    /** The rigid part of what was last written over the base, for the float hotspot. */
    this._applied = { q: new THREE.Quaternion(), p: new THREE.Vector3() };
    /** The base wrist position, as poseController.update() last placed it. */
    this._basePosition = new THREE.Vector3();
    this._hasBasePosition = false;
    this._inHotspot = false;
    this._ragdollOn = false;

    this.emotes = new EmoteController(this, { settings, getPose });
    this.ragdoll = new Ragdoll(this, { settings, camera, element });
    /** Layers in drawing order; each has update(dt, base, frame) → { active, moving }. */
    this.layers = [this.emotes, this.ragdoll];

    poseController.hotspotOverride = (target) => this._hotspot(target);
  }

  /** A layer started on the pose shown now: a pose change before this frame must not stop it. */
  notePose() {
    this._pose = this.poseController.pose;
  }

  /** True while a layer draws over the base. */
  get active() {
    return this.poseController.overlaid;
  }

  /**
   * After poseController.update(dt): advance every layer and write base ⊕ deltas to the rig.
   * Returns true when the picture changed.
   */
  update(dt) {
    // poseController.update() has just re-placed the wrist at the base layout.
    this._basePosition.copy(this.rig.object.position);
    this._hasBasePosition = true;
    this.sampleBase();
    const pose = this.poseController.pose;
    if (pose !== this._pose) {
      // A new base pose: layers that only make sense on the old one blend out (the emote).
      if (this._pose) for (const layer of this.layers) layer.onPoseChange?.();
      this._pose = pose;
    }
    // Going limp ends a firm-handed emote (it fades out while the ragdoll fades in).
    const ragdollOn = this.ragdoll.on;
    if (ragdollOn && !this._ragdollOn) this.emotes.interrupt();
    this._ragdollOn = ragdollOn;
    const frame = this.frame.reset();
    let active = false;
    let moving = false;
    for (const layer of this.layers) {
      const state = layer.update(dt, this.base, frame);
      active ||= state.active;
      moving ||= state.moving;
    }
    if (!active) {
      // Every layer is done: put the exact base back (once).
      if (!this.poseController.overlaid) return false;
      this.poseController.restoreBase();
      for (const layer of this.layers) layer.afterCompose?.(this.base, false);
      return true;
    }
    this.compose(frame);
    for (const layer of this.layers) layer.afterCompose?.(this.base, true);
    return moving;
  }

  /** Read the base (the pose or transition frame the PoseController shows) into this.base. */
  sampleBase() {
    const pc = this.poseController;
    const state = pc.baseState;
    const base = this.base;
    base.facing.copy(state.facing);
    // While a layer is drawn the rig's position is the composite; use the last base layout.
    if (!pc.overlaid || !this._hasBasePosition) base.position.copy(this.rig.object.position);
    else base.position.copy(this._basePosition);
    const authored = pc.pose?.joints ?? {};
    for (let i = 0; i < N; i++) {
      const name = JOINTS[i];
      const q = state.joints.get(name);
      base.quats[i].copy(q);
      quaternionToAngles(q, _angles, authored[name] ?? ZERO);
      base.angles[i * 3] = _angles[0];
      base.angles[i * 3 + 1] = _angles[1];
      base.angles[i * 3 + 2] = _angles[2];
    }
    return base;
  }

  /** Write base ⊕ frame to the rig (one rig.update()). */
  compose(frame, { update = true } = {}) {
    const { rig, base } = this;
    const skeleton = rig.skeleton;
    for (let i = 0; i < N; i++) {
      const o = i * 3;
      const da = frame.a[o];
      const ds = frame.a[o + 1];
      const dt = frame.a[o + 2];
      const name = JOINTS[i];
      if (Math.abs(da) < 1e-7 && Math.abs(ds) < 1e-7 && Math.abs(dt) < 1e-7) {
        skeleton.setJointQuaternion(name, base.quats[i]);
        continue;
      }
      const limits = BONE_MAP.get(name).limits;
      for (let k = 0; k < 3; k++) {
        const b = base.angles[o + k];
        const lo = Math.min(limits[k][0], b);
        const hi = Math.max(limits[k][1], b);
        _angles[k] = softClamp(b + frame.a[o + k], lo, hi);
      }
      skeleton.setJointQuaternion(name, anglesToQuaternion(_angles, _q));
    }
    rig.setFacing(_q.multiplyQuaternions(frame.q, base.facing));
    rig.object.position.copy(base.position).add(frame.p);
    this._applied.q.copy(frame.q);
    this._applied.p.copy(frame.p);
    this.poseController.overlaid = true;
    if (update) rig.update();
  }

  /**
   * Rigid probe: put base ⊕ frame on the skeleton only (no skinning) and call fn(probe), where
   * probe.marker(name, target) and probe.points(target[]) give world positions under that frame.
   * The skeleton is put back afterwards. Cheap enough to sample a clip at a dozen times.
   */
  probe(frame, fn) {
    const { rig, base } = this;
    const skeleton = rig.skeleton;
    const saved = JOINTS.map((name) => skeleton.offsets.get(name).clone());
    for (let i = 0; i < N; i++) {
      const o = i * 3;
      const name = JOINTS[i];
      const limits = BONE_MAP.get(name).limits;
      for (let k = 0; k < 3; k++) {
        const b = base.angles[o + k];
        _angles[k] = softClamp(b + frame.a[o + k], Math.min(limits[k][0], b), Math.max(limits[k][1], b));
      }
      skeleton.setJointQuaternion(name, anglesToQuaternion(_angles, _q));
    }
    skeleton.update();
    const world = new THREE.Matrix4().compose(
      _v.copy(base.position).add(frame.p),
      new THREE.Quaternion().multiplyQuaternions(frame.q, base.facing),
      new THREE.Vector3(1, 1, 1),
    );
    const probe = {
      matrix: world,
      marker: (name, target = new THREE.Vector3()) => skeleton.getMarker(name, target).applyMatrix4(world),
      /** Hand-frame point → world. */
      point: (x, y, z, target = new THREE.Vector3()) => target.set(x, y, z).applyMatrix4(world),
    };
    let result;
    try {
      result = fn(probe);
    } finally {
      saved.forEach((q, i) => skeleton.setJointQuaternion(JOINTS[i], q));
      skeleton.update();
    }
    return result;
  }

  /**
   * The hotspot the hand cursor pins while a layer is drawn: by default the base hotspot ("float":
   * the hand moves around the click point), or a layer's target (an emote pointing at its ✕).
   * Computed from the live marker with the layer's rigid motion taken back out, so it stays right
   * if the rig is displaced after the frame was composed.
   */
  _hotspot(target) {
    if (!this.poseController.overlaid || this._inHotspot) return false;
    this._inHotspot = true;
    try {
      this.poseController.getHotspotWorld(target);
    } finally {
      this._inHotspot = false;
    }
    const object = this.rig.object;
    // In the space of the rig's parent, where the layers move it (a left hand sprite's mirror).
    const parent = object.parent;
    if (parent) target.applyMatrix4(_inverse.copy(parent.matrixWorld).invert());
    // float = (P_c − Δp) + R⁻¹ (live − P_c)
    _q.copy(this._applied.q).invert();
    target.sub(object.position).applyQuaternion(_q).add(object.position).sub(this._applied.p);
    for (const layer of this.layers) layer.adjustHotspot?.(target, _v.copy(object.position).sub(this._applied.p));
    if (parent) target.applyMatrix4(parent.matrixWorld);
    return true;
  }

  dispose() {
    this.poseController.hotspotOverride = null;
    for (const layer of this.layers) layer.dispose?.();
  }
}

