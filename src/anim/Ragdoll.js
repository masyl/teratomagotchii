import * as THREE from 'three';
import { BONE_MAP, DIGITS, JOINTS } from '../rig/spec.js';
import { anglesToQuaternion } from '../rig/skeleton.js';
import { LIMP } from '../emotes/shapes.js';

/*
 * Ragdoll: the hand goes limp and flaps with the mouse. A motion layer (see MotionLayers).
 *
 * Every finger joint (flex and spread) and a virtual wrist are damped springs pulling toward a
 * limp rest — a relaxed curl, the thumb fallen in, the wrist drooping — integrated at a fixed
 * 240 Hz substep, so it behaves the same at any frame rate. The pointer drives it: a "virtual
 * wrist" follows the mouse (in screen space, mapped onto the camera plane) through a critically
 * damped spring, and its acceleration acts on the hand as an inertial force. Each joint feels the
 * torque of that force on the part beyond it (its lever, from the live skeleton), plus the angular
 * acceleration of the joints above it, so the hand swings about the wrist like a pendulum and the
 * fingers lag, whip and overshoot behind it. A still mouse lets it settle; it then sleeps (no
 * frames drawn). Joints are clamped to JOINT_LIMITS and accelerations are bounded, so no mouse
 * speed makes it explode. The hand flaps in place: the layer never moves the wrist.
 *
 * settings.ragdoll turns it on and off with a 0.25 s blend; pose changes meanwhile only change
 * the base it blends back to (and the facing it hangs from). It is the top layer: it blends what
 * the layers under it drew (a fading emote) toward the limp hand, so two shapes never add up.
 */

const STEP = 1 / 240;
const MAX_STEPS = 24;
const BLEND = 0.25;
const R2D = 180 / Math.PI;

/** Wrist rest: drooping toward the palm and leaning toward the pinky, like a limp wrist. */
const WRIST_REST = [28, -10];
/** Kept where the hand still reads from the front: past ~60° of flex it is seen end-on. */
const WRIST_LIMITS = [
  [0, 58],
  [-38, 32],
];
/** The thumb flaps within this much of its rest (degrees): any more and it folds into the palm. */
const THUMB_RANGE = 18;
/** Fingers curl at most this much past their limp rest, and open at most this much (degrees). */
const CURL = [-28, 34];
/** Mouse follower: stiffness (rad/s) and the most it may lag (u), which bounds the acceleration. */
const FOLLOW = 28;
const MAX_LAG = 30;
/** Centre of mass of the hand in the hand frame (palm plus fingers), the wrist's lever. */
const HAND_COM = new THREE.Vector3(-2, 46, -3);

/**
 * Springs: natural frequency (Hz), damping ratio, torque gain for [flex, spread] (flex turns out of
 * the screen plane, so it answers less), and how much the parent's swing drags it.
 */
const TUNING = {
  wrist: { hz: 2.4, zeta: 0.22, gain: [0.9, 1.8], drag: 0 },
  mcp: { hz: 3.4, zeta: 0.17, gain: [1.4, 1.6], drag: 0.85 },
  pip: { hz: 4.2, zeta: 0.19, gain: [1.1, 1.1], drag: 0.8 },
  dip: { hz: 5, zeta: 0.21, gain: [0.9, 0.9], drag: 0.75 },
  thumb: { hz: 3.6, zeta: 0.24, gain: [0.8, 0.8], drag: 0.45 },
};

const smoothstep = (u) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * (3 - 2 * v);
};

const _x = new THREE.Vector3();
const _z = new THREE.Vector3();
const _r = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qw = new THREE.Quaternion();
const _qi = new THREE.Quaternion();
const _qf = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const IDENTITY = new THREE.Matrix4();
const _f = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _angles = [0, 0, 0];

/** One simulated degree of freedom: a joint's flex (0) or spread (1), or the wrist's. */
function dof(joint, axis, rest, limits, tune, parent) {
  const w = 2 * Math.PI * tune.hz;
  return {
    joint,
    axis,
    rest,
    lo: Math.min(limits[0], rest),
    hi: Math.max(limits[1], rest),
    k: w * w,
    c: 2 * tune.zeta * w,
    gain: tune.gain[axis],
    drag: tune.drag,
    parent,
    /** α = K · f (rad/s² per u/s² of inertial force), from the lever, refreshed every frame. */
    K: new THREE.Vector3(),
    x: rest,
    v: 0,
    acc: 0,
    /** Angular acceleration of this joint and everything above it (deg/s²), for the children's drag. */
    chain: 0,
  };
}

