import * as THREE from 'three';
import { GRID_HEIGHT } from '../config.js';
import { HandSkeleton, facingToQuaternion } from '../rig/skeleton.js';
import { DIGITS, JOINTS } from '../rig/spec.js';
import { Crosshair } from '../ui/Crosshair.js';
import { compileClip } from './EmoteController.js';

/*
 * Two-handed mode (settings.twoHanded): both hands are yours. The helping hand's AI steps aside —
 * no follow lag, no reactions, no talking — and its sprite becomes your other hand
 * (HelpingHand.role 'twin'), white like the hand cursor. Your left hand sits to the left of the real
 * cursor point and your right hand to its right, mirror images, both pinned relative to the
 * pointer (no lag) and aimed at it; the point itself is a crosshair (src/ui/Crosshair.js) exactly
 * under the pointer, the system cursor still hidden.
 *
 * The hand cursor stays the hand that decides: its contexts (src/ui/Cursor*.js) are shown through
 * twoHandedContext(), as the hand on the crosshair's right does them, aimed in at it — over a
 * control the pointer turned in (POINT_IN, its fingertip aimed at the crosshair from below-right),
 * over a select box Point left, a click the Tap in (TAP_IN: both jab in at once, motion lines at the
 * crosshair), a drag the pinch, a shake the ragdoll, over the stage the main model's pose — and the
 * other hand draws its picture mirrored. A pose is named for a right hand; the left hand shows its
 * mirror image, whichever hand the cursor is.
 *
 * Placement: the right-side hand's pinned point goes beside the crosshair — along the way its
 * fingertip points, settings.handSpacing / 2 px from it, for the aimed poses; else that far plus the
 * hand's reach toward the crosshair (measured on a rigid skeleton for the pose it heads for, so a
 * flapping ragdoll or an emote never pushes it about). The left-side hand is its mirror image. A new
 * placement glides over settings.transition; each hand is then kept inside the window (squeezed in
 * toward the crosshair near an edge), on the device pixel grid, so a move is only a CSS transform.
 * Entering and leaving blend over settings.transition too: the cursor glides from the pointer to its
 * side and back, the other hand joins from where the helping hand was and, leaving, glides back to
 * its side as the helping hand, in its colour. A switch asked for during a duet waits for the hands
 * to come back, entering during a swap of hands' turn waits for the turn to end, and a swap asked
 * for while leaving waits for one hand (HandSwap); reduced motion makes every change instant.
 *
 * The mode is remembered per viewer (localStorage, like the hand you are); the URL's hands=2 (or
 * hands=1) wins at load.
 */

/** localStorage key of two-handed mode as a viewer left it ('1' | '0'; a per-viewer convenience). */
export const TWO_HANDS_STORAGE_KEY = 'bb-hands:two-hands';

/** Two-handed mode as this viewer left it, or null (never chosen, or storage unavailable). */
export function storedTwoHanded() {
  try {
    const value = window.localStorage.getItem(TWO_HANDS_STORAGE_KEY);
    return value === '1' ? true : value === '0' ? false : null;
  } catch {
    return null;
  }
}

/** Remember two-handed mode for this viewer; silently not where storage is unavailable. */
export function storeTwoHanded(on) {
  try {
    window.localStorage.setItem(TWO_HANDS_STORAGE_KEY, on ? '1' : '0');
  } catch {
    // Not remembered: the URL (hands=) or the default decides next time.
  }
}

/**
 * Pointing in 👆: the Pointer turned 50° counter-clockwise, its index aimed up-left — the right hand
 * on the crosshair's right pointing in at it from below; the left hand shows its mirror image.
 */
export const POINT_IN = {
  id: 'two-hands-point',
  label: 'Pointing in',
  hotspot: 'index_tip',
  facing: 'back',
  root: [22, 3, 46],
  joints: {
    thumb_cmc: [0, 10, 0],
    thumb_mcp: [5, 0, 0],
    thumb_ip: [5, 0, 0],
    index_mcp: [22, -4, 0],
    middle_mcp: [85, -2, 0],
    middle_pip: [85, 0, 0],
    middle_dip: [50, 0, 0],
    ring_mcp: [95, 5, 0],
    ring_pip: [80, 0, 0],
    ring_dip: [30, 0, 0],
    pinky_cmc: [8, 2, 0],
    pinky_mcp: [100, 10, -10],
    pinky_pip: [55, 0, 0],
    pinky_dip: [50, 0, 0],
  },
};

