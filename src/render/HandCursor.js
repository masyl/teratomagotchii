import * as THREE from 'three';
import { JOINTS } from '../rig/spec.js';
import { facingToQuaternion, quaternionToAngles, quaternionToFacing } from '../rig/skeleton.js';
import { InkBatch } from '../anim/ink.js';
import { HandSprite, reflectionAcross, withRootMatrix } from './HandSprite.js';

/**
 * Cursor contexts by priority: the highest one set decides what the cursor shows; with none set it
 * mirrors the main model. A source not listed here passes its own `priority`.
 */
export const CONTEXT_PRIORITY = { duet: 60, ragdoll: 50, drag: 40, tap: 30, select: 20, control: 10, limp: 5 };
/** The fields that make two contexts of one source the same (setting it again changes nothing). */
const CONTEXT_FIELDS = ['pose', 'hotspot', 'emote', 'once', 'ragdoll', 'replay'];
/**
 * A context's pose names what the hand shows on screen, as a right hand does it. A left hand shows
 * the mirror image of a pose, so for these it shows the partner instead: Point left on a left hand
 * is Point right mirrored, still pointing left (the select rule's sides hold for either hand).
 */
export const MIRROR_POSES = { 'point-left': 'point-right', 'point-right': 'point-left' };
/**
 * Two poses whose facings are this close to a half turn about the vertical apart (degrees; Point
 * left is Point right turned round, within 3°) swap unseen while a swap of hands has the hand edge-on.
 */
const HALF_TURN_SLACK = 15;

const smootherstep = (u) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * v * (v * (v * 6 - 15) + 10);
};

const _turn = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _t = new THREE.Matrix4();
const _n = new THREE.Vector3();
const _reflection = new THREE.Matrix4();
const FLIP_X = new THREE.Matrix4().makeScale(-1, 1, 1);
const HALF_TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

/**
 * Client (x, y) CSS px kept inside the viewport: at most its last device pixel row and column (on
 * the device pixel grid, so the hand waiting at the edge needs no sub-pixel redraw).
 */
function insideViewport(x, y) {
  const ratio = window.devicePixelRatio || 1;
  const maxX = Math.max(0, Math.round(window.innerWidth * ratio) - 1) / ratio;
  const maxY = Math.max(0, Math.round(window.innerHeight * ratio) - 1) / ratio;
  return [Math.min(Math.max(x, 0), maxX), Math.min(Math.max(y, 0), maxY)];
}

/** A pose holding a drawn state exactly: facing and joint quaternions decoded to angles. */
export function snapshotPose(facing, offsets, hotspot) {
  const joints = {};
  for (const name of JOINTS) joints[name] = quaternionToAngles(offsets.get(name), [0, 0, 0]);
  return { id: 'cursor-snapshot', label: 'Cursor', hotspot, root: quaternionToFacing(facing, [0, 0, 0]), joints };
}

