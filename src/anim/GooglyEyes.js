import * as THREE from 'three';
import { DEFAULT_SETTINGS, INK_LAYER, OUTLINE_LAYER, PALETTE } from '../config.js';
import { TALK_TIMING } from './Talk.js';

/*
 * Googly eyes on the talking helping hand (settings.googlyEyes): two white discs stuck on the duck's
 * head — on the knuckles by default, where a sock puppet's eyes go — each with a black pupil that
 * swings and rolls inside it (or holds still, or looks at the cursor: settings.googlyPupils).
 *
 * Drawn with the hand, as part of the sprite's own scene: each eye white is a short disc (a
 * cylinder) on OUTLINE_LAYER with a `partId` of its own (6 and 7, after the hand's 0–5), so the
 * outline pass draws it into the same G-buffer as the glove and the one ink line of uniform width
 * goes round it like round any other part: its silhouette, where it stands off the hand (a depth
 * break), and between the two eyes where one overlaps the other (two different parts). The pupils
 * are flat ink discs on INK_LAYER (the colour pass, never outlined: ink on ink), lying just over
 * the white's face, so the hand still hides them where it passes in front.
 *
 * Where they sit (settings.googlyPlace, EYE_PLACES, fine-tuned by googlyAlong, googlyAcross,
 * googlySpacing and googlySize) is a point of the glove's surface at rest, skinned like the surface
 * there (the knuckles bend with the fingers, the bill lifts with the jaw). The eyes are in the
 * scene's world, placed every frame from the rig as drawn (through the holder that mirrors a left
 * hand), so they follow a left or a right hand, a swap of hands' turn and mirror, the lean, the
 * aim and the jaw; the sprite fits its canvas around them (`userData.bounds`). Each disc faces
 * partly toward the viewer (the place's `face`), so it reads as a round eye rather than a sliver.
 *
 * The pupils (settings.googlyPupils): 'wobbly', a ball in the disc's plane with gravity (screen
 * down) and the eye's own motion on screen (the follow, the lean, the aim, the jaw: its
 * acceleration, as an inertial force), light damping and a soft bounce off the rim, settling at the
 * bottom and jiggling up at each word (jiggle()); 'fixed', still, looking out at you; 'follow',
 * looking toward the cursor, eased. Reduced motion: still in every mode (at the bottom, or looking
 * at you). With the talk's clock frozen (tests) they are where they would come to rest. The eyes
 * pop in with the beak in the talk's enter phase and go in its exit phase.
 */

/** localStorage key of the googly eyes switch as a viewer left it ('1' | '0'; a per-viewer convenience). */
export const GOOGLY_STORAGE_KEY = 'bb-hands:googly-eyes';

/** The googly eyes switch as this viewer left it, or null (never chosen, or storage unavailable). */
export function storedGooglyEyes() {
  try {
    const value = window.localStorage.getItem(GOOGLY_STORAGE_KEY);
    return value === '1' ? true : value === '0' ? false : null;
  } catch {
    return null;
  }
}

/** Remember the googly eyes switch for this viewer; silently not where storage is unavailable. */
export function storeGooglyEyes(on) {
  try {
    window.localStorage.setItem(GOOGLY_STORAGE_KEY, on ? '1' : '0');
  } catch {
    // Not remembered: the URL (eyes=) or the default decides next time.
  }
}

/**
 * Where the eyes go (settings.googlyPlace): the point between them on the glove at rest, in the
 * hand frame (u; +Y to the fingertips, +X to the pinky; on the back of the hand, +Z), how far each
 * disc turns from the surface toward the viewer (`face`, 0: flat on it, 1: facing you) and how far
 * it stands off it (`lift`, u). The eyes sit `googlySpacing` apart across the hand (x), the first
 * one on the index side.
 */