/** When the hands reach in furthest (s): the click's motion lines flick out of the crosshair then. */
const TAP_CONTACT = 0.11;

/**
 * Tap in — a two-handed click: whatever the hand shows, it draws back a touch and jabs in toward the
 * crosshair (−x in its rig's space: in, for either hand), the index giving a little, holds a beat
 * and springs back; a third of a second, like the Quick tap. The pinned point stays (the hand moves
 * around it); the motion lines are the crosshair's, at contact. Played by the hand cursor (its own
 * clip); the other hand draws it mirrored.
 */
export const TAP_IN = {
  id: 'two-hands-tap',
  label: 'Tap in',
  glyph: '👆',
  listed: false,
  description: 'A two-handed click: both hands jab in toward the cursor point between them and spring back.',
  duration: 0.32,
  poster: TAP_CONTACT,
  reduced: { hold: 0.35 },
  hotspot: 'float',
  fit: false,
  keys: [
    { t: 0.06, ease: 'quadOut', offset: [4, 0, 0] },
    { t: TAP_CONTACT, ease: 'quadIn', offset: [-13, 0, 0], joints: { index_mcp: [8, 0, 0] } },
    { t: 0.15, ease: 'linear', offset: [-13, 0, 0], joints: { index_mcp: [8, 0, 0] } },
  ],
  out: 'cubicInOut',
  events: [{ t: TAP_CONTACT, type: 'contact' }],
};

/** Poses whose index fingertip is aimed at the crosshair (pinned along the way it points). */
const AIMED = new Set([POINT_IN.id, 'point-left']);

/**
 * A cursor context as the hand on the crosshair's right shows it in two-handed mode (the other hand
 * draws it mirrored): the pointer over a control turns in (POINT_IN), Point left or right over a
 * select box is Point left (in at it), the Quick tap is the Tap in. Anything else as set.
 */
export function twoHandedContext(ctx) {
  let shown = ctx;
  if (ctx.pose === 'pointer') shown = { ...shown, pose: POINT_IN, hotspot: 'index_tip' };
  else if (ctx.pose === 'point-left' || ctx.pose === 'point-right') shown = { ...shown, pose: 'point-left', hotspot: 'index_tip' };
  if (ctx.emote === 'quick-tap') shown = { ...shown, emote: TAP_IN.id };
  return shown;
}

/** Kept between a hand and the window's edges (CSS px). */
const EDGE = 8;
/** The least gap between a hand and the crosshair's centre (CSS px): clear of its dot and ring. */
const MIN_GAP = 7;
/** Kept between the two hands when an edge squeezes them together (CSS px). */
const PAIR_GAP = 4;
/** Room around the measured points (u): about a finger's half width. */
const RADIUS = 8;
/** The palm's outline corners in the hand frame (spec.js PALM: centre ± half + radius). */
const PALM_CORNERS = [
  [-31, -2],
  [29, -2],
  [-31, 60],
  [29, 60],
];
/** The canvas's 1 px glove-white halo (HandSprite's HALO), past the ink. */
const HALO_PX = 1;

const IDENTITY = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _f = new THREE.Quaternion();
const _h = new THREE.Vector3();
const _p = new THREE.Vector3();
const _t = new THREE.Vector3();

const smootherstep = (u) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * v * (v * (v * 6 - 15) + 10);
};

/**
 * The two-handed mode controller (app.twoHands), built by main.js after the hands and duets:
 *
 *   app.twoHands.active       // the mode as applied (settings.twoHanded waits during a duet)
 *   app.twoHands.k            // 0 one hand … 1 two hands (the blend of entering and leaving)
 *   app.twoHands.offset       // the right-side hand's pin − the crosshair (CSS px), before edges
 *   app.twoHands.crosshair    // the Crosshair overlay
 *   app.twoHands.refuseSwap() // a swap of hands asked for: there is no AI hand to trade with
 *   app.twoHands.settled      // the blend, the placement's glide and the other hand at rest
 */