/**
 * The hand cursor: your hand, a HandSprite pinned on the mouse, over the whole page: a right hand,
 * or a left one when you are left-handed (settings.dominant; setHandedness() swaps it, still doing
 * what it did). The system cursor is hidden everywhere while it shows (the `bb-hand-cursor` class on
 * <html>); when the pointer leaves the window the hand stays where it last was (at the window's edge
 * after a drag that left it: the pin never leaves the viewport); touch input never shows it.
 *
 *   const cursor = new HandCursor({ scene, rig, poseController, camera, settings, material, getPose });
 *   cursor.render();                                   // after every main frame
 *   cursor.setContext('control', { pose: 'pointer' }); // what the cursor shows over a control…
 *   cursor.setContext('control', null);                // …and back to the main model
 *
 * Two modes:
 *   'mirror'  the main model as the main camera sees it: the same scene's rig and ink overlays drawn
 *             again (pose, transitions, facing, emotes, ragdoll), the main hotspot under the pointer.
 *             A left-handed cursor draws it reflected across the view's vertical through the hotspot
 *             (the main model is a right hand): its left hand, every winding, normal, line and mark
 *             mirrored by three, lit by the same light, so a take-over into the own (mirrored) rig is
 *             seamless as ever.
 *   'own'     the sprite's own rig, from the front, in its own pose with its own emotes and ragdoll
 *             (HandSprite: setPose, setMarker, playEmote, ragdoll); its pinned point under the pointer.
 * takeOver() starts the own rig from the main model's drawn state (seen from the main camera, the
 * key light turned to match, its ink overlays carried over and fading out: `motion`, the main
 * MotionLayers) and glides the pinned point and the light to the own view's, so the
 * next setPose() transitions from exactly what was on screen. release() ('returning') blends the own
 * rig into the main model's live state, pin and light included, then hands over to mirror. Both last
 * settings.transition (instant without animation): a switch never jumps.
 *
 * Contexts drive the modes: setContext(source, ctx | null). The highest-priority context set wins
 * (CONTEXT_PRIORITY by source, or ctx.priority; the latest set wins a tie) and is shown in own mode;
 * none set: release(). A context's fields:
 *   pose     pose id or object to go to; omitted keeps the pose shown when it takes over. Named as
 *            a right hand shows it: a left-handed cursor shows the MIRROR_POSES partner of one that
 *            has one, so it points the same way on screen
 *   hotspot  marker pinned under the pointer instead of the pose's hotspot (the hand glides to it)
 *   emote    emote id played when the context takes over (emoteOptions: EmoteController.play options)
 *   once     with `emote`: the context clears itself when the emote ends (a tap)
 *   ragdoll  true: the cursor's own hand goes limp while the context wins (it beats `emote`)
 *   replay   any value: set again with another one, the context counts as new (its emote replays:
 *            a second tap)
 * Setting a source again with the same fields changes nothing (no restarted transition or emote).
 *
 * Two-handed mode (src/anim/TwoHands.js) uses two hooks: `place` puts the pin beside the pointer
 * instead of on it (your hand on its side of the crosshair), and `contextMap` shows each context as
 * that hand does it, aimed in at the crosshair (setContextMap re-applies the context shown).
 */
export class HandCursor extends HandSprite {
  constructor({ scene, rig, poseController, camera, settings, material, getPose, motion = null, handedness = 'right' }) {
    super({ settings, material, getPose, handedness, className: 'bb-hand-cursor-layer' });
    /** The main model the cursor mirrors. */
    this.main = { scene, rig, poseController, camera };
    /** 'mirror' | 'own' | 'returning' (see the class comment). */
    this.mode = 'mirror';
    /** source → context, as set; `context` is the one shown (null: the main model). */
    this.contexts = new Map();
    this.context = null;
    this._seq = 0;
    /**
     * The main scene's rig seen with the main camera's orientation, its hotspot pinned; reflected
     * (`reflect`) for a left hand: see _draw.
     */
    const cursor = this;
    this.mirrorView = {
      scene,
      rig,
      orientation: camera.quaternion,
      light: null,
      pin: (target) => (this._reflectAt ? target.copy(this._reflectAt) : poseController.getHotspotWorld(target)),
      get reflect() {
        return cursor.mirrored;
      },
    };
    /** The hotspot a reflected mirror draw is pinned at (the reflection's fixed point), or null. */
    this._reflectAt = null;
    this._reflectPoint = new THREE.Vector3();
    this._return = null;
    this._returnPin = new THREE.Vector3();
    /**
     * The main view's emote ink (motion: the main MotionLayers), carried into the own view across a
     * switch: it fades out after a take-over and in during the return, so marks never pop.
     */
    this.main.ink = motion?.emotes?.ink ?? null;
    this._carried = new InkBatch(this.scene);
    this._carry = null;

    /**
     * The pointer (client CSS px, kept inside the viewport), or null before a mouse was seen and
     * after a touch. The pin is on it, unless `place` puts it elsewhere.
     */
    this.pointer = null;
    /** fn(pointer) → { x, y }: where the pin goes for a pointer (two-handed mode), or null: on it. */
    this.place = null;
    /** fn(ctx) → the context as shown (two-handed mode), or null: as set. */
    this.contextMap = null;

    const onPointer = (event) => {
      if (event.pointerType === 'touch') this.setPointer(null);
      else this.setPointer(...insideViewport(event.clientX, event.clientY));
    };
    const onResize = () => {
      if (this.pointer) this.setPointer(...insideViewport(this.pointer.x, this.pointer.y));
    };
    this._listeners = ['pointerover', 'pointermove', 'pointerdown', 'pointerup'].map((type) => [type, onPointer]);
    this._listeners.push(['resize', onResize]);
    // Captured on the window: every move anywhere on the page, whatever stops its propagation. With no
    // button held, leaving the window sends nothing here: the hand stays where it last was. While a
    // button is held (a drag), the browser goes on sending moves and the release from outside the
    // window: the pin is kept inside the viewport, so the hand waits at the edge until the pointer
    // comes back (a smaller window pulls it in too).
    for (const [type, fn] of this._listeners) window.addEventListener(type, fn, { capture: true, passive: true });
  }

