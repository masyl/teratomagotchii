import * as THREE from 'three';
import { MARKERS } from '../rig/spec.js';

/*
 * Pose transitions, centring and the hotspot.
 *
 * A pose "state" is the facing quaternion (rig.object.quaternion) and every joint offset quaternion;
 * a target state also records its centring offset (rig.object.position: minus the centre of its
 * world box). A transition blends from a SOURCE to the target with one eased parameter.
 *
 * The source is itself a transition whose start is frozen: at rest it is just the current state;
 * when a transition is interrupted, the interrupted transition keeps running as the source while
 * the new blend fades in from it. Position AND velocity stay continuous, so a quick 1-2-3 on the
 * keyboard flows instead of stuttering. Layout (centring) only writes object.position;
 * holdLayout() pauses it while a joint is turned under the pointer, then glides back.
 *
 * Mid-transition the centring offset is measured from the blended pose's own world box every
 * frame. Lerping the two end offsets instead would not follow the facing, which turns about the
 * wrist, and the hand would swing up to ~35 u off-centre and back.
 */

const ZETA = 0.74;
/** Normalised natural frequency: the envelope e^(−ζΩτ) is ~0.7 % at τ = 1. */
const OMEGA = 5 / ZETA;
const OMEGA_D = OMEGA * Math.sqrt(1 - ZETA * ZETA);

function springRaw(t) {
  const decay = Math.exp(-ZETA * OMEGA * t);
  return 1 - decay * (Math.cos(OMEGA_D * t) + ((ZETA * OMEGA) / OMEGA_D) * Math.sin(OMEGA_D * t));
}
const SPRING_END = springRaw(1);

/**
 * Under-damped spring step response on t ∈ [0, 1]: starts at rest, ~3 % overshoot near t ≈ 0.6,
 * exactly 1 at t = 1. Lively without wobble.
 */