export class TwoHands {
  /** Build it, or report why not and return null (a missing feature must not stop the app). */
  static create(app, onError = (error) => console.error(error)) {
    try {
      return new TwoHands(app);
    } catch (error) {
      onError(error);
      return null;
    }
  }

  constructor(app) {
    this.app = app;
    this.settings = app.settings;
    this.cursor = app.handCursor;
    this.helper = app.helpingHand;
    if (!this.cursor || !this.helper) throw new Error('Two-handed mode needs the hand cursor and the helping hand');
    /** The mode as applied: settings.twoHanded, once no duet holds the hands. */
    this.active = false;
    /** The blend's progress (linear, 0–1) and its eased value. */
    this.kt = 0;
    this.k = 0;
    /** The right-side hand's pinned point − the crosshair (CSS px, on the device pixel grid). */
    this.offset = { x: 0, y: 0 };
    this._glide = null;
    this._goal = null;
    this._pending = false;
    /** What the last measure was for, and what it found (u: extents around the pinned point, aim). */
    this._key = { pose: undefined, marker: null, own: false, q: new THREE.Quaternion() };
    this._m = null;
    this._skeleton = new HandSkeleton();
    this.crosshair = new Crosshair();
    this._place = (pointer) => this._pins(pointer);

    // The Tap in is the cursor's own clip; its contact flicks the crosshair's motion lines out.
    const emotes = this.cursor.motion.emotes;
    emotes.clips.set(TAP_IN.id, compileClip(TAP_IN));
    const before = emotes.onEvent;
    emotes.onEvent = (detail) => {
      before?.(detail);
      if (detail.id === TAP_IN.id && detail.phase === 'event' && detail.type === 'contact' && this.active) {
        this.crosshair.burst({ animate: this.settings.animate !== false });
      }
    };

    this._off = app.on('settings', ({ key, value }) => {
      if (key !== 'twoHanded') return;
      storeTwoHanded(value === true);
      this._sync();
    });
    this._removeUpdater = app.addUpdater((dt) => {
      this.update(dt);
      return false; // the hands draw on their own canvases
    });
    // From the URL or the viewer's last visit: there at once.
    this._sync({ animate: false });
  }

  /** At rest: the blend done, the placement not gliding, the other hand joined (or back). */
  get settled() {
    return this.kt === (this.active ? 1 : 0) && !this._glide && !this._pending && this.helper.role !== 'joining';
  }

  /** A swap of hands asked for (double-tap Ctrl): both are yours, so nothing to swap; say so. */
  refuseSwap() {
    this.crosshair.hint('Both hands are yours', {
      animate: this.settings.animate !== false,
      say: 'Both hands are yours: there is no AI hand to swap with.',
    });
  }

  dispose() {
    this._off?.();
    this._removeUpdater?.();
    if (this.active) this._leave(false);
    this.cursor.place = null;
    this.cursor.updatePin();
    this.crosshair.dispose();
  }

  /** Per frame (an app updater): a deferred switch, the blend, the placement, both pins, the crosshair. */
  update(dt) {
    if (this._pending && !this.app.duets?.active) this._sync();
    const goal = this.active ? 1 : 0;
    if (this.kt !== goal) {
      const duration = this._duration();
      const step = duration > 0 ? dt / duration : 1;
      this.kt = goal > this.kt ? Math.min(goal, this.kt + step) : Math.max(goal, this.kt - step);
    }
    this.k = smootherstep(this.kt);
    const cursor = this.cursor;
    if (!this.active && this.kt === 0) {
      // One hand again: the pin on the pointer, no crosshair.
      if (cursor.place) {
        cursor.place = null;
        cursor.updatePin();
      }
      this.crosshair.place(null);
      return;
    }
    if (this.active) this._aim(dt);
    cursor.place = this._place;
    cursor.updatePin();
    const pointer = cursor.pointer;
    if (!pointer) this.helper.setTwinPin(null);
    const shown = pointer && this.settings.handCursor !== false;
    this.crosshair.place(shown ? pointer.x : null, pointer?.y, this.k);
  }

  // ── switching ──────────────────────────────────────────────────────────────────────────────