export const EYE_PLACES = {
  /** On the knuckles: the top of the duck's head, where a sock puppet's eyes go. */
  knuckles: { label: 'Knuckles', x: -11, y: 60, face: 0.75, lift: 1.5 },
  /** Perched on the knuckles, standing up to face you (a frog's or a Muppet's eyes). */
  perched: { label: 'Perched', x: -11, y: 59, face: 0.95, lift: 5 },
  /** Forward on the bill: on the fingers, past the knuckles (they lift with the jaw). */
  bill: { label: 'On the bill', x: -12, y: 70, face: 0.6, lift: 0 },
  /** The back of the hand under the knuckles: the back of the duck's head (the bill toward you), so they peek over it from behind. */
  back: { label: 'Back of the hand', x: -9, y: 52, face: 0.9, lift: 4 },
};
/** The fine-tuning settings' ranges (and the panel's): along and across the hand (u), size (×), spacing (u). */
export const EYE_TUNING = {
  googlyAlong: { min: -16, max: 16, step: 1 },
  googlyAcross: { min: -16, max: 16, step: 1 },
  googlySize: { min: 0.6, max: 1.6, step: 0.05 },
  googlySpacing: { min: 12, max: 36, step: 1 },
};
/** The pupils (settings.googlyPupils). */
export const PUPIL_MODES = { wobbly: 'Wobbly', fixed: 'Still', follow: 'Follow' };

/**
 * The eyes' options from the settings, each validated (a stale or unknown stored or URL value falls
 * back to its default) and clamped to EYE_TUNING.
 */
export function eyeOptions(settings) {
  const pick = (key, table) => (Object.hasOwn(table, settings[key]) ? settings[key] : DEFAULT_SETTINGS[key]);
  const num = (key) => {
    const v = Number(settings[key]);
    const { min, max } = EYE_TUNING[key];
    return Math.min(max, Math.max(min, Number.isFinite(v) ? v : DEFAULT_SETTINGS[key]));
  };
  return {
    place: pick('googlyPlace', EYE_PLACES),
    along: num('googlyAlong'),
    across: num('googlyAcross'),
    size: num('googlySize'),
    spacing: num('googlySpacing'),
    pupils: pick('googlyPupils', PUPIL_MODES),
  };
}

/** The two eyes' outline part ids (after the hand's 0–5), the first one on the index side. */
const PARTS = [6, 7];
/** Eye white: radius and thickness (u); pupil radius (u); all at googlySize 1. */
export const EYE = { radius: 10, thickness: 2.4, pupil: 4.6 };
/**
 * Pupil physics (u, s): gravity, the share of the eye's own acceleration it feels, damping (1/s),
 * the rim's bounce (restitution) and its grip on the way round (tangential damping per bounce), the
 * kick up at each word (u/s), the largest acceleration taken from the motion, and the rest test.
 */
const PUPIL = { gravity: 1300, inertia: 1, damping: 2.6, bounce: 0.42, grip: 0.12, kick: 70, maxAccel: 14000, sleep: 0.4, step: 1 / 240 };
/**
 * Looking ('fixed' and 'follow'): the pupil goes where a gaze from the eye toward the point looked
 * at crosses the disc, that point `depth` u in front of the screen (so a pointer right over the eye
 * draws the pupil to the middle, one further off to the rim); 'follow' eases there at `rate` (1/s).
 */
const GAZE = { depth: 36, rate: 9 };
/** Pop: over the enter phase (from `delay` s), an overshoot; out over this share of the exit. */
const POP = { delay: 0.06, out: 0.8, toggle: 0.18 };
/** Below this change (u) of a pupil or scale, a frame is not redrawn. */
const EPS = 0.01;

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _s = new THREE.Vector3();
const _g = new THREE.Vector3();
const _a = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _rp = new THREE.Vector3();
const _tip = new THREE.Vector3();
const _pos = [0, 0, 0];

const smoothstep = (u) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * (3 - 2 * v);
};
/** Ease out with an overshoot (a pop). */
const backOut = (u) => {
  const v = Math.min(1, Math.max(0, u)) - 1;
  const c = 1.9;
  return 1 + (c + 1) * v * v * v + c * v * v;
};

