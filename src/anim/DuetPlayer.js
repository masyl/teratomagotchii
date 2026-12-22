import * as THREE from 'three';
import { GRID_HEIGHT } from '../config.js';
import { JOINTS, MARKERS } from '../rig/spec.js';
import { anglesToQuaternion, facingToQuaternion } from '../rig/skeleton.js';
import { DuetStage } from '../render/DuetStage.js';
import { DUETS } from '../duets/index.js';
import { DUET_OVERLAYS } from '../duets/overlays.js';
import { easing } from './easing.js';
import { HELPER_IDLE } from './HelpingHand.js';

/*
 * Two-hand emotes ("duets"): our hand (the hand cursor) and the helping hand perform together, e.g. a
 * high five. While one plays, both rigs are lent to one DuetStage (src/render/DuetStage.js) and
 * drawn together — one scene, one outline pass — so contacts, occlusion and the shared outline
 * between the hands are right. Before and after, each hand is its own sprite again, and the switch
 * never jumps:
 *
 *   enter  each hand starts exactly as its sprite last drew it (handshape, facing, where it was on
 *          the page, its key light) and blends into the first key: the helping hand comes to the
 *          meeting point beside the cursor, which stays about where it is. Both grow to `scale`.
 *   play   the keys: handshapes, facings and where each hand's `anchor` marker is, in u around
 *          the meeting point; contact events; ink overlays (impact ticks, bursts, motion lines).
 *   exit   each hand blends into what its sprite shows next — the helping hand its idle pose at
 *          its follow point, the cursor the pose it had with its pinned point on the pointer (both
 *          read live, so a pointer moved meanwhile is followed) — then the rigs go back: the helper
 *          follows again from there and the cursor's duet context clears (it returns to whatever
 *          it showed).
 *
 * Duets are written with our hand the right one and the helping hand the left. When you are
 * left-handed (settings.dominant 'left': the cursor a left hand, the helper a right one) the whole
 * choreography plays as its mirror image, so both roles still meet: each hand plays its own part in
 * its own (now mirrored) rig, every `at` and the ink reflected across the meeting point's vertical.
 * A swap of hands asked for meanwhile waits until the hands are back (src/anim/HandSwap.js).
 *
 * In two-handed mode (src/anim/TwoHands.js) both hands are yours: the helping hand's sprite is your
 * other hand (white), so it starts from the mirror image of the cursor it draws (materialize()) and
 * goes home to that mirror image at its own pin, beside the crosshair; the cursor goes home to its
 * pin there too. Switching the mode meanwhile waits until the hands are back.
 *
 * A hidden hand (the helping hand switched off, the hand cursor off) pops in from small at its first
 * key and pops out at the end; the helping hand is switched on for the duet and back off after.
 * Reduced motion (settings.animate off) cuts to the poster frame, ink complete, holds, and cuts back.
 * stop() (or another duet) returns both hands home quickly from wherever they are.
 *
 * A duet (src/duets/<id>.js) is data:
 *
 *   {
 *     id, label, glyph, tags, description,
 *     duration, poster, reduced: { hold },        // poster: the reduced-motion still (s)
 *     scale: 1.6,                                  // hand size while it plays (× the cursor's)
 *     right: { anchor: 'palm_center', keys: [...] },   // our hand (the cursor), written as a right hand
 *     left:  { anchor, keys },                     // the helping hand, as a left one (mirrorHand(right): a mirror)
 *     events:   [{ t, type: 'contact' }],          // emitted as { id, phase: 'event', type }
 *     overlays: [{ type: 'ticks' | 'ring' | 'burst' | 'lines', t, at: [x, y], … }],
 *     out: 'cubicInOut',                           // ease of the way home
 *   }
 *
 * Keys (sparse, sorted by t; each `ease` shapes the segment arriving at it; `hold` keeps it that long):
 *   shape   a pose id or a joints object (src/duets/shapes.js); omitted: the previous key's
 *   joints  absolute angles over the shape
 *   root    facing [pitch, yaw, roll], the pose convention (a left hand: read in its mirror)
 *   at      [x, y, z] u: where the anchor marker is, around the meeting point (x right, y up, z to
 *           the viewer: who is in front); omitted: the previous key's
 * The first key must give shape, root and at. The meeting point is a page point (client px) chosen at
 * play: where our hand's first key puts its anchor where the anchor is drawn now, moved so the whole
 * duet stays inside the window; with no pointer (touch), a spot of the stage clear of the main model.
 * A resized window places it again. Positions around it are in u, so a duet scales with the cursor size.
 */

/** Hand size while a duet plays, × the cursor's (unless the duet says). */
const DEFAULT_SCALE = 1.6;
/** An interrupted duet takes the hands home this fast (s). */
const ABORT = 0.32;
/** A hidden hand pops in from (and out to) this size. */
const POP = 0.2;
/** The sprites' own ink left from before (a tap's ticks) fades out over this (s). */
const INK_OUT = 0.15;
/** Room a hand takes around its anchor (u), for keeping the duet inside the window. */
const HAND_REACH = 74;
/** CSS px kept between the duet and the window's edges. */
const EDGE = 8;
/** CSS px kept between a duet placed without a pointer (touch) and the main model or the stage's edge. */
const FREE_GAP = 12;