  /** Shown: settings.handCursor on, a mouse or pen seen, and a working context. */
  get visible() {
    return this.settings.handCursor !== false && super.visible;
  }

  /** The pointer at client (x, y) CSS px (setPointer(null): none, as after a touch); the pin follows. */
  setPointer(x, y) {
    this.pointer = x == null ? null : { x, y };
    this.updatePin();
  }

  /** Pin the hand where it goes for the pointer now (`place` may have changed); nothing if it stays. */
  updatePin() {
    const p = this.pointer;
    const at = p && this.place ? this.place(p) : p;
    if (!at) {
      if (this.pin) this.setPin(null);
      return;
    }
    if (this.pin && this.pin.x === at.x && this.pin.y === at.y) return;
    this.setPin(at.x, at.y);
  }

  /**
   * Show every context through `fn(ctx) → ctx` from now on (null: as set); the context shown is
   * applied again at once (its pose and pin, not its emote).
   */
  setContextMap(fn = null) {
    if (fn === this.contextMap) return;
    this.contextMap = fn;
    if (this.context) this._apply(this.context, { replay: false });
  }

  /** Where the hotspot is drawn right now, client CSS px (pin error = distance to `pin`, the pointer in one-hand mode). */
  drawnHotspot() {
    return this.drawnPin();
  }

  /** The main frame was drawn: in mirror mode, draw it again now (the own modes draw in frame()). */
  render() {
    if (this.mode === 'mirror') this._render();
  }

  /**
   * Set what `source` wants the cursor to show (see the class comment), or clear it with null. The
   * highest-priority context set is shown. Returns the cursor.
   */
  setContext(source, ctx = null) {
    const current = this.contexts.get(source);
    if (ctx) {
      const priority = ctx.priority ?? CONTEXT_PRIORITY[source] ?? 0;
      if (current && current.priority === priority && CONTEXT_FIELDS.every((key) => current[key] === ctx[key])) return this;
      this.contexts.set(source, { ...ctx, source, priority, seq: ++this._seq });
    } else if (current) this.contexts.delete(source);
    else return this;
    this._resolve();
    return this;
  }

  /** The context `source` set, or null. */
  getContext(source) {
    return this.contexts.get(source) ?? null;
  }

  update(dt) {
    // Mirroring, it draws with the main frame (render()); only a swap of hands moves it here.
    if (this.mode === 'mirror') return this._stepFlip(dt);
    if (this.mode === 'returning') {
      const flipped = this._stepFlip(dt);
      return this._stepReturn(dt) || flipped;
    }
    return super.update(dt);
  }