export class GooglyEyes {
  /**
   * @param {import('../render/HandSprite.js').HandSprite} sprite  the helping hand (its rig, scene, talk)
   * @param {import('./Talk.js').Talk} talk
   * @param {object} [options]
   * @param {() => ({ x: number, y: number } | null)} [options.lookAt]  client px the pupils follow ('follow')
   */
  constructor(sprite, talk, { lookAt = null } = {}) {
    this.sprite = sprite;
    this.talk = talk;
    this.lookAt = lookAt;
    this.root = new THREE.Group();
    this.root.name = 'googlyEyes';
    this.root.visible = false;
    sprite.scene.add(this.root);
    this.white = new THREE.MeshBasicMaterial({ color: PALETTE.glove });
    this.ink = new THREE.MeshBasicMaterial({ color: PALETTE.ink });
    const disc = new THREE.CylinderGeometry(EYE.radius, EYE.radius, EYE.thickness, 48, 1).rotateX(Math.PI / 2);
    const pupil = new THREE.CircleGeometry(EYE.pupil, 32);
    this._geometries = [pupil];
    this.eyes = PARTS.map((part, i) => {
      const geometry = disc.clone();
      geometry.setAttribute('partId', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(part), 1));
      this._geometries.push(geometry);
      const group = new THREE.Group();
      group.name = `eye${i}`;
      const whiteMesh = new THREE.Mesh(geometry, this.white);
      whiteMesh.name = 'eyeWhite';
      whiteMesh.userData.outline = true;
      whiteMesh.userData.bounds = true; // the sprite fits its canvas around it (not a rig mesh)
      whiteMesh.layers.set(OUTLINE_LAYER);
      const pupilMesh = new THREE.Mesh(pupil, this.ink);
      pupilMesh.name = 'eyePupil';
      pupilMesh.layers.set(INK_LAYER);
      pupilMesh.position.z = EYE.thickness / 2 + 0.15;
      group.add(whiteMesh, pupilMesh);
      this.root.add(group);
      return {
        group,
        pupil: pupilMesh,
        /** Where it sits on the glove (see anchorOn). */
        anchor: null,
        /** Pupil offset from the eye's centre and its velocity (world u at full size, in the disc's plane). */
        p: new THREE.Vector3(),
        v: new THREE.Vector3(),
        /** The eye's centre on screen (client px) the last two frames, and its velocity (px/s). */
        last: null,
        vel: null,
        drawn: new THREE.Vector2(NaN, NaN),
        awake: true,
      };
    });
    disc.dispose();
    /** The options in use (eyeOptions) and their layout's signature (re-anchored when it changes). */
    this.options = eyeOptions(sprite.settings);
    this._layout = '';
    this._anchor();
    /** The switch's eased presence (0–1) and the pop's scale drawn last. */
    this._on = sprite.settings.googlyEyes === false ? 0 : 1;
    this._scale = 0;
    this._word = 0;
  }

  /** Shown at all now: the switch, and a scale above nothing. */
  get visible() {
    return this.root.visible;
  }

  /** The pupils hop up (a word is read; wobbly pupils only): `index` picks the hop's lean, so a reading is repeatable. */
  jiggle(index) {
    if (index < 0 || this.sprite.settings.animate === false || this.options.pupils !== 'wobbly') return;
    this._word = index;
    for (const [i, eye] of this.eyes.entries()) {
      const lean = 0.45 * Math.sin(index * 2.4 + i * 1.3);
      eye.v.x += lean * PUPIL.kick;
      eye.v.y += PUPIL.kick * (0.8 + 0.2 * Math.cos(index * 1.7));
      eye.awake = true;
    }
  }

  /**
   * One frame, after the rig was written (pose and layers): the options, the pop from the talk's
   * clock, the eyes placed on the hand as drawn, the pupils. True when something drawn changed.
   */
  update(dt) {
    const sprite = this.sprite;
    const settings = sprite.settings;
    const still = settings.animate === false;
    let changed = this._anchor();
    const goal = settings.googlyEyes === false || sprite.role !== 'ai' ? 0 : 1;
    if (this._on !== goal) this._on = still || dt <= 0 ? goal : goal > this._on ? Math.min(goal, this._on + dt / POP.toggle) : Math.max(goal, this._on - dt / POP.toggle);
    let scale = this._popScale() * smoothstep(this._on);
    // Gone at once (a talk cut short: two-handed mode, a duet): they still pop out, if quickly.
    if (!still && scale < this._scale) scale = Math.max(scale, this._scale - dt / POP.toggle);
    if (Math.abs(scale - this._scale) > 1e-3) changed = true;
    this._scale = scale;
    if (scale <= 1e-3) {
      const was = this.root.visible;
      this.root.visible = false;
      for (const eye of this.eyes) this._rest(eye, null);
      return was;
    }
    this.root.visible = true;
    const moved = this._place(scale);
    let pupils = false;
    for (const eye of this.eyes) if (this._stepPupil(eye, dt, still, this.talk.timeScale === 0)) pupils = true;
    return changed || moved || pupils;
  }

  /** Gone now, no pop (the rig is lent to a duet: they would pop out on whatever comes back). */
  hide() {
    this._scale = 0;
    this.root.visible = false;
    for (const eye of this.eyes) this._rest(eye, null);
  }

  /** World points around the eyes as drawn (their tops and bottoms): the bubble keeps over them. */
  extremes(fn) {
    if (!this.root.visible) return;
    for (const eye of this.eyes) {
      const r = EYE.radius * this.options.size * this._scale + EYE.thickness;
      fn(_v.copy(eye.group.position).addScaledVector(UP, r));
      fn(_v.copy(eye.group.position).addScaledVector(UP, -r));
    }
  }

  dispose() {
    this.root.removeFromParent();
    for (const g of this._geometries) g.dispose();
    this.white.dispose();
    this.ink.dispose();
  }

  // ── internals ───────────────────────────────────────────────────────────────────────────────

  /** The options from the settings; the eyes re-anchored if where they sit changed. True if anything did. */
  _anchor() {
    const o = eyeOptions(this.sprite.settings);
    const before = this.options;
    this.options = o;
    const layout = `${o.place}|${o.along}|${o.across}|${o.spacing}`;
    if (layout !== this._layout) {
      this._layout = layout;
      const place = EYE_PLACES[o.place];
      const x = place.x + o.across;
      const y = place.y + o.along;
      this.eyes.forEach((eye, i) => {
        eye.anchor = anchorOn(this.sprite.rig, x + (i === 0 ? -1 : 1) * (o.spacing / 2), y);
      });
      return true;
    }
    return o.size !== before.size || o.pupils !== before.pupils;
  }

  /** The pop's scale from the talk's clock: in over the enter phase (overshooting), out in the exit. */
  _popScale() {
    const talk = this.talk;
    if (!talk.active) return 0;
    const { enter, exit } = TALK_TIMING;
    if (this.sprite.settings.animate === false) return talk.phase === 'exit' ? 0 : 1;
    const t = talk.t;
    if (t < enter) return Math.max(0, backOut((t - POP.delay) / (enter - POP.delay)));
    const out = talk.holdEnd;
    return t < out ? 1 : 1 - smoothstep((t - out) / (exit * POP.out));
  }

  /** Each eye on the hand as drawn now, facing partly to the viewer, at `scale` (the pop). True if one moved. */
  _place(scale) {
    const rig = this.sprite.rig;
    const world = rig.object.matrixWorld;
    const place = EYE_PLACES[this.options.place];
    const size = this.options.size;
    let moved = false;
    for (const eye of this.eyes) {
      const g = eye.group;
      const at = anchorWorld(rig, eye.anchor, world, _s, _n);
      const surface = _n;
      const facing = _v.copy(surface).lerp(Z_AXIS, place.face).normalize();
      // Off the surface by half the disc, by what its tilt toward the viewer would sink of it, and its lift.
      const tilt = Math.sqrt(Math.max(0, 1 - facing.dot(surface) ** 2));
      const off = EYE.thickness / 2 + 0.4 + EYE.radius * size * tilt * 0.7 + place.lift;
      const before = _a.copy(g.position);
      g.position.copy(at).addScaledVector(surface, off * scale);
      g.quaternion.setFromUnitVectors(Z_AXIS, facing);
      g.scale.setScalar(scale * size);
      g.updateMatrixWorld(true);
      if (before.distanceToSquared(g.position) > EPS * EPS) moved = true;
    }
    return moved;
  }

  /** The pupil at rest: at the bottom of its eye (gravity), still (centred with no eye to rest in). */
  _rest(eye, axes) {
    eye.v.set(0, 0, 0);
    eye.last = eye.vel = null;
    eye.awake = true;
    if (axes) restPoint(axes, eye.p);
    else eye.p.set(0, 0, 0);
  }

  /**
   * One frame of a pupil, by its mode: a loose ball ('wobbly'), still looking at you ('fixed'), or
   * looking at the cursor, eased ('follow'). `still` (reduced motion): no motion at all; `frozen`
   * (the talk's clock stopped, tests): where it would come to rest. True when it moved enough to redraw.
   */
  _stepPupil(eye, dt, still, frozen) {
    const sprite = this.sprite;
    const g = eye.group;
    const n = _n.set(0, 0, 1).applyQuaternion(g.quaternion);
    const e1 = _e1.set(1, 0, 0).applyQuaternion(g.quaternion);
    const e2 = _e2.set(0, 1, 0).applyQuaternion(g.quaternion);
    const size = this.options.size;
    const stroke = Number(sprite.settings.strokeWidth) || 0;
    // To where the pupil just meets the ink inside the rim (a touch into it).
    const travel = Math.max(0.5, (EYE.radius - EYE.pupil) * size - stroke / 2 + 0.8);
    const axes = { e1, e2, n, travel };
    const mode = this.options.pupils;
    if (mode !== 'wobbly') {
      // Looking: at you (fixed, and every mode without motion), or at the cursor.
      const goal = this._gaze(eye, axes, mode === 'follow' && !still, _rp);
      eye.v.set(0, 0, 0);
      eye.last = eye.vel = null;
      eye.awake = true;
      if (mode === 'fixed' || still || frozen || dt <= 0) eye.p.copy(goal);
      else eye.p.lerp(goal, 1 - Math.exp(-dt * GAZE.rate));
      if (eye.p.distanceTo(goal) < 0.02) eye.p.copy(goal);
      return this._draw(eye, axes);
    }
    if (still || frozen || dt <= 0) {
      this._rest(eye, axes);
      return this._draw(eye, axes);
    }
    // The eye's motion on screen: its centre in client px (the followed point without the bob, so
    // the bob moves nothing), as world u (x right, y up).
    const pxPerU = sprite.handSizePx / 140;
    const c = sprite.clientOf(g.position);
    const pos = sprite.position;
    let accel = null;
    if (c && pos && sprite.pin) {
      const sx = (pos.x + c.x - sprite.pin.x) / pxPerU;
      const sy = -(pos.y + c.y - sprite.pin.y) / pxPerU;
      if (eye.last && dt < 0.1) {
        const vx = (sx - eye.last.x) / dt;
        const vy = (sy - eye.last.y) / dt;
        if (eye.vel) accel = _a.set((vx - eye.vel.x) / dt, (vy - eye.vel.y) / dt, 0);
        eye.vel = { x: vx, y: vy };
      } else eye.vel = null;
      eye.last = { x: sx, y: sy };
    }
    if (accel) {
      const l = accel.length();
      if (l > PUPIL.maxAccel) accel.multiplyScalar(PUPIL.maxAccel / l);
      if (l > 50) eye.awake = true;
    }
    // A pupil kept out past the rim (the eyes made smaller) comes back in.
    if (eye.p.length() > travel + 1e-3) eye.awake = true;
    if (!eye.awake) return this._draw(eye, axes);
    // Force per unit mass: gravity, minus the eye's acceleration (inertia), in the disc's plane.
    const f = _g.set(0, -PUPIL.gravity, 0);
    if (accel) f.addScaledVector(accel, -PUPIL.inertia);
    f.addScaledVector(n, -f.dot(n));
    const p = eye.p;
    const v = eye.v;
    // Keep them in the plane as the eye turns (the pupil stays where it was in the world: inertia).
    p.addScaledVector(n, -p.dot(n));
    v.addScaledVector(n, -v.dot(n));
    const steps = Math.min(40, Math.ceil(dt / PUPIL.step));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      v.addScaledVector(f, h).multiplyScalar(Math.exp(-PUPIL.damping * h));
      p.addScaledVector(v, h);
      const r = p.length();
      if (r > travel) {
        p.multiplyScalar(travel / r);
        const out = _v.copy(p).divideScalar(travel);
        const vn = v.dot(out);
        if (vn > 0) {
          v.addScaledVector(out, -(1 + PUPIL.bounce) * vn);
          // A little grip on the rim each bounce: it rolls round, slowing.
          const vt = _a.copy(v).addScaledVector(out, -v.dot(out));
          v.addScaledVector(vt, -PUPIL.grip * Math.min(1, vn / 40));
        }
      }
    }
    // Asleep once still at the bottom: no more frames drawn for it.
    const rest = restPoint(axes, _rp);
    if (v.length() < PUPIL.sleep && p.distanceTo(rest) < 0.05) {
      p.copy(rest);
      v.set(0, 0, 0);
      eye.awake = false;
    }
    return this._draw(eye, axes);
  }

  /**
   * Where the pupil looks from (world offset from the eye's centre, in its plane, into `target`):
   * along a gaze toward a point GAZE.depth u in front of the screen — straight out at you, or
   * (`follow`) in front of the cursor — the pupil going as far toward it as the gaze leans in the disc.
   */
  _gaze(eye, { n, travel }, follow, target) {
    const gaze = _tip.set(0, 0, GAZE.depth);
    const at = follow ? this.lookAt?.() : null;
    const c = at ? this.sprite.clientOf(eye.group.position) : null;
    if (c) {
      const uPerPx = 140 / Math.max(1, this.sprite.handSizePx);
      gaze.x = (at.x - c.x) * uPerPx;
      gaze.y = -(at.y - c.y) * uPerPx;
    }
    gaze.normalize();
    return target.copy(gaze).addScaledVector(n, -gaze.dot(n)).multiplyScalar(travel);
  }

  /** Put the pupil mesh where its offset has it (the disc's local plane); true if it moved enough. */
  _draw(eye, { e1, e2 }) {
    const size = this.options.size;
    const x = eye.p.dot(e1) / size;
    const y = eye.p.dot(e2) / size;
    eye.pupil.position.x = x;
    eye.pupil.position.y = y;
    eye.pupil.updateMatrixWorld();
    const moved = !(Math.abs(x - eye.drawn.x) < EPS && Math.abs(y - eye.drawn.y) < EPS);
    if (moved) eye.drawn.set(x, y);
    return moved;
  }
}