const N = JOINTS.length;
const IDENTITY = new THREE.Quaternion();
const ZERO = new THREE.Vector3();
const _w = new THREE.Vector3();
const _d = new THREE.Vector3();
const _m3 = new THREE.Matrix3();
const _m4 = new THREE.Matrix4();
const FLIP_X = new THREE.Matrix4().makeScale(-1, 1, 1);

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smoothstep = (u) => {
  const v = clamp01(u);
  return v * v * (3 - 2 * v);
};

/** The other hemisphere of q if it is further from `ref` (so slerps take the short way). */
function align(q, ref) {
  if (q.dot(ref) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  return q;
}

export class DuetPlayer {
  /** Build it, or report why not and return null (a missing feature must not stop the app). */
  static create(app, onError = (error) => console.error(error)) {
    try {
      return new DuetPlayer(app);
    } catch (error) {
      onError(error);
      return null;
    }
  }

  /**
   * @param app      the app (settings, getPose, handCursor, helpingHand, setSetting, addUpdater)
   * @param library  duet definitions (default src/duets)
   */
  constructor(app, { library = DUETS } = {}) {
    this.app = app;
    this.settings = app.settings;
    /** Duet definitions in UI order. */
    this.list = library;
    this.defs = new Map(library.map((def) => [def.id, def]));
    /** Clock multiplier: 0 freezes the duet (tests, frame strips; see seek()). */
    this.timeScale = 1;
    /** fn({ id, phase: 'start' | 'event' | 'end', type, t, result }) */
    this.onEvent = null;
    /** The playing (or homing) instance, or null. */
    this.current = null;
    /** Built at the first play. */
    this.stage = null;
    this._removeUpdater = app.addUpdater((dt) => {
      this.update(dt);
      return false; // the duet draws on its own canvas: the main view need not redraw
    });
    // The helping hand switched off meanwhile (not by the duet, which lends it first): both go home.
    // Not while it is your other hand (two-handed mode): the switch is for when the AI comes back.
    this._offSettings = app.on?.('settings', ({ key, value }) => {
      if (key === 'helper' && value === false && this.current && !app.helpingHand?.twinning) this.stop();
    });
    // A resized window would leave the meeting point (fitted at play) outside it. The stage's own
    // resize (a ResizeObserver, after the window's event) places it again once the main camera is
    // framed anew: a spot clear of the main model is measured through that camera.
    this._resize = () => this._onResize();
    window.addEventListener('resize', this._resize);
    this._offResize = app.on?.('resize', this._resize);
  }

  /** Id of the duet playing now (not while an interrupted one goes home), or null. */
  get playing() {
    return this.current && !this.current.done ? this.current.def.id : null;
  }

  /** True while the hands are lent to the stage (playing or going home). */
  get active() {
    return !!this.current;
  }

  /**
   * Play duet `id`. Resolves 'completed' when the hands are back, or 'interrupted' (stop(), another
   * duet). Options: speed (clock ×), reduced (force the poster version on or off; default follows
   * settings.animate), t (start time, s).
   */
  play(id, { speed = 1, reduced, t = 0 } = {}) {
    const def = this.defs.get(id);
    if (!def) return Promise.reject(new Error(`Unknown duet "${id}"`));
    const { handCursor: cursor, helpingHand: helper } = this.app;
    if (!cursor || !helper) return Promise.reject(new Error('A duet needs the hand cursor and the helping hand'));
    this.stage ??= new DuetStage({ settings: this.settings });

    const prev = this.current;
    let session;
    if (prev) {
      // Another duet takes over from what is drawn now: the hands stay lent.
      session = prev.session;
      this._end(prev, 'interrupted');
    } else session = this._lend(cursor, helper, def);

    let resolve;
    const promise = new Promise((r) => (resolve = r));
    const isReduced = reduced ?? this.settings.animate === false;
    const inst = {
      def,
      session,
      speed,
      reduced: isReduced,
      t: isReduced ? 0 : Math.max(0, t),
      prevT: 0,
      end: isReduced ? (def.reduced?.hold ?? 1.2) : def.duration,
      inkT: 0,
      exit: 0,
      aborting: false,
      done: false,
      resolve,
      promise,
    };
    inst.prevT = inst.t;
    this._prepare(inst, prev);
    this.current = inst;
    this._emit(inst, { phase: 'start' });
    this._draw(inst);
    return promise;
  }

  /** Send the hands home from wherever they are (ABORT s); the promise resolves 'interrupted'. */
  stop() {
    const inst = this.current;
    if (!inst || inst.aborting) return;
    this._end(inst, 'interrupted');
    if (inst.reduced) {
      this._handBack(inst);
      return;
    }
    this._abort(inst);
  }

  /** Put the clock at t (s); with timeScale 0, frames can be captured exactly. */
  seek(t) {
    const inst = this.current;
    if (!inst) return;
    inst.t = inst.prevT = Math.min(inst.end, Math.max(0, t));
    this._draw(inst);
  }

  /** Per frame (an app updater): advance, fire events, write both rigs, draw; hand back at the end. */
  update(dt) {
    const inst = this.current;
    if (!inst) return;
    const step = dt * this.timeScale * inst.speed;
    inst.prevT = inst.t;
    inst.t = Math.min(inst.end, inst.t + step);
    if (step > 0 && !inst.aborting && !inst.reduced) this._fireEvents(inst);
    if (step > 0 && inst.reduced && inst.prevT === 0) for (const e of inst.def.events ?? []) this._emit(inst, { phase: 'event', type: e.type, t: e.t });
    if (inst.t >= inst.end && step > 0) {
      this._end(inst, 'completed');
      this._handBack(inst);
      return;
    }
    // A reduced-motion still is drawn once; a frozen clock (timeScale 0) draws on seek().
    if ((step > 0 && !(inst.reduced && inst.drawn)) || inst.t >= inst.end) this._draw(inst);
  }

  dispose() {
    if (this.current) {
      this._end(this.current, 'interrupted');
      this._handBack(this.current);
    }
    this._removeUpdater?.();
    this._offSettings?.();
    window.removeEventListener('resize', this._resize);
    this._offResize?.();
    this.stage?.dispose();
  }

  // ── setup ──────────────────────────────────────────────────────────────────────────────────

  /**
   * Lend both rigs to the stage. Before that: the helping hand is switched on if it was off, a line
   * it was saying stops; the cursor takes the 'duet' context (own mode, from what it showed).
   * Returns what the hand-back needs: who was shown, the cursor's pose and pinned marker after.
   */
  _lend(cursor, helper, def) {
    // Your other hand (two-handed mode) shows whatever the switch says; its rig takes what it draws.
    const helperWasOff = this.settings.helper === false && !helper.twinning;
    if (helperWasOff) this.app.setSetting('helper', true);
    // A swap of hands turning now ends at once: each hand starts as the hand it is.
    cursor.finishFlip();
    helper.finishFlip();
    helper.materialize?.();
    const session = {
      helperWasOff,
      cursorShown: cursor.visible,
      helperShown: helper.visible && !!helper.position,
      /** What each sprite showed, read before it is lent: its state, size, light, ink, its anchor's client px. */
      before: new Map(),
    };
    // The helper as drawn now, before prepareDuet() ends its line and its talking size.
    session.before.set(helper, this._snapshot(helper, def.left, session.helperShown, cursor));
    helper.prepareDuet();
    cursor.setContext('duet', { hotspot: cursor.marker ?? null });
    this._dropPassing(cursor);
    session.cursorHome = cursor.poseController.pose;
    session.cursorPinned = cursor.marker ?? cursor.poseController.hotspot ?? 'index_tip';
    session.before.set(cursor, this._snapshot(cursor, def.right, session.cursorShown, cursor));
    this.stage.add(cursor, session.before.get(cursor).light.clone());
    this.stage.add(helper, session.before.get(helper).light.clone());
    return session;
  }

  /** What `sprite` draws now: joints, facing, size (× the cursor's), key light, ink, its anchor's client px. */
  _snapshot(sprite, spec, shown, cursor) {
    const anchor = MARKERS[spec?.anchor] ? spec.anchor : 'palm_center';
    return {
      shown,
      quats: JOINTS.map((name) => sprite.rig.skeleton.offsets.get(name).clone()),
      facing: sprite.rig.object.quaternion.clone(),
      size: sprite.handSizePx / cursor.handSizePx,
      light: sprite.lightTurn.clone(),
      ink: sprite.motion.emotes.ink.root.visible ? sprite.motion.emotes.ink.fade : 0,
      anchor: shown ? sprite.clientOf(sprite.rig.getMarkerWorld(anchor, new THREE.Vector3())) : null,
    };
  }

  /**
   * The cursor's passing contexts (`once`: a click's tap) end with the duet's start and end: one
   * held under the duet would replay, stale, when the duet hands the cursor back.
   */
  _dropPassing(cursor) {
    for (const [source, ctx] of [...cursor.contexts]) if (ctx.once) cursor.setContext(source, null);
  }

  /** Tracks, meeting point, size curve and overlays of a new instance (from `prev`'s drawing, if any). */
  _prepare(inst, prev) {
    const { def, session } = inst;
    const { handCursor: cursor, helpingHand: helper } = this.app;
    const base = cursor.handSizePx / GRID_HEIGHT;
    const k = def.scale ?? DEFAULT_SCALE;
    inst.base = base;
    // You are the left hand: the mirror image of the duet (keys' x and the ink reflected).
    inst.mx = cursor.handedness === 'left' ? -1 : 1;

    const hands = [
      { side: 'right', sprite: cursor, spec: def.right },
      { side: 'left', sprite: helper, spec: def.left },
    ];
    for (const hand of hands) {
      hand.anchor = MARKERS[hand.spec.anchor] ? hand.spec.anchor : 'palm_center';
      hand.keys = this._keys(hand.spec, def, inst.mx);
    }
    // Meeting point: our hand's first key lands where its anchor is drawn now (the cursor barely
    // moves); without a hand cursor, at the pointer; with no pointer (touch), a free spot of the
    // stage beside the main model. Then inside the window.
    const right = hands[0];
    const first = right.keys[0];
    const s1 = base * k;
    let anchorNow = null;
    if (prev) anchorNow = this.stage.clientOf(cursor.rig.getMarkerWorld(right.anchor, _w));
    else anchorNow = session.before.get(cursor).anchor;
    inst.hands = hands;
    inst.free = false;
    if (prev?.free && !cursor.pointer) inst.free = true;
    else if (anchorNow) inst.origin = this._fitOrigin({ x: anchorNow.x - first.at[0] * s1, y: anchorNow.y + first.at[1] * s1 }, hands, s1);
    else if (cursor.pointer) inst.origin = this._fitOrigin({ x: cursor.pointer.x - first.at[0] * s1, y: cursor.pointer.y + first.at[1] * s1 }, hands, s1);
    else inst.free = true;
    if (inst.free) inst.origin = this._freeOrigin(hands, s1, inst.mx);

    // Size: grows to k with the way in, back to 1 with the way home.
    const tIn = Math.max(1e-3, Math.min(...hands.map((h) => h.keys[0].t)));
    const tOut = Math.min(def.duration - 1e-3, Math.max(...hands.map((h) => h.keys[h.keys.length - 1].t + (h.keys[h.keys.length - 1].hold ?? 0))));
    const fromK = prev ? prev.stageScale / prev.base : 1;
    inst.scaleAt = (t) => {
      if (inst.reduced) return k;
      if (t <= tIn) return fromK + (k - fromK) * smoothstep(t / tIn);
      if (t >= tOut) return k + (1 - k) * smoothstep((t - tOut) / (def.duration - tOut));
      return k;
    };

    // Each hand's stops: where it starts (its sprite's drawing, the previous duet's, or a pop-in at
    // its first key), the keys, and home (live).
    for (const hand of hands) {
      const home = this._home(hand, session, def);
      const from = prev ? this._fromStage(hand, prev) : this._fromSprite(hand, session);
      hand.home = home;
      hand.stops = [from, ...hand.keys.map((key) => this._stop(key)), home.stop];
      if (home.stop) home.stop.t = def.duration;
      for (let i = 1; i < hand.stops.length; i++) {
        const a = hand.stops[i - 1];
        const b = hand.stops[i];
        align(b.facing, a.facing);
        for (let j = 0; j < N; j++) align(b.quats[j], a.quats[j]);
      }
      hand.current = { quats: JOINTS.map(() => new THREE.Quaternion()), facing: new THREE.Quaternion(), x: 0, y: 0, z: 0, size: 1, light: new THREE.Quaternion() };
    }

    // Ink overlays, anchored around the meeting point.
    inst.overlays = [];
    for (const spec of def.overlays ?? []) {
      const type = DUET_OVERLAYS[spec.type];
      if (!type) {
        console.warn(`Duet "${def.id}": unknown overlay type "${spec.type}"`);
        continue;
      }
      const at = spec.at ?? [0, 0, 0];
      const anchorAt = () => new THREE.Vector3(at[0], at[1], at[2] ?? 0);
      const prep = type.prepare ? type.prepare(spec, { anchorAt, inst: { side: 1, mirror: 1 }, base: { position: ZERO } }) : {};
      inst.overlays.push({ spec, prep, type });
    }
  }

  /**
   * The hand's keys, compiled: full handshapes (quats), facings and positions, inherited forward;
   * `mx` −1 reflects every `at` across the meeting point's vertical (the rigs mirror themselves).
   */
  _keys(spec, def, mx = 1) {
    const keys = [...(spec?.keys ?? [])].sort((a, b) => a.t - b.t);
    if (!keys.length) throw new Error(`Duet "${def.id}": a hand has no keys`);
    const out = [];
    let angles = null;
    let root = null;
    let at = null;
    for (const key of keys) {
      if (key.shape) angles = { ...this._shape(key.shape, def) };
      if (key.joints) angles = { ...(angles ?? {}), ...key.joints };
      if (key.root) root = key.root;
      if (key.at) at = key.at;
      if (!angles || !root || !at) throw new Error(`Duet "${def.id}": the first key needs shape, root and at`);
      const k = { t: key.t, ease: key.ease ?? 'sine', hold: key.hold ?? 0, angles, root, at: [mx * at[0], at[1], at[2] ?? 0], size: key.size ?? 1 };
      out.push(k);
    }
    return out;
  }

  _shape(shape, def) {
    if (typeof shape === 'string') {
      const pose = this.app.getPose?.(shape);
      if (!pose) throw new Error(`Duet "${def.id}": unknown pose "${shape}"`);
      return pose.joints ?? {};
    }
    return shape.joints && !Array.isArray(shape.joints) ? shape.joints : shape;
  }

  /** A key as a stop (and its hold, as a second one): quats, facing, `at` (u), size. */
  _stop(key) {
    const quats = JOINTS.map((name) => anglesToQuaternion(key.angles[name] ?? [0, 0, 0], new THREE.Quaternion()));
    return { t: key.t, ease: easing(key.ease), hold: key.hold, quats, facing: facingToQuaternion(key.root), at: key.at, size: key.size };
  }

  /**
   * Where the hand starts: as its sprite drew it (its anchor's client px, fixed), or, hidden, popping
   * in at its first key. Its key light eases from the sprite's to the front's over the way in.
   */
  _fromSprite(hand, session) {
    const before = session.before.get(hand.sprite);
    if (!before.shown || !before.anchor) {
      const stop = this._stop(hand.keys[0]);
      return { ...stop, t: 0, ease: easing('linear'), hold: 0, size: POP, light: IDENTITY };
    }
    hand.inkFade = before.ink;
    return {
      t: 0,
      ease: easing('linear'),
      quats: before.quats.map((q) => q.clone()),
      facing: before.facing.clone(),
      client: { ...before.anchor },
      size: before.size ?? 1, // the helper grown while it talked eases back with the way in
      light: before.light.clone(),
    };
  }

  /** Where the hand starts when a duet follows another: as the stage draws it now. */
  _fromStage(hand, prev) {
    const rig = hand.sprite.rig;
    const was = prev.hands.find((h) => h.sprite === hand.sprite);
    return {
      t: 0,
      ease: easing('linear'),
      quats: JOINTS.map((name) => rig.skeleton.offsets.get(name).clone()),
      facing: rig.object.quaternion.clone(),
      client: this.stage.clientOf(rig.getMarkerWorld(hand.anchor, _w)),
      size: was?.current.size ?? 1,
      light: IDENTITY,
    };
  }

  /**
   * Home: what the hand's sprite shows once it is back. The helper: its idle pose, its followed
   * point (the back of the hand) at its follow goal; the cursor: the pose it had, its pinned marker
   * on its pin (the pointer; beside it in two-handed mode). Both read live each frame. Your other
   * hand (two-handed mode): the cursor's pose (its holder mirrors it), its pinned marker on its pin.
   * `offset`: anchor − pinned point in that pose (u).
   */
  _home(hand, session, def) {
    const { sprite } = hand;
    const isCursor = hand.side === 'right';
    const twin = !isCursor && !!sprite.twinning;
    const pose = isCursor || twin ? session.cursorHome : HELPER_IDLE;
    const pinned = isCursor || twin ? session.cursorPinned : HELPER_IDLE.hotspot;
    // The helping hand ends leaning as it leant before (its attention layer, frozen meanwhile).
    const turn = isCursor || twin ? null : (sprite.attention?.quaternion?.(new THREE.Quaternion()) ?? null);
    const measured = this._measure(sprite, pose, hand.anchor, pinned, turn);
    const hidden = isCursor ? !session.cursorShown : session.helperWasOff || !session.helperShown;
    const stop = {
      t: 0,
      ease: easing(def.out ?? 'cubicInOut'),
      quats: measured.quats,
      facing: measured.facing,
      live: true,
      size: hidden ? POP : 1,
    };
    const pin = () => {
      if (isCursor) return sprite.pin ?? null;
      return sprite.followGoal?.() ?? sprite.position ?? null;
    };
    return { stop, pose, pinned, offset: measured.offset, pin, hidden };
  }

  /**
   * `pose` on the sprite's rig, measured: its quats and facing (turned about the wrist by `turn`, a
   * layer's lean, if given), and anchor − pinned point in world u at size 1 (the holder's mirror
   * applied), the pinned point taken before the turn (the sprite pins the base pose's point, as
   * MotionLayers floats it). The rig and holder are put back as they were.
   */
  _measure(sprite, pose, anchor, pinned, turn = null) {
    const rig = sprite.rig;
    const holder = sprite.holder;
    const saved = {
      quats: JOINTS.map((name) => rig.skeleton.offsets.get(name).clone()),
      facing: rig.object.quaternion.clone(),
      position: rig.object.position.clone(),
      scale: holder.scale.clone(),
    };
    holder.scale.set(sprite.handedness === 'left' ? -1 : 1, 1, 1);
    holder.updateMatrixWorld(true);
    rig.applyPose(pose);
    const pin = rig.getMarkerWorld(pinned, new THREE.Vector3());
    if (turn) {
      rig.setFacing(rig.object.quaternion.clone().premultiply(turn));
      rig.update();
    }
    const quats = JOINTS.map((name) => rig.skeleton.offsets.get(name).clone());
    const facing = rig.object.quaternion.clone();
    const offset = rig.getMarkerWorld(anchor, new THREE.Vector3()).sub(pin);
    JOINTS.forEach((name, i) => rig.skeleton.setJointQuaternion(name, saved.quats[i]));
    rig.setFacing(saved.facing);
    rig.object.position.copy(saved.position);
    holder.scale.copy(saved.scale);
    holder.updateMatrixWorld(true);
    rig.update();
    return { quats, facing, offset };
  }

  /** The duet's room around the meeting point (CSS px at s px/u): every key's anchor ± a hand. */
  _extent(hands, s) {
    const e = { left: 0, right: 0, top: 0, bottom: 0 };
    for (const hand of hands) {
      for (const key of hand.keys) {
        e.left = Math.max(e.left, (HAND_REACH - key.at[0]) * s);
        e.right = Math.max(e.right, (key.at[0] + HAND_REACH) * s);
        e.top = Math.max(e.top, (key.at[1] + HAND_REACH) * s);
        e.bottom = Math.max(e.bottom, (HAND_REACH - key.at[1]) * s);
      }
    }
    return e;
  }

  /**
   * The meeting point moved so the whole duet stays inside `bounds` (client px; default the window,
   * EDGE px in), on the device pixel grid.
   */
  _fitOrigin(m, hands, s, bounds = { x0: EDGE, y0: EDGE, x1: window.innerWidth - EDGE, y1: window.innerHeight - EDGE }) {
    const e = this._extent(hands, s);
    const fit = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
    const ratio = window.devicePixelRatio || 1;
    const x = fit(m.x, bounds.x0 + e.left, bounds.x1 - e.right);
    const y = fit(m.y, bounds.y0 + e.top, bounds.y1 - e.bottom);
    return { x: Math.round(x * ratio) / ratio, y: Math.round(y * ratio) / ratio };
  }

  /**
   * With no pointer to meet at (touch): a spot of the stage where the duet reads — clear of the main
   * model (white on white over its glove), else where it covers least of it: below it, above, beside
   * it, or in the stage's lower corners (where the helper talks from), inside the stage's visible part.
   * A mirrored duet (`mx` −1) prefers the other side first.
   */
  _freeOrigin(hands, s, mx = 1) {
    const e = this._extent(hands, s);
    const w = e.left + e.right;
    const h = e.top + e.bottom;
    const win = { x0: EDGE, y0: EDGE, x1: window.innerWidth - EDGE, y1: window.innerHeight - EDGE };
    const r = this.app.container?.getBoundingClientRect();
    let view = r ? { x0: Math.max(win.x0, r.left), y0: Math.max(win.y0, r.top), x1: Math.min(win.x1, r.right), y1: Math.min(win.y1, r.bottom) } : win;
    if (view.x1 - view.x0 < w || view.y1 - view.y0 < h) view = win; // the stage scrolled away, or too small
    const main = this._mainBox();
    const corner = (right) => ({ x: right ? view.x1 - FREE_GAP - w : view.x0 + FREE_GAP, y: view.y1 - FREE_GAP - h });
    if (!main) return this._fitOrigin({ x: corner(false).x + e.left, y: corner(false).y + e.top }, hands, s, view);
    const m = { x0: main.x0 - FREE_GAP, y0: main.y0 - FREE_GAP, x1: main.x1 + FREE_GAP, y1: main.y1 + FREE_GAP };
    const cx = (m.x0 + m.x1) / 2;
    const cy = (m.y0 + m.y1) / 2;
    // Top-left corners of the duet's box, in order of preference.
    const beside = [
      { x: m.x1, y: cy - h / 2 },
      { x: m.x0 - w, y: cy - h / 2 },
    ];
    const corners = [corner(false), corner(true)];
    if (mx < 0) {
      beside.reverse();
      corners.reverse();
    }
    const spots = [{ x: cx - w / 2, y: m.y1 }, { x: cx - w / 2, y: m.y0 - h }, ...beside, ...corners];
    let best = null;
    for (const spot of spots) {
      const origin = this._fitOrigin({ x: spot.x + e.left, y: spot.y + e.top }, hands, s, view);
      const ox = Math.max(0, Math.min(origin.x + e.right, main.x1) - Math.max(origin.x - e.left, main.x0));
      const oy = Math.max(0, Math.min(origin.y + e.bottom, main.y1) - Math.max(origin.y - e.top, main.y0));
      const cover = ox * oy;
      if (!best || cover < best.cover - 1) best = { origin, cover };
    }
    return best.origin;
  }

  /** The main model's box on the page (client px): its posed surface's box through the main camera; null if none. */
  _mainBox() {
    const { rig, camera, renderer } = this.app;
    if (!rig?.computeWorldBox || !camera || !renderer?.domElement) return null;
    const box = rig.computeWorldBox(new THREE.Box3());
    if (box.isEmpty()) return null;
    const r = renderer.domElement.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    camera.updateMatrixWorld();
    const out = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (let i = 0; i < 8; i++) {
      _w.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
      const x = r.left + ((_w.x + 1) / 2) * r.width;
      const y = r.top + ((1 - _w.y) / 2) * r.height;
      out.x0 = Math.min(out.x0, x);
      out.x1 = Math.max(out.x1, x);
      out.y0 = Math.min(out.y0, y);
      out.y1 = Math.max(out.y1, y);
    }
    return out;
  }

  /** The window was resized: the playing duet's meeting point is placed again, inside the new window. */
  _onResize() {
    const inst = this.current;
    if (!inst) return;
    const s1 = inst.base * (inst.def.scale ?? DEFAULT_SCALE);
    inst.origin = inst.free ? this._freeOrigin(inst.hands, s1, inst.mx) : this._fitOrigin(inst.origin, inst.hands, s1);
    this._draw(inst);
  }

  // ── per frame ──────────────────────────────────────────────────────────────────────────────

  /** Write both rigs at the instance's time, the ink, and draw the stage. */
  _draw(inst) {
    const stage = this.stage;
    const t = inst.reduced ? inst.def.poster : inst.t;
    const s = inst.base * inst.scaleAt(inst.reduced ? inst.def.poster : inst.t);
    inst.stageScale = s;
    stage.origin = inst.origin;
    stage.scale = s;
    for (const hand of inst.hands) {
      this._evaluate(inst, hand, t, s);
      this._write(hand, s);
      stage.lights.get(hand.sprite)?.copy(hand.current.light);
      // What the sprite's own layers drew before the duet (a tap's ticks) fades out.
      const ink = hand.sprite.motion.emotes.ink;
      if (ink.root.visible) {
        if (!hand.inkFade || inst.reduced || inst.t >= INK_OUT) {
          ink.fade = 1;
          ink.clear();
        } else ink.fade = hand.inkFade * (1 - smoothstep(inst.t / INK_OUT));
      }
    }
    // The duet's own ink, on the overlay clock (frozen while going home, erasing meanwhile).
    if (!inst.aborting) inst.inkT = t;
    const ink = stage.ink;
    ink.begin();
    const r = Math.max(0.5, Number(this.settings.strokeWidth) || 6) / 2;
    for (const { spec, prep, type } of inst.overlays) type.draw(spec, prep, inst.inkT, ink, { r, exit: inst.exit, still: inst.reduced, origin: ZERO });
    ink.normal.set(0, 0, 1);
    ink.end(stage.inkHost);
    if (inst.mx < 0) {
      // The mirrored duet's marks, reflected across the meeting point's vertical with the hands.
      ink.root.matrix.premultiply(FLIP_X);
      ink.root.updateMatrixWorld(true);
    }
    if (inst.aborting) inst.exit = smoothstep(inst.t / inst.end);
    stage.draw();
    inst.drawn = true;
  }

  /** hand.current at time t: the stops around t blended by the arriving stop's ease. */
  _evaluate(inst, hand, t, s) {
    const stops = hand.stops;
    let i = 0;
    while (i < stops.length - 2 && this._stopEnd(stops[i + 1]) <= t) i++;
    // Inside a hold: the stop itself.
    const a = stops[i];
    const b = stops[i + 1];
    const t0 = this._stopEnd(a);
    const span = b.t - t0;
    const u = t <= t0 ? 0 : span > 1e-9 ? clamp01((t - t0) / span) : 1;
    const e = t >= b.t ? 1 : b.ease(u);
    const cur = hand.current;
    for (let j = 0; j < N; j++) cur.quats[j].slerpQuaternions(a.quats[j], b.quats[j], e);
    cur.facing.slerpQuaternions(a.facing, b.facing, e);
    const pa = this._clientOffset(inst, hand, a, s);
    const pb = this._clientOffset(inst, hand, b, s);
    cur.x = pa.x + (pb.x - pa.x) * e;
    cur.y = pa.y + (pb.y - pa.y) * e;
    cur.z = pa.z + (pb.z - pa.z) * e;
    cur.size = a.size + (b.size - a.size) * clamp01(e);
    // Key light: from the sprite's to the front's over the first stretch.
    const light = stops[0].light ?? IDENTITY;
    const k1 = stops[1].t > 0 ? smoothstep(t / stops[1].t) : 1;
    cur.light.slerpQuaternions(light, IDENTITY, k1);
  }

  _stopEnd(stop) {
    return stop.t + (stop.hold ?? 0);
  }

  /** A stop's anchor relative to the meeting point: client px (x right, y down) and z (u). */
  _clientOffset(inst, hand, stop, s) {
    if (stop.at) return { x: stop.at[0] * s, y: -stop.at[1] * s, z: stop.at[2] ?? 0 };
    if (stop.client) return { x: stop.client.x - inst.origin.x, y: stop.client.y - inst.origin.y, z: 0 };
    // Home (live): the pinned point where the sprite will pin it, plus the anchor's offset in that pose.
    const pin = hand.home.pin() ?? { x: inst.origin.x, y: inst.origin.y };
    const off = hand.home.offset;
    return { x: pin.x - inst.origin.x + off.x * s, y: pin.y - inst.origin.y - off.y * s, z: 0 };
  }

  /** hand.current on its rig: joints, facing, size (the holder), then the anchor moved onto its point. */
  _write(hand, s) {
    const { sprite, current: cur } = hand;
    const rig = sprite.rig;
    for (let j = 0; j < N; j++) rig.skeleton.setJointQuaternion(JOINTS[j], cur.quats[j]);
    rig.setFacing(cur.facing);
    const size = Math.max(0.05, cur.size);
    sprite.holder.scale.set((sprite.handedness === 'left' ? -1 : 1) * size, size, size);
    sprite.holder.updateMatrixWorld(true);
    rig.update();
    // Move the rig (holder space) so the anchor lands on its point (world u).
    rig.getMarkerWorld(hand.anchor, _w);
    _d.set(cur.x / s, -cur.y / s, cur.z).sub(_w);
    _m4.copy(sprite.holder.matrixWorld).invert();
    _d.applyMatrix3(_m3.setFromMatrix4(_m4));
    rig.object.position.add(_d);
    rig.object.updateMatrixWorld(true);
  }

  // ── endings ────────────────────────────────────────────────────────────────────────────────

  /**
   * Interrupted: from what is drawn now, both hands go home over ABORT s (the stage keeps drawing),
   * the size back to the sprites', the ink erasing.
   */
  _abort(inst) {
    const s = inst.stageScale ?? inst.base;
    for (const hand of inst.hands) {
      const rig = hand.sprite.rig;
      const from = {
        t: 0,
        ease: easing('linear'),
        quats: hand.current.quats.map((q) => q.clone()),
        facing: hand.current.facing.clone(),
        client: this.stage.clientOf(rig.getMarkerWorld(hand.anchor, _w)),
        size: hand.current.size,
        light: IDENTITY,
      };
      const home = { ...hand.home.stop, t: ABORT, ease: easing('cubicInOut') };
      align(home.facing, from.facing);
      for (let j = 0; j < N; j++) align(home.quats[j], from.quats[j]);
      hand.stops = [from, home];
    }
    const fromK = s / inst.base;
    inst.scaleAt = (t) => fromK + (1 - fromK) * smoothstep(t / ABORT);
    inst.aborting = true;
    inst.reduced = false;
    inst.t = inst.prevT = 0;
    inst.end = ABORT;
    inst.exit = 0;
  }

  /**
   * The rigs go back to their sprites, each set to the state the duet ended on: the helping hand
   * follows again from where it was drawn, the cursor's duet context clears. The helping hand goes
   * back off if it was switched on for the duet.
   */
  _handBack(inst) {
    if (this.current === inst) this.current = null;
    const stage = this.stage;
    const { handCursor: cursor, helpingHand: helper } = this.app;
    const session = inst.session;
    // Where each pinned point is drawn now (client px), before the holders go back. The reduced-
    // motion poster cuts back instead: the cursor on the pointer, the helper where it heads. A helper
    // that was hidden before (switched off, or no pointer seen yet: touch) popped out and stays
    // unplaced, so it does not reappear where the duet left it.
    const cut = inst.reduced;
    const helperHidden = session.helperWasOff || !session.helperShown;
    const cursorAt = cut ? null : stage.clientOf(cursor.rig.getMarkerWorld(session.cursorPinned, _w));
    const helperAt = helperHidden
      ? null
      : cut
        ? (helper.followGoal() ?? helper.position)
        : stage.clientOf(helper.rig.getMarkerWorld(HELPER_IDLE.hotspot, _w));
    stage.releaseAll();

    // The cursor: its pose from before, its own layers cleared, the pinned point gliding onto the
    // pointer from where it was drawn; then the context underneath shows again (not a click's tap
    // from during the duet: it is over).
    this._dropPassing(cursor);
    cursor.motion.emotes.clear();
    cursor.motion.emotes.ink.fade = 1;
    cursor.motion.emotes.ink.clear();
    cursor.settings.ragdoll = false;
    if (session.cursorHome) cursor.poseController.setPose(session.cursorHome, { animate: false });
    cursor.lightTurn.copy(IDENTITY);
    cursor.glidePinFrom(cursorAt ?? cursor.pin); // from its pin itself: no glide (and none left over)
    // The helping hand: idle, following again from where it was drawn.
    helper.resumeAfterDuet(helperAt);
    if (session.helperWasOff) this.app.setSetting('helper', false);
    cursor.setContext('duet', null);
    this.app.requestRender?.();
  }

  /** Resolve and announce the end once ('completed' | 'interrupted'). */
  _end(inst, result) {
    if (inst.done) return;
    inst.done = true;
    this._emit(inst, { phase: 'end', result });
    inst.resolve(result);
  }

  _fireEvents(inst) {
    for (const event of inst.def.events ?? []) {
      if (event.t > inst.prevT && event.t <= inst.t) this._emit(inst, { phase: 'event', type: event.type, t: event.t });
    }
  }

  _emit(inst, detail) {
    try {
      this.onEvent?.({ id: inst.def.id, ...detail });
    } catch (error) {
      console.error(error);
    }
  }
}