  /**
   * Own mode, from what is drawn now: the main model seen from the main camera (mirror), or the
   * returning blend. The own rig starts exactly there (pinned at the main's hotspot marker), its
   * layers empty; the drawn pin glides to the pinned point and the key light turns back to the
   * front's. No-op in own mode.
   */
  takeOver() {
    if (this.mode === 'own') return;
    const { rig, poseController } = this;
    let facing;
    let offsets;
    let hotspot;
    let light;
    let carried = this._carried.root.visible ? this._carried.fade : 0;
    const pin = new THREE.Vector3();
    if (this.mode === 'mirror') {
      const main = this.main;
      _turn.copy(main.camera.quaternion).invert(); // world → the main camera's frame (the own view)
      facing = _q.multiplyQuaternions(_turn, main.rig.object.quaternion);
      offsets = main.rig.skeleton.offsets;
      hotspot = main.poseController.hotspot ?? 'index_tip';
      light = _turn;
      carried = 1;
    } else {
      facing = _q.copy(rig.object.quaternion);
      offsets = rig.skeleton.offsets;
      hotspot = this._return.marker;
      light = this.lightTurn;
      // The drawn pin from the rig's origin: the snapshot below re-centres the rig, the picture must not move.
      pin.copy(this._returnPin).sub(rig.object.getWorldPosition(_w));
    }
    const pose = snapshotPose(facing, offsets, hotspot);
    light = light.clone();
    // The own layers start empty: what they drew is in the snapshot (their ink is dropped).
    this.motion.emotes.clear();
    this._clearInk();
    this.settings.ragdoll = false;
    this.motion.ragdoll.reset();
    this.marker = null;
    this._return = null;
    poseController.setPose(pose, { animate: false });
    if (this.mode === 'mirror') this._mainPinInOwn(pin);
    else pin.add(rig.object.getWorldPosition(_w));
    // The main view's ink as it is drawn now, fading out over the transition.
    const duration = this._duration();
    this._carry = duration > 0 && this._carryInk(carried) ? { t: 0, from: carried, duration } : null;
    if (!this._carry) this._carryInk(0);
    this.mode = 'own';
    this._glideFrom(pin, light);
  }

  /** Back to the main model: blend into it (returning), then mirror it. No-op unless in own mode. */
  release() {
    if (this.mode !== 'own') return;
    const duration = this._duration();
    if (duration <= 0 || !this.visible) {
      this._handOver();
      return;
    }
    const rig = this.rig;
    const marker = this.marker ?? this.poseController.hotspot;
    const drawn = this.ownView.pin(new THREE.Vector3(), true);
    this._return = {
      t: 0,
      duration,
      marker,
      facing: rig.object.quaternion.clone(),
      joints: JOINTS.map((name) => rig.skeleton.offsets.get(name).clone()),
      /** Drawn pin − marker when released: fades out over the return. */
      offset: drawn.sub(rig.getMarkerWorld(marker, _v)),
      light: this.lightTurn.clone(),
      /** The main's ink fades in from what is left of a take-over's carry. */
      carried: this._carry ? this._carried.fade : 0,
    };
    this._carry = null;
    // The own layers stop where they are (their state is in the blend's start); their ink, if any,
    // stays where it was drawn and fades out over the return.
    this.motion.emotes.clear();
    this._glide = null;
    this.pinOffset.set(0, 0, 0);
    this.mode = 'returning';
    this._stepReturn(0);
  }

  /** Lent to a duet: the main view's ink carried by a take-over goes (it would come back stale after). */
  joinDuet(stage) {
    this._carry = null;
    this._carryInk(0);
    super.joinDuet(stage);
  }