export class Ragdoll {
  /**
   * @param layers   the MotionLayers this draws in
   * @param settings shared settings (ragdoll, animate)
   * @param camera   the stage camera: pointer motion is mapped onto its plane
   * @param element  the stage (its height in px sets the world units per pixel)
   */
  constructor(layers, { settings = {}, camera = null, element = null } = {}) {
    this.layers = layers;
    this.rig = layers.rig;
    this.settings = settings;
    this.camera = camera;
    this.element = element;
    /** 0 → 1: how much of the ragdoll shows (blends on and off). */
    this.weight = 0;
    this.asleep = true;
    this._acc = 0;
    this._on = false;

    // Degrees of freedom, parents first: the wrist, then each digit's chain.
    this.wrist = [
      dof('wrist', 0, WRIST_REST[0], WRIST_LIMITS[0], TUNING.wrist, null),
      dof('wrist', 1, WRIST_REST[1], WRIST_LIMITS[1], TUNING.wrist, null),
    ];
    this.dofs = [...this.wrist];
    /** Joint name → its [flex, spread] DOFs. */
    this.byJoint = new Map();
    this.chains = [];
    for (const digit of DIGITS) {
      const names = digit === 'thumb' ? ['thumb_cmc', 'thumb_mcp', 'thumb_ip'] : [`${digit}_mcp`, `${digit}_pip`, `${digit}_dip`];
      const parents = [...this.wrist];
      for (const name of names) {
        const kind = digit === 'thumb' ? 'thumb' : name.split('_')[1];
        const rest = LIMP[name] ?? [0, 0, 0];
        const joint = BONE_MAP.get(name).limits;
        // Limp, not clenched: the thumb stays near its rest, the fingers' curl in a band around it.
        const limits =
          digit === 'thumb'
            ? rest.map((r) => [r - THUMB_RANGE, r + THUMB_RANGE])
            : [[Math.max(joint[0][0], rest[0] + CURL[0]), Math.min(joint[0][1], rest[0] + CURL[1])], joint[1]];
        const pair = [0, 1].map((axis) => dof(name, axis, rest[axis], limits[axis], TUNING[kind], parents[axis]));
        this.dofs.push(...pair);
        this.byJoint.set(name, pair);
        parents.splice(0, 2, ...pair);
      }
      this.chains.push({ digit, names });
    }

    /**
     * Pointer and the virtual wrist that follows it, in CSS px (x right, y up): converted to u on
     * the camera plane with the framing of each frame, so a zoom, resize or view change under a
     * still pointer moves nothing.
     */
    this._mouse = new THREE.Vector2();
    this._pos = new THREE.Vector2();
    this._vel = new THREE.Vector2();
    /** World units per CSS px on the camera plane this frame. */
    this._upp = 0.2;
    this._hasMouse = false;
    this._moved = false;
    this._onMove = (event) => this._pointer(event);
    window.addEventListener('pointermove', this._onMove, { passive: true });
  }

  get on() {
    return !!this.settings.ragdoll;
  }

  /** MotionLayers hook: blend, simulate, and add the limp hand into `frame`. */
  update(dt, base, frame) {
    const on = this.on;
    if (on && !this._on && this.weight <= 0) this._start();
    this._on = on;
    const instant = this.settings.animate === false;
    const before = this.weight;
    const target = on ? 1 : 0;
    if (instant) this.weight = target;
    else if (this.weight !== target) this.weight = Math.min(1, Math.max(0, this.weight + (on ? dt : -dt) / BLEND));
    if (this.weight <= 0) {
      this.asleep = true;
      return { active: false, moving: before > 0 };
    }

    this._upp = this._unitsPerPixel();
    if (!this.asleep || this._moved) this._levers();
    const moving = this._simulate(dt) || this.weight !== before;
    this._write(base, frame, smoothstep(this.weight));
    return { active: true, moving };
  }

  /**
   * Off at once, without blending out (a hand cursor taking over a drawn state, where the limp hand
   * already is): the next turn-on starts fresh, from the rest and the wrist's flop.
   */
  reset() {
    this.weight = 0;
    this._on = false;
    this.asleep = true;
  }