export function springEase(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return springRaw(t) + (1 - SPRING_END) * t;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * An interrupted transition keeps its momentum but brakes: its clock runs at e^(−elapsed/CARRY), so
 * it drifts on for roughly CARRY seconds' worth of motion before the new pose takes over.
 */
const CARRY = 0.05;

/** After a layout hold, the hand glides back to centred over this many seconds (smoothstep). */
const GLIDE = 0.3;

const FALLBACK_HOTSPOT = 'index_tip';
const EPS = 1e-6;

/** Two rotations closer than ~0.02° count as the same (1 − |q·r| below this). */
const SAME_ROTATION = 1e-8;

const _v = new THREE.Vector3();
const _box = new THREE.Box3();
const _inverse = new THREE.Matrix4();

function copyState(dst, src) {
  dst.facing.copy(src.facing);
  for (const [name, q] of dst.joints) q.copy(src.joints.get(name));
  dst.centre.copy(src.centre);
  return dst;
}

/** Same facing and joint rotations (either hemisphere). */
function sameState(a, b) {
  const same = (q, r) => 1 - Math.abs(q.dot(r)) < SAME_ROTATION;
  if (!same(a.facing, b.facing)) return false;
  for (const [name, q] of a.joints) if (!same(q, b.joints.get(name))) return false;
  return true;
}

/**
 * Slerp that keeps the hemisphere of `b` as given (no shortest-arc flip), so blending from a moving
 * source never jumps when the source crosses 180° from the target. Extrapolates for t > 1.
 */
function slerpKeep(out, a, b, t) {
  const dot = Math.min(1, Math.max(-1, a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w));
  let s = 1 - t;
  let u = t;
  const theta = Math.acos(dot);
  const sin = Math.sin(theta);
  if (sin > 1e-4) {
    s = Math.sin(s * theta) / sin;
    u = Math.sin(u * theta) / sin;
  }
  out.set(a.x * s + b.x * u, a.y * s + b.y * u, a.z * s + b.z * u, a.w * s + b.w * u);
  return out.normalize();
}

/** Flip `q` into the hemisphere of `ref` (same rotation, shortest arc from ref). */
function alignTo(q, ref) {
  if (q.dot(ref) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  return q;
}

/**
 * dst = blend(a, b, e): slerp facing and joints. `e` may overshoot 1. dst ≠ b. The centre is not
 * blended: update() measures it from the blended pose.
 */
function blendState(dst, a, b, e) {
  slerpKeep(dst.facing, a.facing, b.facing, e);
  for (const [name, q] of dst.joints) slerpKeep(q, a.joints.get(name), b.joints.get(name), e);
  return dst;
}

/** Weighted markers: `from` scaled by (1 − w) plus `to` at w, merged and normalised. */
function mixWeights(from, to, w) {
  const mix = new Map();
  for (const { name, weight } of from) mix.set(name, (mix.get(name) ?? 0) + weight * (1 - w));
  if (to) mix.set(to, (mix.get(to) ?? 0) + (from.length ? w : 1));
  const entries = [...mix].filter(([, weight]) => weight > 1e-4);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0) || 1;
  return entries.map(([name, weight]) => ({ name, weight: weight / total }));
}

export class PoseController {
  /**
   * @param rig        HandRig or CapsuleRig
   * @param settings   shared app settings (read live: animate, transition)
   */
  constructor(rig, { settings = {} } = {}) {
    this.rig = rig;
    this.settings = settings;
    this.pose = null;
    /** Marker name of the active pose. */
    this.hotspot = null;

    const joints = rig.skeleton.joints;
    this._state = () => ({
      facing: new THREE.Quaternion(),
      joints: new Map(joints.map((name) => [name, new THREE.Quaternion()])),
      centre: new THREE.Vector3(),
    });

    /** Blend source: a braking transition with a frozen start (t = 1: at rest on `to`). */
    this._src = { from: this._state(), to: this._state(), t: 1, duration: 1, elapsed: 0, hotFrom: [], hotTo: null };
    this._srcNow = this._state();
    this._now = this._state();
    this._saved = this._state();
    this._probe = this._state();
    this._to = this._state();
    this._t = 1;
    this._duration = 0.5;
    this._active = false;
    /** Centring offset of the state shown (where the hand belongs). */
    this._centre = new THREE.Vector3();
    /** Centring offset written to rig.object.position: _centre, unless held or gliding back. */
    this._placed = new THREE.Vector3();
    /** Open holdLayout() calls, and the glide back after the last one: { from, t } or null. */
    this._holds = 0;
    this._glide = null;
    /** The hotspot as weighted markers (a single entry except while gliding). */
    this._hotWeights = [];

    this._dirty = true;
    /** True while a motion layer (emote, ragdoll) has drawn over the base; see restoreBase(). */
    this.overlaid = false;
    /** Set by a motion layer: fn(target) → true when it wrote the hotspot it moved (emotes). */
    this.hotspotOverride = null;
  }

  /** The base state shown now (read-only): { facing, joints: Map(name → offset quaternion) }. */
  get baseState() {
    if (!this._active) return this._to;
    // A transition that has not moved yet still shows its source.
    return this._t > 0 ? this._now : this._evalSource();
  }

  /** Put the base state back on the rig after a motion layer drew over it. */
  restoreBase() {
    if (!this.overlaid) return;
    this.overlaid = false;
    this._applyState(this.baseState);
    this.rig.object.position.copy(this._centre); // exactly: _layout() skips moves below EPS
    this.rig.update();
    this._layout();
  }

  get isSettled() {
    return !this._active && !this._glide; // nor gliding back after holdLayout()
  }

  /** True while a pose transition is running. */
  get isTransitioning() {
    return this._active;
  }

  /**
   * Go to `pose`. Animated unless `animate` is false, settings.animate is false or
   * settings.transition is 0. Starts from the current blended state (and its momentum).
   * Asking again for what is already shown, or already in flight, changes nothing (a re-click,
   * a held key): no restarted transition, and isSettled is not reset.
   */
  setPose(pose, { animate = true } = {}) {
    this.restoreBase(); // measure and blend from the base, never from an emote drawn over it
    const first = this.pose === null;
    const duration = Number(this.settings.transition ?? 0.5);
    const animated = animate && this.settings.animate !== false && duration > 0 && !first;

    const previousHotspot = this.hotspot;
    if (!MARKERS[pose.hotspot]) console.warn(`PoseController: unknown hotspot "${pose.hotspot}", using ${FALLBACK_HOTSPOT}`);
    this.pose = pose;
    this.hotspot = MARKERS[pose.hotspot] ? pose.hotspot : FALLBACK_HOTSPOT;
    this._dirty = true;

    if (!animated) {
      // Measuring leaves the rig in the target pose: just settle there.
      this._measureTarget(pose, this._to, false);
      this._settle();
      return;
    }

    // Measured into a probe: the running transition still needs this._to below.
    this._measureTarget(pose, this._probe, true);
    if (this.hotspot === previousHotspot && sameState(this._probe, this._active ? this._to : this._saved)) return;

    const src = this._src;
    if (this._active && this._t === 0) {
      // Re-targeted before the new blend moved (two calls in one frame): the screen still shows
      // the source, which already carries the momentum and hotspot glide. Keep it as it is.
    } else if (this._active) {
      // The interrupted transition becomes the source, its own start frozen where it is now.
      this._evalSource();
      const hotFrom = this._sourceWeights();
      copyState(src.from, this._srcNow);
      copyState(src.to, this._to);
      src.t = this._t;
      src.duration = this._duration;
      src.elapsed = 0;
      src.hotFrom = hotFrom;
      src.hotTo = previousHotspot;
    } else {
      // At rest: start from the current state.
      this._captureCurrent(src.to);
      copyState(src.from, src.to);
      src.hotFrom = [];
      src.hotTo = previousHotspot;
      src.t = 1;
      src.elapsed = 0;
    }

    copyState(this._to, this._probe);
    // Shortest arc from where the hand is now; slerpKeep then never re-picks it mid-flight.
    alignTo(this._to.facing, this._saved.facing);
    for (const [name, q] of this._to.joints) alignTo(q, this._saved.joints.get(name));
    this._t = 0;
    this._duration = duration;
    this._active = true;
  }

  /** Jump to the end of a running transition. */
  finish() {
    if (!this._active) return;
    this._applyState(this._to);
    this.rig.update();
    this._settle();
  }

  /** Advance by dt seconds. Returns true while anything moved (main re-renders). */
  update(dt = 0) {
    let moved = this._dirty;
    this._dirty = false;

    if (this._active) {
      const src = this._src;
      if (src.t < 1) {
        const run = CARRY * (Math.exp(-src.elapsed / CARRY) - Math.exp(-(src.elapsed + dt) / CARRY));
        src.t = Math.min(1, src.t + run / src.duration);
        src.elapsed += dt;
      }
      this._t = Math.min(1, this._t + dt / this._duration);
      if (this._t >= 1) {
        this._applyState(this._to);
        this.rig.update();
        this._settle();
      } else {
        const e = springEase(this._t);
        blendState(this._now, this._evalSource(), this._to, e);
        this._applyState(this._now);
        this._hotWeights = mixWeights(this._sourceWeights(), this.hotspot, clamp01(e));
        this.rig.update();
        this._measureCentre(this._centre);
      }
      moved = true;
    }

    if (this._glide) {
      this._glide.t = Math.min(1, this._glide.t + dt / GLIDE);
      moved = true;
    }
    if (this._layout()) moved = true;
    return moved;
  }

  /** Re-place the hand now, without advancing time. True if the hand moved. */
  layout() {
    return this._layout();
  }

  /**
   * Hold the hand where it is: until released, poses still apply but do not re-centre it, so a
   * joint turned under the pointer (a bone's rotation ring, an editor slider) stays put. After the
   * last hold is released the hand glides back to centred (snaps with settings.animate off).
   * Returns release(); calling it again does nothing.
   */
  holdLayout() {
    this._glide = null; // a glide stops where it was last placed
    this._holds++;
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      this._holds--;
      if (this._holds > 0) return;
      const away = this._placed.distanceToSquared(this._centre) >= EPS * EPS;
      if (away && this.settings.animate !== false) this._glide = { from: this._placed.clone(), t: 0 };
      this._dirty = true;
    };
  }

  /** True while a holdLayout() is open. */
  get isLayoutHeld() {
    return this._holds > 0;
  }

  /** World position of the hotspot; glides from the old hotspot to the new one during a transition. */
  getHotspotWorld(target = new THREE.Vector3()) {
    if (this.hotspotOverride?.(target)) return target;
    const weights = this._hotWeights;
    // One marker: the one the glide holds (still the old one while the new one weighs < 1e-4).
    const single = weights.length === 1 ? weights[0].name : this.hotspot;
    if (weights.length < 2) return single ? this.rig.getMarkerWorld(single, target) : target.set(0, 0, 0);
    target.set(0, 0, 0);
    for (const { name, weight } of weights) target.addScaledVector(this.rig.getMarkerWorld(name, _v), weight);
    return target;
  }

  /** Centring offset of the current (blended) state. */
  getCentre(target = new THREE.Vector3()) {
    return target.copy(this._centre);
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  /** Rig already shows this._to: stop the transition and place the hand. */
  _settle() {
    this._active = false;
    this._t = 1;
    this._src.t = 1;
    this._hotWeights = [{ name: this.hotspot, weight: 1 }];
    this._centre.copy(this._to.centre);
    this._layout();
    this._dirty = true;
  }

  /** The source state right now, into this._srcNow. */
  _evalSource() {
    const src = this._src;
    if (src.t >= 1) return copyState(this._srcNow, src.to);
    return blendState(this._srcNow, src.from, src.to, springEase(src.t));
  }

  _sourceWeights() {
    const src = this._src;
    if (!src.hotTo) return src.hotFrom;
    if (src.t >= 1 || !src.hotFrom.length) return [{ name: src.hotTo, weight: 1 }];
    return mixWeights(src.hotFrom, src.hotTo, clamp01(springEase(src.t)));
  }

  /**
   * Apply `pose` to the rig and record its facing, joints and centring offset. With `restore`,
   * put the current state back afterwards (it is left in this._saved).
   */
  _measureTarget(pose, out, restore) {
    const rig = this.rig;
    const skeleton = rig.skeleton;
    if (restore) this._captureCurrent(this._saved);

    rig.applyPose(pose);
    out.facing.copy(rig.object.quaternion);
    for (const name of skeleton.joints) out.joints.get(name).copy(skeleton.offsets.get(name));
    this._measureCentre(out.centre);

    if (restore) {
      this._applyState(this._saved);
      rig.update();
    }
  }

  /**
   * Centring offset of the pose the rig shows now (rig.update() done): minus the centre of its
   * world box, taken relative to rig.object.position so layout does not feed back into it. Measured
   * in the space of the rig's parent, where object.position lives (a left hand sprite's mirror).
   */
  _measureCentre(target) {
    this.rig.computeWorldBox(_box);
    if (_box.isEmpty()) return target.set(0, 0, 0);
    _box.getCenter(target);
    const parent = this.rig.object.parent;
    if (parent) target.applyMatrix4(_inverse.copy(parent.matrixWorld).invert());
    return target.sub(this.rig.object.position).negate();
  }

  _captureCurrent(out) {
    out.facing.copy(this.rig.object.quaternion);
    for (const [name, q] of out.joints) q.copy(this.rig.skeleton.offsets.get(name));
    out.centre.copy(this._centre);
    return out;
  }

  _applyState(state) {
    this.rig.setFacing(state.facing);
    for (const [name, q] of state.joints) this.rig.skeleton.setJointQuaternion(name, q);
  }

  /**
   * Write rig.object.position: the centring offset, kept where it was while held, eased back to it
   * after a hold. Returns true if the position changed.
   */
  _layout() {
    if (!this._holds) {
      const glide = this._glide;
      if (glide) {
        const t = glide.t;
        this._placed.lerpVectors(glide.from, this._centre, t * t * (3 - 2 * t));
        if (t >= 1) this._glide = null;
      } else {
        this._placed.copy(this._centre);
      }
    }
    const object = this.rig.object;
    if (this._placed.distanceToSquared(object.position) < EPS * EPS) return false;
    object.position.copy(this._placed);
    object.updateMatrixWorld(true);
    return true;
  }
}