  dispose() {
    for (const [type, fn] of this._listeners) window.removeEventListener(type, fn, { capture: true });
    document.documentElement.classList.remove('bb-hand-cursor');
    this._carried.dispose();
    super.dispose();
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  _view() {
    return this.mode === 'mirror' ? this.mirrorView : this.ownView;
  }

  /**
   * A left-handed cursor mirroring the main model (a right hand) draws it reflected across the plane
   * through its hotspot that holds the main camera's up and view directions: the main scene's root
   * takes that reflection for this draw only (three flips the winding of the mirrored matrices,
   * normals and the outline follow, the ink mirrors with the hand), and the hotspot, its fixed point,
   * stays under the pointer. Lit by the same light, it is exactly the picture a take-over's own rig
   * (in its mirrored holder) starts from.
   */
  _draw(view) {
    if (view !== this.mirrorView || !this.mirrored) {
      super._draw(view);
      return;
    }
    const point = this.main.poseController.getHotspotWorld(this._reflectPoint);
    reflectionAcross(_n.set(1, 0, 0).applyQuaternion(this.main.camera.quaternion), point, _reflection);
    this._reflectAt = point;
    try {
      withRootMatrix(this.main.scene, _reflection, () => super._draw(view));
    } finally {
      this._reflectAt = null;
    }
  }

  /**
   * Edge-on in a swap of hands, the rig was just mirrored: the return's pin offset and the main's
   * carried ink (own-view world things) mirror with it, and a context pose with a mirror partner
   * (MIRROR_POSES) is swapped for it. True when that partner is the pose shown turned half round
   * about the vertical (Point left and right): swapped now, unseen edge-on, and the turn goes back
   * from the other side, so the hand keeps pointing where it pointed.
   */
  _onMirror() {
    if (this._return) this._return.offset.x = -this._return.offset.x;
    const carried = this._carried;
    if (carried.root.visible) {
      carried.root.matrix.premultiply(FLIP_X);
      carried.root.updateMatrixWorld(true);
      carried.normal.x = -carried.normal.x;
    }
    const ctx = this.context;
    if (this.mode !== 'own' || !ctx?.pose) return false;
    const pose = this._resolvePose(this._handed(ctx.pose));
    const pc = this.poseController;
    const shown = pc.pose;
    if (!pose || !shown || pose.id === shown.id) return false;
    const from = facingToQuaternion(shown.root ?? [0, 0, 0]);
    const to = facingToQuaternion(pose.root ?? [0, 0, 0]).premultiply(HALF_TURN);
    const posture = JSON.stringify(shown.joints ?? {}) === JSON.stringify(pose.joints ?? {});
    if (pc.isSettled && posture && THREE.MathUtils.radToDeg(from.angleTo(to)) < HALF_TURN_SLACK) {
      pc.setPose(pose, { animate: false });
      return true;
    }
    this.setPose(pose);
    return false;
  }

  /**
   * The pose a context names, for this hand as drawn now (a left hand: its MIRROR_POSES partner).
   * Through a context map (two-handed mode) poses are named as the right hand does them: each hand
   * shows the other's mirror image.
   */
  _handed(pose) {
    return this.mirrored && !this.contextMap && typeof pose === 'string' ? (MIRROR_POSES[pose] ?? pose) : pose;
  }

  _ownPin(target, withOffset) {
    if (this.mode === 'returning') return target.copy(this._returnPin);
    return super._ownPin(target, withOffset);
  }

  /** The glides, and the main's ink carried over by a take-over fading out. */
  _stepGlide(dt) {
    const moved = super._stepGlide(dt);
    const carry = this._carry;
    if (!carry) return moved;
    carry.t = Math.min(1, carry.t + dt / carry.duration);
    this._carried.fade = carry.from * (1 - smootherstep(carry.t));
    if (carry.t >= 1) {
      this._carry = null;
      this._carryInk(0);
    }
    return true;
  }

  /** Transition time of a switch (s): settings.transition, 0 without animation. */
  _duration() {
    return this.settings.animate === false ? 0 : Math.max(0, Number(this.settings.transition) || 0);
  }

  /**
   * Draw the main view's ink in the own view at opacity `fade`, where the main camera shows it
   * relative to the own rig (see _mainPinInOwn); empty when there is none or fade is 0. True if any.
   */
  _carryInk(fade) {
    const source = this.main.ink;
    const ink = this._carried;
    if (!source?.root.visible || fade <= 0) {
      if (ink.root.visible) ink.clear();
      ink.fade = 1;
      return false;
    }
    ink.copyFrom(source).end();
    ink.place(this._mainToOwn(_m));
    ink.normal.applyQuaternion(_turn).transformDirection(this.holder.matrixWorld);
    ink.fade = fade;
    return true;
  }

  /**
   * main world → own world, as if the own rig held the main's state seen from the main camera:
   * holder · T(P_own) · Q⁻¹ · T(−P_main) (the map of _mainPinInOwn). Leaves Q⁻¹ in _turn.
   */
  _mainToOwn(target) {
    const main = this.main;
    const p = main.rig.object.position;
    const o = this.rig.object.position;
    _turn.copy(main.camera.quaternion).invert();
    target.makeRotationFromQuaternion(_turn).multiply(_t.makeTranslation(-p.x, -p.y, -p.z));
    return target.premultiply(_t.makeTranslation(o.x, o.y, o.z)).premultiply(this.holder.matrixWorld);
  }

  _onShow(on) {
    // Lent to a duet, the hand is drawn on the duet stage: the system cursor stays hidden.
    const inDuet = !!this.duet && this.settings.handCursor !== false && !!this.pin;
    document.documentElement.classList.toggle('bb-hand-cursor', on || inDuet);
  }

  /** Show the winning context, or go back to the main model when none is left. */
  _resolve() {
    let best = null;
    for (const c of this.contexts.values()) {
      if (!best || c.priority > best.priority || (c.priority === best.priority && c.seq > best.seq)) best = c;
    }
    if (best === this.context) return;
    this.context = best;
    if (best) this._apply(best);
    else this.release();
  }

  /**
   * Context `ctx` on the own rig (as the context map shows it): taking over first if needed, then its
   * pose, pin, emote (unless `replay` is false: the same context applied again), ragdoll.
   */
  _apply(ctx, { replay = true } = {}) {
    const shown = this.contextMap?.(ctx) ?? ctx;
    this.takeOver();
    const pose = this._resolvePose(this._handed(shown.pose));
    if (pose) this.setPose(pose);
    this.setMarker(shown.hotspot ?? null);
    this.settings.ragdoll = false;
    if (shown.emote && replay) {
      const done = () => {
        if (ctx.once && this.contexts.get(ctx.source) === ctx) this.setContext(ctx.source, null);
      };
      this.playEmote(shown.emote, shown.emoteOptions).then(done, done);
    }
    if (shown.ragdoll) this.settings.ragdoll = true;
    this._stale = true;
  }

  /**
   * One frame of the return: the own rig blends from where it was released into the main model's
   * live state (seen from the main camera), the pin from its marker to the main's hotspot, the key
   * light to the main camera's. At the end, mirror.
   */
  _stepReturn(dt) {
    const r = this._return;
    const { rig, main } = this;
    r.t = r.duration > 0 ? Math.min(1, r.t + dt / r.duration) : 1;
    const e = smootherstep(r.t);
    _turn.copy(main.camera.quaternion).invert();
    rig.setFacing(_qa.slerpQuaternions(r.facing, _q.multiplyQuaternions(_turn, main.rig.object.quaternion), e));
    JOINTS.forEach((name, i) => rig.skeleton.setJointQuaternion(name, _qa.slerpQuaternions(r.joints[i], main.rig.skeleton.offsets.get(name), e)));
    rig.update();
    // Ink the own layers drew before the release: kept where it was drawn (the rig turns under
    // it), fading out with the return.
    const ink = this.motion.emotes.ink;
    if (ink.root.visible) {
      ink.fade = 1 - e;
      ink.root.matrix.copy(rig.object.matrix).invert();
      ink.root.updateMatrixWorld(true);
    }
    this._carryInk(r.carried + (1 - r.carried) * e);
    const from = rig.getMarkerWorld(r.marker, _v).addScaledVector(r.offset, 1 - e);
    this._returnPin.lerpVectors(from, this._mainPinInOwn(_w), e);
    this.lightTurn.slerpQuaternions(r.light, _turn, e);
    if (r.t >= 1) this._handOver();
    return true;
  }

  /** Mirror from now on (the own layers stopped, their ink dropped). */
  _handOver() {
    this.mode = 'mirror';
    this._return = null;
    this._glide = null;
    this.pinOffset.set(0, 0, 0);
    this.lightTurn.identity();
    this.motion.emotes.clear();
    this._clearInk();
    this._carry = null;
    this._carryInk(0);
    this.settings.ragdoll = false;
    this._stale = true;
  }

  /** Drop the own layers' ink (an emote stopped before its end leaves its last marks in the batch). */
  _clearInk() {
    const ink = this.motion.emotes.ink;
    ink.fade = 1;
    ink.clear();
  }

  /**
   * The main model's pinned point (its hotspot, as an emote floats it) where the own rig has it when
   * it holds the main's state seen from the main camera: own = holder · (P_own + Q⁻¹ (main − P_main)).
   */
  _mainPinInOwn(target) {
    const main = this.main;
    _turn.copy(main.camera.quaternion).invert();
    main.poseController.getHotspotWorld(target);
    return target.sub(main.rig.object.position).applyQuaternion(_turn).add(this.rig.object.position).applyMatrix4(this.holder.matrixWorld);
  }
}