  /**
   * Apply settings.twoHanded (later while a duet holds the hands, and entering, while a swap of hands
   * is turning them: the join starts from each hand as it is, so a turn cut short would pop).
   */
  _sync({ animate = this.settings.animate !== false } = {}) {
    const want = this.settings.twoHanded === true;
    this._pending = false;
    if (want === this.active) return;
    if (this.app.duets?.active || (want && (this.cursor.flipping || this.helper.flipping))) {
      this._pending = true;
      return;
    }
    if (want) this._enter(animate);
    else this._leave(animate);
    this.app.requestRender?.();
  }

  _enter(animate) {
    const { cursor, helper } = this;
    this.active = true;
    cursor.finishFlip();
    cursor.setContextMap(twoHandedContext);
    if (!animate) this.kt = this.k = 1;
    // The placement starts where it belongs (no glide from nothing), the other hand's pin with it.
    this._aim(0, { snap: true });
    cursor.place = this._place;
    cursor.updatePin();
    helper.joinTwin({ animate });
  }

  _leave(animate) {
    const { cursor, helper } = this;
    this.active = false;
    this._glide = null;
    // The other hand takes the cursor's picture as drawn, before the cursor's context changes it.
    helper.leaveTwin({ animate });
    cursor.setContextMap(null);
    if (!animate) this.kt = this.k = 0;
  }

  _duration() {
    return this.settings.animate === false ? 0 : Math.max(0, Number(this.settings.transition) || 0);
  }

  // ── placement ──────────────────────────────────────────────────────────────────────────────

  /**
   * The right-side hand's offset from the crosshair for what the cursor shows (or heads for), gliding
   * to a new one over settings.transition (at once with `snap`, without animation, or with no pointer).
   */
  _aim(dt, { snap = false } = {}) {
    const m = this._measure();
    const scale = this.cursor.handSizePx / GRID_HEIGHT;
    const gap = Math.max(MIN_GAP, (Number(this.settings.handSpacing) || 0) / 2);
    const ink = ((Number(this.settings.strokeWidth) || 0) / 2) * scale + HALO_PX;
    const ratio = window.devicePixelRatio || 1;
    const grid = (v) => Math.round(v * ratio) / ratio;
    // Aimed: the fingertip's ink edge `gap` px from the crosshair, along the way it points; else the
    // hand's reach toward the crosshair kept `gap` px clear of it, at the crosshair's height.
    const goal = m.aim ? { x: grid(-m.aim.x * (gap + ink)), y: grid(-m.aim.y * (gap + ink)) } : { x: grid(gap + m.left * scale + ink), y: 0 };
    const o = this.offset;
    const duration = this._duration();
    if (snap || duration <= 0 || !this.cursor.pointer) {
      this._glide = null;
      this._goal = goal;
      o.x = goal.x;
      o.y = goal.y;
      return;
    }
    const last = this._goal;
    if (!last || Math.abs(last.x - goal.x) > 0.25 || Math.abs(last.y - goal.y) > 0.25) {
      this._goal = goal;
      this._glide = { from: { x: o.x, y: o.y }, t: 0, duration };
    }
    const glide = this._glide;
    if (!glide) return;
    glide.t = Math.min(1, glide.t + dt / glide.duration);
    const e = smootherstep(glide.t);
    o.x = grid(glide.from.x + (this._goal.x - glide.from.x) * e);
    o.y = grid(glide.from.y + (this._goal.y - glide.from.y) * e);
    if (glide.t >= 1) this._glide = null;
  }