  dispose() {
    window.removeEventListener('pointermove', this._onMove);
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  /**
   * Turning on: the fingers relax into the limp shape through the blend, while the wrist starts
   * straight and flops into its droop, swinging the fingers with it. Reduced motion: no flop, the
   * hand is simply limp (the pointer still moves it: the user asked for that).
   */
  _start() {
    const reduced = this.settings.animate === false;
    for (const d of this.dofs) {
      d.x = d.joint === 'wrist' && !reduced ? 0 : d.rest;
      d.v = 0;
    }
    this._hasMouse = false;
    this._vel.set(0, 0);
    this.asleep = false;
  }

  _pointer(event) {
    if (!this.on && this.weight <= 0) return;
    // A finger scrolling the panel is not the hand's mouse: touches count only on the stage.
    if (event.pointerType === 'touch' && this.element && !this.element.contains(event.target)) return;
    this._mouse.set(event.clientX, -event.clientY);
    if (!this._hasMouse) {
      this._pos.copy(this._mouse);
      this._vel.set(0, 0);
      this._hasMouse = true;
    }
    this._moved = true;
  }

  /** World units per CSS pixel on the camera plane (orthographic), as the stage is framed now. */
  _unitsPerPixel() {
    const camera = this.camera;
    const height = this.element?.clientHeight || window.innerHeight;
    const upp = camera ? (camera.top - camera.bottom) / camera.zoom / height : 0.2;
    return Number.isFinite(upp) && upp > 0 ? upp : 0.2;
  }

  /**
   * Levers, once per frame from the skeleton as drawn: for each DOF the vector K with
   * α = K · f, the angular acceleration a force f (per unit mass) on the part beyond it gives.
   */
  _levers() {
    const rig = this.rig;
    const skeleton = rig.skeleton;
    const facing = rig.object.quaternion;
    // Wrist: lever to the hand's centre of mass, axes of the hand frame.
    _r.copy(HAND_COM).applyQuaternion(facing);
    _x.set(1, 0, 0).applyQuaternion(facing);
    _z.set(0, 0, 1).applyQuaternion(facing);
    setK(this.wrist[0], this.wrist[1], _r, _x, _z);
    for (const { digit, names } of this.chains) {
      const tip = skeleton.getMarker(`${digit}_tip`, _b);
      names.forEach((name, i) => {
        const m = skeleton.matrices.get(name).elements;
        const head = _a.set(m[12], m[13], m[14]);
        // Centre of mass of the part beyond the joint: the mean of its segment midpoints.
        _r.set(0, 0, 0);
        let count = 0;
        for (let j = i; j < names.length; j++) {
          const p = skeleton.matrices.get(names[j]).elements;
          const end = j + 1 < names.length ? skeleton.matrices.get(names[j + 1]).elements : null;
          const ex = end ? end[12] : tip.x;
          const ey = end ? end[13] : tip.y;
          const ez = end ? end[14] : tip.z;
          _r.x += (p[12] + ex) / 2;
          _r.y += (p[13] + ey) / 2;
          _r.z += (p[14] + ez) / 2;
          count++;
        }
        _r.divideScalar(count).sub(head).applyQuaternion(facing);
        _x.set(m[0], m[1], m[2]).applyQuaternion(facing);
        _z.set(m[8], m[9], m[10]).applyQuaternion(facing);
        const [flex, spread] = this.byJoint.get(name);
        setK(flex, spread, _r, _x, _z);
      });
    }
    // The camera plane, for the pointer's force.
    if (this.camera) {
      _m.extractRotation(this.camera.matrixWorld);
      _right.setFromMatrixColumn(_m, 0);
      _up.setFromMatrixColumn(_m, 1);
    } else {
      _right.set(1, 0, 0);
      _up.set(0, 1, 0);
    }
    // …in the space of the rig's parent, where the levers are (a left hand sprite's mirror).
    const parent = rig.object.parent;
    if (parent && !parent.matrixWorld.equals(IDENTITY)) {
      _m.copy(parent.matrixWorld).invert();
      _right.transformDirection(_m);
      _up.transformDirection(_m);
    }
  }

  /** Fixed substeps. Returns true while anything moves (the frame must be drawn). */
  _simulate(dt) {
    this._acc = Math.min(this._acc + dt, MAX_STEPS * STEP);
    let steps = 0;
    while (this._acc >= STEP) {
      this._acc -= STEP;
      this._step(STEP);
      steps++;
    }
    if (!steps && !this._moved) return !this.asleep;
    this._moved = false;
    // Asleep when every spring is at rest and the follower has caught the mouse (in u).
    const upp = this._upp;
    let energy = this._vel.lengthSq() * upp * upp * 1e-4;
    for (const d of this.dofs) energy = Math.max(energy, Math.abs(d.v), Math.abs(d.x - d.rest) * 10);
    const lag = this._hasMouse ? this._pos.distanceTo(this._mouse) * upp : 0;
    const wasAsleep = this.asleep;
    this.asleep = energy < 1 && lag < 0.05;
    if (this.asleep) {
      for (const d of this.dofs) {
        d.x = d.rest;
        d.v = 0;
      }
      if (this._hasMouse) this._pos.copy(this._mouse);
      this._vel.set(0, 0);
    }
    return !wasAsleep || !this.asleep;
  }

  _step(h) {
    // The virtual wrist chases the mouse (critically damped); its acceleration (u/s²) is the drive.
    let ax = 0;
    let ay = 0;
    if (this._hasMouse) {
      const upp = this._upp;
      const dx = Math.max(-MAX_LAG, Math.min(MAX_LAG, (this._mouse.x - this._pos.x) * upp));
      const dy = Math.max(-MAX_LAG, Math.min(MAX_LAG, (this._mouse.y - this._pos.y) * upp));
      ax = FOLLOW * FOLLOW * dx - 2 * FOLLOW * this._vel.x * upp;
      ay = FOLLOW * FOLLOW * dy - 2 * FOLLOW * this._vel.y * upp;
      this._vel.x += (ax / upp) * h;
      this._vel.y += (ay / upp) * h;
      this._pos.x += this._vel.x * h;
      this._pos.y += this._vel.y * h;
      // A pointer that jumps far (leaving and re-entering, a teleport) drags the follower along
      // instead of being chased for seconds: the hand reacts to the jump once and settles.
      const lag = this._pos.distanceTo(this._mouse) * upp;
      if (lag > 2 * MAX_LAG) this._pos.sub(this._mouse).multiplyScalar((2 * MAX_LAG) / lag).add(this._mouse);
    }
    // Inertial force on the hand: opposite to the wrist's acceleration (world, on the camera plane).
    _f.copy(_right).multiplyScalar(-ax).addScaledVector(_up, -ay);
    for (const d of this.dofs) {
      const drive = d.gain * d.K.dot(_f) * R2D;
      const parent = d.parent ? d.parent.chain : 0;
      d.acc = drive - d.k * (d.x - d.rest) - d.c * d.v - d.drag * parent;
      d.chain = d.acc + parent;
    }
    for (const d of this.dofs) {
      d.v += d.acc * h;
      d.x += d.v * h;
      if (d.x < d.lo) {
        d.x = d.lo;
        if (d.v < 0) d.v *= -0.2;
      } else if (d.x > d.hi) {
        d.x = d.hi;
        if (d.v > 0) d.v *= -0.2;
      }
    }
  }

  /**
   * Blend what is drawn so far (base ⊕ the layers under this one) toward the limp hand by `weight`:
   * each joint's angles move weight × (limp − current), and the wrist turns in the hand's current
   * frame. Measured from the base alone, an emote's shape and the limp shape would add up and bend
   * a curled pose backwards.
   */
  _write(base, frame, weight) {
    for (let i = 0; i < JOINTS.length; i++) {
      const name = JOINTS[i];
      const rest = LIMP[name] ?? [0, 0, 0];
      for (let k = 0; k < 3; k++) _angles[k] = rest[k];
      const pair = this.byJoint.get(name);
      if (pair) {
        _angles[0] = pair[0].x;
        _angles[1] = pair[1].x;
      }
      const o = i * 3;
      for (let k = 0; k < 3; k++) frame.a[o + k] += weight * (_angles[k] - (base.angles[o + k] + frame.a[o + k]));
    }
    // Wrist: a hand-frame rotation on the facing drawn so far, as a world rotation about the wrist.
    _angles[0] = this.wrist[0].x;
    _angles[1] = this.wrist[1].x;
    _angles[2] = 0;
    anglesToQuaternion(_angles, _qw);
    const facing = _qf.multiplyQuaternions(frame.q, base.facing);
    _q.copy(facing).multiply(_qw).multiply(_qi.copy(facing).invert());
    if (weight < 1) _q.copy(_qi.identity().slerp(_q, weight)); // not slerpQuaternions(I, _q): it aliases
    frame.q.premultiply(_q);
  }
}

/** K for a joint's flex and spread: α_flex = −((X × r) · f) / |r|², α_spread = ((Z × r) · f) / |r|². */
function setK(flex, spread, r, x, z) {
  const len2 = Math.max(25, r.lengthSq());
  flex.K.crossVectors(x, r).multiplyScalar(-1 / len2);
  spread.K.crossVectors(z, r).multiplyScalar(1 / len2);
}