/** Where a pupil rests in its eye (world offset from the centre, into `target`): straight down in the disc's plane. */
function restPoint({ e1, e2, travel }, target) {
  const gx = -UP.dot(e1);
  const gy = -UP.dot(e2);
  const l = Math.hypot(gx, gy);
  if (l < 1e-4) return target.copy(e2).multiplyScalar(-travel); // facing straight up or down
  return target.copy(e1).multiplyScalar((gx / l) * travel).addScaledVector(e2, (gy / l) * travel);
}

/**
 * An eye's place on the glove: the point of its surface over (x, y) of the hand frame at rest, on
 * the back of the hand (+Z), and the surface's normal there, with the skin of the vertex there (its
 * bones and weights, strongest first), so it follows the surface as the hand bends — over the
 * knuckles, the bent fingers carry it. A rig without a skinned surface (the capsule rig) takes the
 * back of the palm's depth, rigid on the hand.
 */
function anchorOn(rig, x, y) {
  const skinner = rig.skinner;
  const back = rig.skeleton.markers?.back_center?.offset ?? [0, 0, 10];
  const position = new THREE.Vector3(x, y, back[2]);
  const normal = new THREE.Vector3(0, 0, 1);
  if (!skinner) return { position, normal, bones: null, weights: null };
  const P = skinner.restPositions;
  const N = skinner.restNormals;
  const R2 = 2.5 * 2.5;
  let best = -1;
  let top = -Infinity;
  const sum = new THREE.Vector3();
  for (let i = 0, count = P.length / 3; i < count; i++) {
    const dx = P[i * 3] - x;
    const dy = P[i * 3 + 1] - y;
    const z = P[i * 3 + 2];
    if (dx * dx + dy * dy > R2 || z <= 0 || N[i * 3 + 2] <= 0) continue;
    if (z > top) {
      top = z;
      best = i;
    }
    sum.x += N[i * 3];
    sum.y += N[i * 3 + 1];
    sum.z += N[i * 3 + 2];
  }
  if (best < 0) return { position, normal, bones: null, weights: null };
  position.set(x, y, top);
  if (sum.lengthSq() > 1e-6) normal.copy(sum).normalize();
  const influences = [];
  for (let k = 0; k < 4; k++) {
    const w = skinner.skinWeight[best * 4 + k];
    if (w > 1e-4) influences.push([skinner.skinIndex[best * 4 + k], w]);
  }
  influences.sort((a, b) => b[1] - a[1]);
  return { position, normal, bones: influences.map((b) => b[0]), weights: influences.map((b) => b[1]), tip: position.clone().add(normal) };
}

/** An anchor's world position (into `at`) and surface normal (into `normal`) on the rig as drawn now. */
function anchorWorld(rig, anchor, world, at, normal) {
  if (!anchor.bones) {
    normal.copy(anchor.normal).transformDirection(world);
    return at.copy(anchor.position).applyMatrix4(world);
  }
  rig.skinner.transformPoint(anchor.bones, anchor.weights, anchor.position.toArray(_pos), at);
  rig.skinner.transformPoint(anchor.bones, anchor.weights, anchor.tip.toArray(_pos), normal);
  normal.sub(at).transformDirection(world);
  return at.applyMatrix4(world);
}