  /**
   * The cursor's pin for `pointer` (HandCursor.place), and the other hand's (setTwinPin): the
   * right-side hand at the crosshair + offset, the left-side one at its mirror image, each kept
   * inside the window; the cursor's blended in from the pointer by k.
   */
  _pins(pointer) {
    const { cursor, helper } = this;
    const m = this._m ?? this._measure();
    const scale = cursor.handSizePx / GRID_HEIGHT;
    const ink = ((Number(this.settings.strokeWidth) || 0) / 2) * scale + HALO_PX;
    const left = m.left * scale + ink;
    const right = m.right * scale + ink;
    const up = m.up * scale + ink;
    const down = m.down * scale + ink;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    const grid = (v) => Math.round(v * ratio) / ratio;
    // Offsets and window bounds are on the device pixel grid, so a pointer on it (a mouse) pins
    // both hands on it too, and either side of a pointer off it alike (mirror images).
    const within = (v, lo, hi) => (lo > hi ? grid((lo + hi) / 2) : Math.min(grid(hi), Math.max(grid(lo), v)));
    const o = this.offset;
    const y = within(pointer.y + o.y, EDGE + up, h - EDGE - down);
    // The right-side hand reaches `left` toward the crosshair and `right` away; its mirror the other way.
    const onRight = { x: within(pointer.x + o.x, EDGE + left, w - EDGE - right), y };
    const onLeft = { x: within(pointer.x - o.x, EDGE + right, w - EDGE - left), y };
    // Squeezed in at a side edge, a hand would slide over the other: that one makes room, the pair
    // side by side (past the crosshair, which stays exact).
    const apart = Math.min(grid(2 * left + PAIR_GAP), 2 * o.x);
    if (onRight.x - onLeft.x < apart - 1e-6) {
      if (onLeft.x > pointer.x - o.x) onRight.x = within(onLeft.x + apart, EDGE + left, w - EDGE - right);
      else onLeft.x = within(onRight.x - apart, EDGE + right, w - EDGE - left);
    }
    const mine = cursor.handedness === 'left' ? onLeft : onRight;
    const twin = mine === onLeft ? onRight : onLeft;
    if (this.settings.handCursor === false) helper.setTwinPin(null);
    else helper.setTwinPin(twin.x, twin.y);
    const k = this.k;
    if (k >= 1) return mine;
    return { x: pointer.x + grid((mine.x - pointer.x) * k), y: pointer.y + grid((mine.y - pointer.y) * k) };
  }

  /**
   * The right-side hand's extent around its pinned point (u, a finger's half width included: left,
   * right, up, down) and, for an aimed pose, the way its fingertip points (screen, y down) — for the
   * pose the cursor shows or heads for: its own (own mode) or the main model's seen through the main
   * camera. Measured on a rigid skeleton (bone heads, fingertips, palm corners), cached until that
   * pose, its pinned marker or the main camera's turn changes.
   */
  _measure() {
    const cursor = this.cursor;
    const own = cursor.mode === 'own';
    const pc = own ? cursor.poseController : this.app.poseController;
    const pose = pc.pose;
    const marker = (own ? cursor.marker : null) ?? pc.hotspot ?? pose?.hotspot ?? 'index_tip';
    const q = own ? IDENTITY : this.app.camera.quaternion;
    const key = this._key;
    if (this._m && key.pose === pose && key.marker === marker && key.own === own && key.q.equals(q)) return this._m;
    Object.assign(key, { pose, marker, own });
    key.q.copy(q);

    const sk = this._skeleton;
    const joints = pose?.joints ?? {};
    for (const name of JOINTS) sk.setJointAngles(name, joints[name] ?? [0, 0, 0]);
    sk.update();
    // Seen as the cursor shows it: own mode from the front, the main model through the main camera.
    const facing = facingToQuaternion(pose?.root ?? [0, 0, 0], _f);
    if (!own) facing.premultiply(_q.copy(q).invert());
    const hot = sk.getMarker(marker, _h).applyQuaternion(facing);
    const e = { left: 0, right: 0, up: 0, down: 0 };
    const add = (p) => {
      p.applyQuaternion(facing).sub(hot);
      e.left = Math.max(e.left, -p.x);
      e.right = Math.max(e.right, p.x);
      e.up = Math.max(e.up, p.y);
      e.down = Math.max(e.down, -p.y);
    };
    for (const matrix of sk.matrices.values()) add(_p.setFromMatrixPosition(matrix));
    for (const digit of DIGITS) add(sk.getMarker(`${digit}_tip`, _p));
    for (const [x, y] of PALM_CORNERS) add(_p.set(x, y, 0));
    const m = { left: e.left + RADIUS, right: e.right + RADIUS, up: e.up + RADIUS, down: e.down + RADIUS, aim: null };
    if (own && marker === 'index_tip' && AIMED.has(pose?.id)) {
      const tip = sk.getMarker('index_tip', _t).applyQuaternion(facing);
      const d = sk.getMarker('index_pip_knuckle', _p).applyQuaternion(facing).sub(tip).negate();
      d.z = 0;
      if (d.lengthSq() > 1e-6) {
        d.normalize();
        m.aim = { x: d.x, y: -d.y };
      }
    }
    this._m = m;
    return m;
  }
}
