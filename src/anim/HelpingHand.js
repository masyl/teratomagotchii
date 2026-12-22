import * as THREE from 'three';
import { GRID_HEIGHT, PALETTE } from '../config.js';
import { HandSprite, reflectionAcross, withRootMatrix } from '../render/HandSprite.js';
import { snapshotPose } from '../render/HandCursor.js';
import { mixHandFill } from '../render/materials.js';
import { JOINTS } from '../rig/spec.js';
import { facingToQuaternion } from '../rig/skeleton.js';
import { controlAt } from '../ui/CursorControls.js';
import { SpeechBubble } from '../ui/SpeechBubble.js';
import { compileClip } from './EmoteController.js';
import { GooglyEyes, storeGooglyEyes } from './GooglyEyes.js';
import { InkBatch } from './ink.js';
import { BEAK, Talk } from './Talk.js';
import { splitWords } from './wordTimeline.js';

/*
 * The helping hand: a second, scripted hand beside the user's hand cursor, a "Computer/AI avatar".
 * It is your other hand: the left one while you are the right hand (settings.dominant), the right
 * one when you are left-handed. Double-tap Ctrl swaps them (src/anim/HandSwap.js): it turns into the
 * other hand where it is (setHandedness), keeps doing what it did — following, a reaction, an emote,
 * talking — and goes round to its new side by its normal follow.
 *
 * It follows the hand cursor with lag (a critically damped spring, settings.helperSpeed) at a
 * comfortable distance (settings.helperDistance): beside the cursor's hand and a little below its
 * hotspot, on its own side (a left hand on the cursor's left, a right hand on its right), switching
 * to the other near that side's window edge; always inside the window. It never goes through the
 * cursor's hand: to change sides (or when the cursor overtook it) it dips under the hand (over it
 * near the window's bottom) and comes back up on its side, and a hand that moves onto it shoves it
 * out of the way, smoothly (it is also drawn under the cursor).
 * Its glove wears a costume colour (settings.helperColor, HELPER_COLORS); the outline stays ink.
 * Idle life: a gentle bob (a CSS move, no redraw), a lean into its motion and toward the cursor
 * (the attention layer, drawn only while it changes). Small scripted reactions, each with a
 * cooldown: a wave when it appears and after a long idle, a nod when the user clicks, a thumbs-up
 * beat when a pose is chosen. Reduced motion: it moves with the cursor without lag, bob or lean,
 * and reactions cut to their posters (no nod at all).
 *
 * Talk (say(text), src/anim/Talk.js): a speech bubble over the helper (src/ui/SpeechBubble.js),
 * following it, while it turns into a duck beak in three-quarter view, aimed at the cursor, with
 * googly eyes (src/anim/GooglyEyes.js, settings.googlyEyes), and opens and closes its jaw as it reads,
 * word by word at settings.talkWpm, the word being read tinted in the bubble; after a short hold the
 * bubble goes and it returns to its idle pose. No reactions meanwhile.
 *
 * Two-handed mode (src/anim/TwoHands.js): the AI steps aside and this sprite becomes your other
 * hand (`role` 'twin'): white, pinned where the controller puts it (twinPin) and drawing the hand
 * cursor's picture mirrored — whatever the cursor's view shows (the main model, its own rig, their
 * ink), reflected across the vertical through its pinned point and lit by the same light. It blends
 * in from where it is ('joining': pose, place, light, size and colour eased into the twin's) and,
 * leaving, takes what it draws into its own rig (materialize) and becomes the helping hand again
 * from there: its idle pose, its colour, following from where it was.
 */

/** Your hands' glove (two-handed mode): white, like the hand cursor. */
const YOURS = PALETTE.glove;

/** Costumes, in the panel's order: id → { label, fill }. */
export const HELPER_COLORS = {
  'meeseek-blue': { label: 'Meeseek blue', fill: '#7FD3F7' },
  'flat-eric-yellow': { label: 'Flat Eric yellow', fill: '#F6CE2F' },
  'kermit-green': { label: 'Kermit green', fill: '#72BF44' },
  'abby-pink': { label: 'Abby pink', fill: '#E581C9' },
  'elmo-red': { label: 'Elmo red', fill: '#E5352D' },
  pink: { label: 'Pink', fill: '#FFA3C9' },
  'beaker-beige': { label: 'Beaker beige', fill: '#ECCB9C' },
  'grover-blue': { label: 'Grover blue', fill: '#3473DA' },
  'gorgon-purple': { label: 'Gorgon purple', fill: '#8055C7' },
};
export const DEFAULT_HELPER_COLOR = 'meeseek-blue';

/** Fill of a HELPER_COLORS id (unknown ids: the default costume). */
export const helperFill = (id) => (HELPER_COLORS[id] ?? HELPER_COLORS[DEFAULT_HELPER_COLOR]).fill;

/**
 * The helper's resting pose: a relaxed open hand (a left one in its mirror), back to the viewer,
 * fingers softly curled and loosely together, a slight turn for depth. Its hotspot (the back of the
 * hand) is the point that follows the cursor; emotes float around it.
 */
export const HELPER_IDLE = {
  id: 'helper-idle',
  label: 'Helping hand',
  hotspot: 'back_center',
  facing: 'back',
  root: [10, 18, 6],
  joints: {
    thumb_cmc: [8, 2, 8],
    index_mcp: [10, -5, 0],
    index_pip: [12, 0, 0],
    middle_mcp: [12, -1, 0],
    middle_pip: [14, 0, 0],
    ring_mcp: [14, 3, 0],
    ring_pip: [16, 0, 0],
    pinky_mcp: [16, 7, 0],
    pinky_pip: [18, 0, 0],
  },
};

/** A small nod: the fingertips dip toward the viewer and come back (a click). */
const NOD = {
  id: 'helper-nod',
  label: 'Nod',
  duration: 0.6,
  poster: 0.15,
  reduced: { hold: 0.3 },
  hotspot: 'float',
  pivot: 'wrist',
  keys: [
    { t: 0.15, ease: 'quadOut', rotate: [34, 0, 0], offset: [0, -7, 0], joints: { 'fingers.mcp': [20, 0, 0], 'fingers.pip': [10, 0, 0] } },
    { t: 0.34, ease: 'sine', rotate: [-7, 0, 0], offset: [0, 1.5, 0], joints: { 'fingers.mcp': [-4, 0, 0], 'fingers.pip': [0, 0, 0] } },
  ],
  out: 'sine',
};

/** A thumbs-up beat: the hand becomes a thumbs up, bounces twice and relaxes (a pose was chosen). */
const CHEER = {
  id: 'helper-cheer',
  label: 'Thumbs up',
  duration: 1.3,
  poster: 0.62,
  reduced: { hold: 0.9 },
  hotspot: 'float',
  set: { pose: 'thumbs-up', facing: [40, -5, -90] },
  recenter: { at: 0.62 },
  keys: [
    { t: 0.24, ease: 'cubicOut', set: 1, offset: [0, 3, 0] },
    { t: 0.38, ease: 'quadOut', offset: [0, 10, 0], rotate: [0, 0, -6] },
    { t: 0.5, ease: 'quadIn', offset: [0, 1, 0], rotate: [0, 0, 2] },
    { t: 0.62, ease: 'quadOut', offset: [0, 5, 0], rotate: [0, 0, 0] },
    { t: 0.74, ease: 'quadIn', offset: [0, 0, 0] },
    { t: 0.98, ease: 'linear', set: 1 },
  ],
  out: 'cubicInOut',
};

/** The helper's own clips (its EmoteController also has the app's emotes: 'bye-bye' is its wave). */
const HELPER_CLIPS = [NOD, CHEER];
const WAVE = 'bye-bye';

/** Reaction priority: a reaction never cuts one of a higher priority short. */
const PRIORITY = { [NOD.id]: 1, [CHEER.id]: 2, [WAVE]: 3 };
/** Seconds before the same reaction may play again. */
const COOLDOWN = { [NOD.id]: 0.9, [CHEER.id]: 1.6, [WAVE]: 4 };
/** Seconds of a still pointer before the helper waves (once per stillness). */
const IDLE_WAVE = 25;
/** A click that moved further than this (CSS px) was a drag: no nod. */
const CLICK_SLOP = 6;

/** Spring stiffness (rad/s) at helperSpeed 1: settles (2 %) in about 0.8 s. */
const FOLLOW_OMEGA = 7;
/** Kept between the helper and the window's edges (CSS px). */
const EDGE = 8;
/** Extra room its own side needs before the helper switches back to it (CSS px). */
const SIDE_HYSTERESIS = 36;
/** Kept between the helper and the cursor's hand as it goes by (CSS px; at most helperDistance). */
const CLEARANCE = 6;
/** How far past the cursor's hand the helper's lane runs when it passes under (or over) it, in hand sizes. */
const DIP = 0.3;
/** The fastest the cursor's hand pushes the helper out of its way (CSS px/s): a shove, never a jump. */
const PUSH_SPEED = 1200;
/** Bob: amplitude (CSS px) and period (s). */
const BOB = { amplitude: 1.6, period: 3.2 };
/** Lean (screen degrees): toward the cursor at rest, into its motion (per px/s), at most. */
const LEAN = { toward: 5, perSpeed: 1 / 70, max: 11 };
/** Turn (degrees about the vertical) of the back of the hand toward the cursor. */
const TURN = 9;
/** Attention layer: easing rate (1/s) and the change (degrees) below which it does not redraw. */
const ATTENTION_RATE = 6;
const ATTENTION_EPS = 0.04;
/**
 * The helper's extent around its followed point, in hand sizes (the 140 u grid), as a left hand:
 * resting (the thumb on the right), and as the talking beak in three-quarter view with its googly
 * eyes on the knuckles: turned to its own side (pointing right and out toward you), and turned to
 * the other (pointing left: the cursor is on its right). Measured, with the ink and some room. A
 * right hand's are their mirror (left and right swapped).
 */
const IDLE_BOX = { left: 0.24, right: 0.44, top: 0.58, bottom: 0.27 };
const BEAK_BOX = { left: 0.2, right: 0.46, top: 0.38, bottom: 0.32 };
const BEAK_FAR_BOX = { left: 0.43, right: 0.26, top: 0.41, bottom: 0.29 };
/** The system arrow's box around the pointer when the hand cursor is off (CSS px). */
const ARROW = { left: 2, right: 14, top: 2, bottom: 22 };
/** A line is cut to this many characters (the panel's text area holds as many). */
export const MAX_LINE = 280;
/** Markers that bound the hand's top and bottom for the bubble's tail (with the wrist, the rig's origin). */
const TOP_MARKERS = ['index_tip', 'middle_tip', 'ring_tip', 'pinky_tip', 'thumb_tip', 'index_knuckle', 'middle_knuckle', 'ring_knuckle', 'back_center'];
/** Where the tail aims across the hand: from its followed point toward the beak's tip (0–1). */
const TAIL_AIM = 0.45;
/**
 * What the bubble keeps clear (cost weights per px² it covers): the spot the cursor's fingertip
 * points at (AIM px around it, less below), the cursor's hand, and the control under the pointer
 * (unless it fills more than CONTROL_MAX of the window: a panel, not a control).
 */
const AVOID = { aim: 4, hand: 2, control: 1 };
const AIM = 28;
const CONTROL_MAX = 0.2;
/** The control stays the one to keep clear this long after the pointer left it (ms): crossing a grid's gaps. */
const CONTROL_GRACE = 160;
/** previewEyes(): the line it says to show its eyes, and how long a line stays up after a control is touched (s). */
export const EYES_PREVIEW = 'Quack! How do I look?';
const EYES_LINGER = 2.5;
/** While talking the helper grows to this many times its size (the beak reads), over TALK_GROW s. */
const TALK_SCALE = 1.75;
const TALK_GROW = 0.3;

const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _w = new THREE.Vector3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _reflection = new THREE.Matrix4();
const _frame = new THREE.Matrix4();
const MIRROR_X = new THREE.Matrix4().makeScale(-1, 1, 1);

const smootherstep = (u) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * v * (v * (v * 6 - 15) + 10);
};

/**
 * A motion layer (see MotionLayers) under the emotes: the helper leans and turns toward the cursor
 * and into its own motion, about the wrist. Its angles ease toward the goals the helper sets each
 * frame; it draws only while they change (a still lean costs nothing).
 */
class AttentionLayer {
  constructor(sprite) {
    this.sprite = sprite;
    /** Goals and current values, screen degrees: lean + = fingertips to screen-right; turn + = back toward screen-right. */
    this.goal = { lean: 0, turn: 0 };
    this.lean = 0;
    this.turn = 0;
    this._drawn = { lean: 0, turn: 0 };
  }

  /** MotionLayers hook: ease toward the goals, add the turn about the wrist into `frame`. */
  update(dt, base, frame) {
    const k = this.sprite.settings.animate === false ? 1 : 1 - Math.exp(-dt * ATTENTION_RATE);
    this.lean += (this.goal.lean - this.lean) * k;
    this.turn += (this.goal.turn - this.turn) * k;
    const active = Math.abs(this.lean) > 0.01 || Math.abs(this.turn) > 0.01;
    const moving = Math.abs(this.lean - this._drawn.lean) > ATTENTION_EPS || Math.abs(this.turn - this._drawn.turn) > ATTENTION_EPS;
    if (!active) {
      this.lean = this.turn = 0;
      this._drawn.lean = this._drawn.turn = 0;
      return { active: false, moving: false };
    }
    if (moving) {
      this._drawn.lean = this.lean;
      this._drawn.turn = this.turn;
    }
    frame.q.premultiply(this.quaternion(_q)); // about the wrist
    return { active: true, moving };
  }

  /** The lean and turn as drawn, as a rotation about the wrist in the rig's space. */
  quaternion(target = new THREE.Quaternion()) {
    // Screen angles → the rig's space (a left hand's holder mirrors x: roll and yaw flip).
    const mirror = this.sprite.holder.scale.x < 0 ? -1 : 1;
    return facingToQuaternion([0, -this._drawn.turn * mirror, -this._drawn.lean * mirror], target);
  }

  reset() {
    this.goal.lean = this.goal.turn = 0;
    this.lean = this.turn = 0;
    this._drawn.lean = this._drawn.turn = 0;
  }
}

/**
 * The helping hand. Built by main.js with the app (`app.helpingHand`); advanced and drawn by
 * stepSprites after the hand cursor, every frame.
 *
 *   helper.react('cheer');      // 'wave' | 'nod' | 'cheer': a scripted reaction (cooldowns apply)
 *   helper.snap();              // jump to where it is going, its lean settled (tests)
 *   helper.bob = false;         // hold the bob at rest (repeatable captures)
 *   helper.position             // { x, y }: client px of the followed point (the back of the hand)
 *   helper.side                 // -1: left of the cursor, +1: right (its own side: homeSide)
 *   helper.setHandedness('right');  // become the other hand (HandSwap does, with the hand cursor)
 */
export class HelpingHand extends HandSprite {
  /** Build it, or report why not and return null (a missing helper must not stop the app). */
  static create(app, onError = (error) => console.error(error)) {
    try {
      return new HelpingHand(app);
    } catch (error) {
      onError(error);
      return null;
    }
  }

  constructor(app) {
    const { settings } = app;
    super({
      settings,
      handedness: settings.dominant === 'left' ? 'right' : 'left', // your other hand
      getPose: app.getPose,
      pose: HELPER_IDLE,
      fill: helperFill(settings.helperColor),
      zIndex: 2147482900, // under the hand cursor (2147483000)
      className: 'bb-helping-hand',
    });
    this.app = app;
    this.cursor = app.handCursor;
    this.el.dataset.color = HELPER_COLORS[settings.helperColor] ? settings.helperColor : DEFAULT_HELPER_COLOR;

    /**
     * Followed point (client px), its velocity (px/s), where it is heading, and what it chases now
     * (the goal, or a point on its way round the cursor's hand).
     */
    this.position = null;
    this.velocity = { x: 0, y: 0 };
    this.goal = { x: 0, y: 0 };
    this.target = this.goal;
    /** False holds the bob at rest: test captures (pointer.mjs and strip.mjs --helper) repeat. */
    this.bob = true;
    /** −1: on the cursor's left, +1: on its right; its own side (homeSide) unless that has no room. */
    this.side = this.homeSide;
    this.clock = 0;
    /** Size multiplier: grows while talking (_growth 0–1, eased). */
    this.scale = 1;
    this._growth = 0;

    for (const def of HELPER_CLIPS) this.motion.emotes.clips.set(def.id, compileClip(def));
    /** Lean and turn toward the cursor: a motion layer under the emotes (a reaction plays over it). */
    this.attention = new AttentionLayer(this);
    /** Talking: the jaw over the beak pose, a layer after the lean. */
    this.talk = new Talk({
      settings: this.settings,
      onPhase: (phase) => this._onTalkPhase(phase),
      onWord: (index) => {
        this.bubble.highlight(index);
        this.eyes.jiggle(index);
      },
    });
    this.motion.layers.unshift(this.attention, this.talk);
    /** Googly eyes on the beak while it talks (settings.googlyEyes): drawn with the hand, in its scene. */
    this.eyes = new GooglyEyes(this, this.talk, { lookAt: () => this._cursorPin() });
    this.bubble = new SpeechBubble();
    this.bubble.setTint(this.fill);
    this._talkListeners = new Set();
    this._said = null;
    /** The talk is held: the WebGL context is lost. */
    this._talkHeld = false;
    /** The talk ends at once (a duet starts) and the bubble's pop-out goes on. */
    this._keepBubble = false;

    this._lastReaction = {};
    this._stillFor = 0;
    this._wavedIdle = false;
    this._lastPointer = null;
    this._poseId = settings.pose;
    this._down = null;
    /** The control under the pointer (the bubble keeps it clear). */
    this._control = null;
    this._controlTimer = 0;
    this.shown = settings.helper !== false;

    /**
     * Two-handed mode (src/anim/TwoHands.js): 'ai' (the helping hand), 'joining' (easing into your
     * other hand) or 'twin' (your other hand: the hand cursor's picture, mirrored).
     */
    this.role = 'ai';
    /** Where your other hand is pinned (client px; set by the TwoHands controller), or null. */
    this.twinPin = null;
    /** The join under way: where it started from, its clock. */
    this._join = null;
    this._joinPin = new THREE.Vector3();
    /** The twin's own rig holds what it draws (materialize(): a duet borrows it), drawn by the own view. */
    this._held = false;
    /** The hand cursor's draw count the twin last drew after. */
    this._twinDraws = -1;
    /** The twin's pinned point while it draws: the reflection's fixed point. */
    this._twinAt = new THREE.Vector3();
    this._twinDrawing = false;
    /** The glove's colour: `from` → `to`, `t` of the way (eased), over `duration` s. */
    this._fillMix = { from: this.fill, to: this.fill, t: 1, duration: 0 };
    /** Ink your other hand drew as it became the helping hand again: kept where it was drawn, fading out. */
    this._carriedInk = [];
    this._inkCarry = null;
    const helper = this;
    /** Your other hand's view: the hand cursor's (refreshed by _view()), drawn reflected. */
    this.twinView = {
      scene: null,
      rig: null,
      orientation: new THREE.Quaternion(),
      light: null,
      reflect: true,
      pin: (target) => (helper._twinDrawing ? target.copy(helper._twinAt) : helper.cursor.view.pin(target, true)),
    };

    this._off = [
      app.on('settings', ({ key, value }) => this._onSetting(key, value)),
      app.on('pose', (pose) => {
        if (pose?.id === this._poseId) return; // an edit of the same pose (the editor), not a new choice
        this._poseId = pose?.id;
        this.react('cheer');
      }),
    ];
    const onDown = (event) => {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      this._down = { x: event.clientX, y: event.clientY };
    };
    const onClick = (event) => {
      const down = this._down;
      this._down = null;
      if (!down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > CLICK_SLOP) return;
      // After the click's own handlers: a click that chose a pose cheers instead (higher priority).
      setTimeout(() => this.react('nod'), 0);
    };
    const onOver = (event) => {
      if (event.pointerType === 'touch') return;
      const control = controlAt(event.target);
      clearTimeout(this._controlTimer);
      if (control) this._control = control;
      else this._controlTimer = setTimeout(() => (this._control = null), CONTROL_GRACE);
    };
    this._listeners = [
      ['pointerdown', onDown],
      ['click', onClick],
      ['pointerover', onOver],
    ];
    for (const [type, fn] of this._listeners) window.addEventListener(type, fn, { capture: true, passive: true });
  }

  /**
   * At rest (tests wait for it): no reaction playing, its pose and size still, at its goal and its
   * lean eased. The bob and the talk's jaw do not count (`bob = false`, talk.timeScale 0 hold them).
   */
  get settled() {
    // Your other hand: at rest once it has joined (it is pinned, no lag) and its glove is white.
    if (this.role !== 'ai') return this.role === 'twin' && this._fillMix.t >= 1;
    const p = this.position;
    if (!p) return this._fillMix.t >= 1;
    const a = this.attention;
    return (
      !this.motion.emotes.playing &&
      !this._flip &&
      this.poseController.isSettled &&
      this._growth === this._growthGoal() &&
      this._fillMix.t >= 1 &&
      (!this.talk.active || this.talk.aimSettled) &&
      Math.hypot(this.velocity.x, this.velocity.y) < 0.5 &&
      Math.hypot(p.x - this.goal.x, p.y - this.goal.y) < 0.25 &&
      Math.abs(a.lean - a.goal.lean) < ATTENTION_EPS &&
      Math.abs(a.turn - a.goal.turn) < ATTENTION_EPS
    );
  }

  /**
   * Play a scripted reaction: 'wave' (bye-bye), 'nod' or 'cheer' (a thumbs-up beat). Skipped while
   * hidden, within its cooldown, while a higher-priority one plays, (a nod) without animation, and
   * while it is your other hand (two-handed mode). Returns the emote's promise, or null when skipped.
   */
  react(kind) {
    const id = kind === 'wave' ? WAVE : kind === 'nod' ? NOD.id : kind === 'cheer' ? CHEER.id : kind;
    if (this.role !== 'ai' || !this.visible || this.talk.active || !(id in PRIORITY)) return null;
    if (id === NOD.id && this.settings.animate === false) return null;
    const last = this._lastReaction[id];
    if (last != null && this.clock - last < COOLDOWN[id]) return null;
    const playing = this.motion.emotes.playing;
    if (playing && (PRIORITY[playing] ?? 0) > PRIORITY[id]) return null;
    this._lastReaction[id] = this.clock;
    return this.playEmote(id);
  }

  /** Its own side of the cursor's hand: −1 (left) for a left hand, +1 for a right one. */
  get homeSide() {
    return this.handedness === 'left' ? -1 : 1;
  }

  /** CSS px of the 140 u grid: the cursor's size, grown while talking. */
  get handSizePx() {
    return super.handSizePx * this.scale;
  }

  /** True from say() until the bubble has gone and the hand is back. */
  get talking() {
    return this.talk.active;
  }

  /**
   * Say `text` (cut to MAX_LINE characters): the bubble pops in over the helper, the hand turns into
   * the beak and reads it, holds, then the bubble goes and the hand returns. A new line replaces the
   * one being said. Resolves 'done', 'stopped' (hush, a new line, switched off, two-handed mode) or
   * 'skipped' (empty, the helper is off, its WebGL context is lost, its rig is lent to a duet, or it
   * is your other hand: two-handed mode). With no pointer seen yet it speaks from the stage's lower
   * corner on its own side (left for a left hand).
   */
  say(text) {
    const line = cutLine(String(text ?? '').replace(/\s+/g, ' ').trim(), MAX_LINE);
    // Lent to a duet, it neither advances nor draws: a bubble would hang frozen where it last was.
    if (!line || !this.shown || this._lost || this.duet || this.role !== 'ai') return Promise.resolve('skipped');
    this._settle('stopped');
    if (!this.position) this._home();
    this.motion.emotes.stop(); // a reaction fades out under the beak
    this._showLine(line, this.settings.animate !== false);
    this.talk.start(line);
    return new Promise((resolve) => (this._said = resolve));
  }

  /** Stop talking: the bubble goes and the hand returns now. */
  hush() {
    if (!this.talk.active) return;
    this._settle('stopped');
    this.talk.stop();
  }

  /**
   * Show the googly eyes while they are being tuned (the Talk section's eye controls): say a short
   * line (EYES_PREVIEW) if it is not talking, and keep whatever line is up a little longer
   * (EYES_LINGER s from now), so the eyes stay in view as long as the controls are being touched.
   * Nothing when it cannot talk (switched off, two-handed mode) or the eyes are off.
   */
  previewEyes() {
    if (this.settings.googlyEyes === false || this.role !== 'ai' || !this.shown) return;
    if (!this.talk.active || this.talk.phase === 'exit') this.say(EYES_PREVIEW);
    this.talk.linger(EYES_LINGER);
  }

  /** fn(phase) on every talk phase: 'enter', 'reading', 'hold', 'exit', 'done'. Returns off(). */
  onTalk(fn) {
    this._talkListeners.add(fn);
    return () => this._talkListeners.delete(fn);
  }

  /** Jump to the goal now (no lag): tests, and the first appearance. Your other hand has no lag to snap. */
  snap() {
    if (this.role !== 'ai' || !this._aim()) return;
    this.position = { x: this.goal.x, y: this.goal.y };
    this.velocity.x = this.velocity.y = 0;
    this.target = this.goal;
    this._lookAt(); // its lean settled too
    this.attention.lean = this.attention.goal.lean;
    this.attention.turn = this.attention.goal.turn;
    this.talk.snapAim();
    this._placePin();
  }

  // ── duets (src/anim/DuetPlayer.js) ─────────────────────────────────────────────────────────

  /**
   * Before its rig is lent to a duet: a line being said stops — the bubble pops out where it is
   * (the duet starts the hand from its talking size and eases it) — and its size goes back to 1.
   */
  prepareDuet() {
    if (this.talk.active) {
      this.hush();
      this._keepBubble = true; // its pop-out goes on
      this.talk.seek(Infinity); // straight to 'done': the idle pose asked for, the jaw shut
      this._keepBubble = false;
    }
    this.eyes.hide();
    this._growth = 0;
    this.scale = 1;
  }

  /**
   * Where its followed point would be pinned now once it got where it is heading (client px, its
   * bob and the device pixel grid included): beside the cursor; null with no pointer. Your other
   * hand (two-handed mode): its pin.
   */
  followGoal() {
    if (this.role !== 'ai') return this.twinPin ? { ...this.twinPin } : null;
    if (!this._aim()) return null;
    const ratio = window.devicePixelRatio || 1;
    return { x: Math.round(this.goal.x * ratio) / ratio, y: Math.round((this.goal.y + this._bob()) * ratio) / ratio };
  }

  /** The bob's offset now (CSS px; none without animation). */
  _bob() {
    return this.settings.animate === false || !this.bob ? 0 : BOB.amplitude * Math.sin((2 * Math.PI * this.clock) / BOB.period);
  }

  /**
   * Back from a duet (after leaveDuet): its idle pose, its emotes cleared, its lean as it was before
   * (the duet ends on it), its followed point where the duet drew it last (`at`, client px),
   * following again from there. Your other hand draws the hand cursor's picture again (the duet
   * ended on its mirror image, at its pin).
   */
  resumeAfterDuet(at) {
    if (this.role === 'twin') {
      this._held = false;
      this._resetOwn();
      return;
    }
    this.setPose(HELPER_IDLE, { animate: false });
    this.motion.emotes.clear();
    this.motion.emotes.ink.clear();
    if (!at || !this.shown) return;
    this.position = { x: at.x, y: at.y - this._bob() };
    this.velocity.x = this.velocity.y = 0;
    this._placePin();
  }

  // ── two-handed mode (src/anim/TwoHands.js) ────────────────────────────────────────────────────

  /** True while it is your other hand (joining or joined), not the AI. */
  get twinning() {
    return this.role !== 'ai';
  }

  /**
   * Become your other hand: a line being said stops (the bubble pops out), reactions and the lean
   * end, and it eases from what it draws now into the hand cursor's mirror image at twinPin (pose,
   * place, light, size, colour: over settings.transition, ending exactly on the twin's picture).
   * At once without animation or while it is not on screen (popping in where it lands).
   */
  joinTwin({ animate = this.settings.animate !== false } = {}) {
    if (this.role !== 'ai') return;
    // A line being said stops and the talk ends now (its clock does not run for your other hand);
    // the bubble's pop-out goes on (the eyes pop out too), and the join starts from the beak as
    // drawn: its aim and jaw included, so the talk ends once that is taken.
    const endTalk = () => {
      if (!this.talk.active) return;
      this.hush();
      this._keepBubble = true;
      this.talk.seek(Infinity);
      this._keepBubble = false;
    };
    this.finishFlip();
    const wasOn = this.visible && !!this.position;
    this.shown = true;
    const duration = animate ? Math.max(0, Number(this.settings.transition) || 0) : 0;
    if (!wasOn || duration <= 0 || !this.twinPin) {
      endTalk();
      this._becomeTwin();
      if (!wasOn && animate) this._popIn();
      return;
    }
    // The rig as the sprite draws it now (just back from a duet, its lean is not on it yet).
    this.poseController.update(0);
    this.motion.update(0);
    const rig = this.rig;
    const marker = this.marker ?? this.poseController.hotspot ?? HELPER_IDLE.hotspot;
    const drawn = this.ownView.pin(new THREE.Vector3(), true);
    const ink = this.motion.emotes.ink;
    this._join = {
      t: 0,
      duration,
      facing: rig.object.quaternion.clone(),
      joints: JOINTS.map((name) => rig.skeleton.offsets.get(name).clone()),
      marker,
      /** Drawn pin − marker when it started (what was left of a glide): fades out with the join. */
      offset: drawn.clone().sub(rig.getMarkerWorld(marker, _v)),
      light: this.lightTurn.clone(),
      scale: this.scale,
      page: { x: this.pin.x, y: this.pin.y },
      ink: ink.root.visible ? ink.fade : 0,
    };
    this._joinPin.copy(drawn);
    endTalk();
    // Its layers stop where they are (their state is the join's start); their ink fades out.
    this.motion.emotes.clear();
    this.attention.reset();
    this._glide = null;
    this.pinOffset.set(0, 0, 0);
    this._growth = 0;
    this.role = 'joining';
    this._tweenFill(YOURS, duration);
    this._stale = true;
  }

  /**
   * Be the helping hand again, from what it draws now: that picture goes into its own rig (the
   * pinned point and light gliding back to its own), then its idle pose, its colour (both over
   * settings.transition), following again from where it is drawn. Switched off meanwhile, it pops
   * out instead. At once without animation.
   */
  leaveTwin({ animate = this.settings.animate !== false } = {}) {
    if (this.role === 'ai') return;
    const duration = animate ? Math.max(0, Number(this.settings.transition) || 0) : 0;
    // The ink drawn now (an emote's marks, a join's fading ones) stays where it is drawn, fading out.
    const ink = this._takeInk();
    this.materialize();
    this._carryInk(ink, duration);
    this._held = false;
    this._join = null;
    this.role = 'ai';
    this.attention.reset();
    this._stillFor = 0;
    this._wavedIdle = false;
    // The bob starts from its rest, so the hand does not jump when the follow takes over.
    this.clock = Math.round(this.clock / BOB.period) * BOB.period;
    this._pinOnGrid();
    this.position = this.pin ? { x: this.pin.x, y: this.pin.y } : null;
    this.velocity.x = this.velocity.y = 0;
    this._poseId = this.app.settings.pose;
    this.bubble.setTint(helperFill(this.settings.helperColor));
    this.setPose(HELPER_IDLE, { animate: duration > 0 });
    this._tweenFill(helperFill(this.settings.helperColor), duration);
    if (this.settings.helper === false) this._popOut(animate);
    this._stale = true;
  }

  /**
   * Your other hand only: put what it draws into its own rig — the hand cursor's picture as seen
   * from the front, its pinned marker, the light it is lit by — so its own view draws exactly that
   * (a duet borrows it; leaving goes on from it). The drawn pinned point and light glide back to the
   * pose's over settings.transition. Still joining, the join's blend as drawn is what it keeps.
   */
  materialize() {
    if (this.role === 'ai' || this._held) return;
    if (this.role === 'joining') {
      this._holdJoin();
      this._held = true;
      return;
    }
    const s = this._twinState();
    const pose = snapshotPose(s.facing, s.joints, s.marker);
    this._resetOwn();
    this.marker = null;
    this.poseController.setPose(pose, { animate: false });
    this._held = true;
    this._glideFrom(this._ownOf(s.pin, new THREE.Vector3()), s.light);
  }

  /**
   * The pin onto the device pixel grid, where the AI's follow keeps it (_placePin), the picture staying
   * where it is drawn: a fractional pin (a join's blend, a pointer between device pixels) moves into
   * the pinned point's glide, which fades it out. Without a glide (no animation) it just moves.
   */
  _pinOnGrid() {
    const pin = this.pin;
    if (!pin) return;
    const ratio = window.devicePixelRatio || 1;
    const x = Math.round(pin.x * ratio) / ratio;
    const y = Math.round(pin.y * ratio) / ratio;
    if (x === pin.x && y === pin.y) return;
    if (this._glide) {
      const scale = this.handSizePx / GRID_HEIGHT;
      const d = _w.set((x - pin.x) / scale, (pin.y - y) / scale, 0);
      this.pinOffset.add(d);
      this._glide.offset.add(d);
    }
    this.setPin(x, y);
  }

  /** Where your other hand goes (client px; null: nowhere, as on touch). The TwoHands controller sets it. */
  setTwinPin(x, y) {
    this.twinPin = x == null ? null : { x, y };
    if (this.role !== 'twin') return;
    if (!this.twinPin) {
      this.position = null;
      if (this.pin) this.setPin(null);
      return;
    }
    this.position = { x, y };
    if (!this.pin || this.pin.x !== x || this.pin.y !== y) this.setPin(x, y);
  }

  /** Joining: one frame of the blend. Twin: draw again whenever the hand cursor drew a new picture. */
  _updateTwin(dt) {
    let moved = this._stepFill(dt);
    if (this._stepInkCarry(dt)) moved = true;
    if (this.eyes.update(dt)) moved = true; // gone: your other hand does not talk
    if (this.role === 'joining') return this._stepJoin(dt) || moved;
    const draws = this.cursor.stats.draws;
    if (draws !== this._twinDraws) moved = true;
    this._twinDraws = draws;
    return moved;
  }

  /**
   * One frame of the join: the own rig slerps from where it started into the twin's state as the
   * hand cursor shows it now (facing, joints), the pinned point from its marker to the twin's, the
   * page pin from where it was to twinPin, the light, the size back to 1; its old ink fades.
   */
  _stepJoin(dt) {
    const j = this._join;
    j.t = j.duration > 0 ? Math.min(1, j.t + dt / j.duration) : 1;
    const e = smootherstep(j.t);
    const s = this._twinState();
    const rig = this.rig;
    rig.setFacing(_qa.slerpQuaternions(j.facing, s.facing, e));
    JOINTS.forEach((name, i) => rig.skeleton.setJointQuaternion(name, _qa.slerpQuaternions(j.joints[i], s.joints.get(name), e)));
    rig.update();
    const from = rig.getMarkerWorld(j.marker, _v).addScaledVector(j.offset, 1 - e);
    this._joinPin.lerpVectors(from, this._ownOf(s.pin, _w), e);
    this.lightTurn.slerpQuaternions(j.light, s.light, e);
    this.scale = j.scale + (1 - j.scale) * e;
    const ink = this.motion.emotes.ink;
    if (ink.root.visible) ink.fade = j.ink * (1 - e);
    const to = this.twinPin ?? j.page;
    this.pin = { x: j.page.x + (to.x - j.page.x) * e, y: j.page.y + (to.y - j.page.y) * e };
    this.position = { x: this.pin.x, y: this.pin.y };
    if (j.t >= 1) this._becomeTwin();
    return true;
  }

  /** Joined: your other hand, drawing the hand cursor's picture mirrored at twinPin. */
  _becomeTwin() {
    this.role = 'twin';
    this._join = null;
    this._held = false;
    this._resetOwn();
    this._growth = 0;
    this.scale = 1;
    this._tweenFill(YOURS, 0);
    this._twinDraws = -1;
    this._stale = true;
    const at = this.twinPin;
    this.position = at ? { x: at.x, y: at.y } : null;
    this.setPin(at?.x, at?.y);
  }

  /**
   * Left mid-join: the blend as drawn becomes the own rig's pose, the drawn pinned point gliding back
   * (measured once it is no longer joining: from then on the pose's marker is the pinned point).
   */
  _holdJoin() {
    const j = this._join;
    const rig = this.rig;
    const at = this._toRig(this._joinPin, new THREE.Vector3());
    const pose = snapshotPose(rig.object.quaternion, rig.skeleton.offsets, this._twinState().marker ?? j.marker);
    const light = this.lightTurn.clone();
    this._join = null;
    this.role = 'twin';
    this._resetOwn();
    this.marker = null;
    this.poseController.setPose(pose, { animate: false });
    this._glideFrom(this._ownOf(at, new THREE.Vector3()), light);
  }

  /** The own layers emptied, their ink dropped, no glide: the own rig shows its pose as it is. */
  _resetOwn() {
    this.motion.emotes.clear();
    const ink = this.motion.emotes.ink;
    ink.fade = 1;
    ink.clear();
    this.settings.ragdoll = false;
    this.motion.ragdoll.reset();
    this.attention.reset();
    this._glide = null;
    this.pinOffset.set(0, 0, 0);
    this.lightTurn.identity();
    this._stale = true;
  }

  /**
   * What your other hand shows now, as its own rig would hold it: the hand cursor's picture seen
   * from the front (its view's orientation taken out) — facing, joints (the live map), the pinned
   * point relative to the rig's origin and the marker it is — and the light's turn it is lit by.
   */
  _twinState() {
    const s = (this._state ??= { facing: new THREE.Quaternion(), joints: null, pin: new THREE.Vector3(), marker: null, light: new THREE.Quaternion() });
    const cursor = this.cursor;
    const src = cursor.view;
    const rig = src.rig;
    const inverse = _q.copy(src.orientation).invert();
    s.facing.multiplyQuaternions(inverse, rig.object.quaternion);
    s.joints = rig.skeleton.offsets;
    src.pin(s.pin, true);
    s.pin.applyMatrix4(_m.copy(rig.object.parent.matrixWorld).invert()).sub(rig.object.position).applyQuaternion(inverse);
    const main = src === cursor.mirrorView || cursor.mode === 'returning';
    s.marker = (main ? cursor.main.poseController.hotspot : (cursor.marker ?? cursor.poseController.hotspot)) ?? 'index_tip';
    s.light.copy(inverse);
    if (src.light) s.light.multiply(src.light);
    return s;
  }

  /** A point relative to the own rig's origin (rig space) → its world point (`target`). */
  _ownOf(rel, target) {
    return target.copy(rel).add(this.rig.object.position).applyMatrix4(this.holder.matrixWorld);
  }

  /** A world point of the own view → relative to the own rig's origin (`target`). */
  _toRig(world, target) {
    return target.copy(world).applyMatrix4(_m.copy(this.holder.matrixWorld).invert()).sub(this.rig.object.position);
  }

  /**
   * The ink drawn now — your other hand's (the hand cursor's view: the main model's emote marks, or
   * the cursor's own and carried ink) or, joining, its own fading marks — copied into the carried
   * batches and placed in the drawn picture's frame (view axes, origin the drawn pinned point;
   * mirrored as the twin draws it). _carryInk() then puts them where the own view draws that frame.
   */
  _takeInk() {
    this._dropInk();
    const twin = this.role === 'twin' && !this._held;
    const c = this.cursor;
    const sources = twin ? (c.mode === 'mirror' ? [c.main.ink] : [c.motion.emotes.ink, c._carried]) : [this.motion.emotes.ink];
    const view = twin ? this._view() : this.ownView;
    const pin = (twin ? c.view : this.ownView).pin(new THREE.Vector3(), true);
    // World → the drawn frame: the view's turn taken out about the drawn pinned point (and the twin's mirror).
    const toView = new THREE.Matrix4().makeRotationFromQuaternion(_q.copy(view.orientation).invert());
    toView.multiply(_frame.makeTranslation(-pin.x, -pin.y, -pin.z));
    if (twin && view.reflect) toView.premultiply(MIRROR_X);
    const taken = [];
    for (const source of sources) {
      if (!source?.root.visible || !(source.fade > 0)) continue;
      const ink = (this._carriedInk[taken.length] ??= new InkBatch(this.scene));
      source.root.updateWorldMatrix(true, false);
      ink.copyFrom(source).end();
      ink.place(_frame.multiplyMatrices(toView, source.root.matrixWorld));
      ink.normal.transformDirection(toView);
      ink.fade = source.fade;
      taken.push(ink);
    }
    return taken;
  }

  /** The taken ink (_takeInk) where the own view draws its frame now, fading out over `duration` s. */
  _carryInk(taken, duration) {
    if (!taken.length) return;
    if (duration <= 0) {
      this._dropInk();
      return;
    }
    const own = this.ownView;
    const fromView = new THREE.Matrix4().makeRotationFromQuaternion(own.orientation).setPosition(own.pin(_v, true));
    for (const ink of taken) {
      ink.place(_frame.multiplyMatrices(fromView, ink.root.matrix));
      ink.normal.transformDirection(fromView);
    }
    this._inkCarry = { t: 0, duration, inks: taken, from: taken.map((ink) => ink.fade) };
    this._stale = true;
  }

  /** One frame of the carried ink's fade; true while it fades. */
  _stepInkCarry(dt) {
    const carry = this._inkCarry;
    if (!carry) return false;
    carry.t = Math.min(1, carry.t + dt / carry.duration);
    const left = 1 - smootherstep(carry.t);
    carry.inks.forEach((ink, i) => (ink.fade = carry.from[i] * left));
    if (carry.t >= 1) this._dropInk();
    return true;
  }

  /** No carried ink. */
  _dropInk() {
    this._inkCarry = null;
    for (const ink of this._carriedInk) {
      if (!ink.root.visible) continue;
      ink.fade = 1;
      ink.clear();
    }
  }

  /** Lent to a duet: carried ink goes (the stage draws the rig, not this scene; it would come back stale). */
  joinDuet(stage) {
    this._dropInk();
    super.joinDuet(stage);
  }

  /** Ease the glove toward `to` over `duration` s (reversing a tween under way from where it is). */
  _tweenFill(to, duration = 0) {
    const mix = this._fillMix;
    if (to === mix.to) {
      if (duration <= 0) mix.t = 1;
    } else if (to === mix.from) {
      this._fillMix = { from: mix.to, to, t: 1 - mix.t, duration };
    } else this._fillMix = { from: mix.t >= 0.5 ? mix.to : mix.from, to, t: 0, duration };
    if (duration <= 0) this._fillMix.t = 1;
    this._applyFill();
  }

  /** One frame of the glove's colour change; true while it changes. */
  _stepFill(dt) {
    const mix = this._fillMix;
    if (mix.t >= 1) return false;
    mix.t = mix.duration > 0 ? Math.min(1, mix.t + dt / mix.duration) : 1;
    this._applyFill();
    return true;
  }

  _applyFill() {
    const mix = this._fillMix;
    mixHandFill(this.material, mix.from, mix.to, smootherstep(mix.t));
    this._stale = true;
  }

  /** Appearing as your other hand where nothing was: a quick grow and fade in from the pinned point. */
  _popIn() {
    if (typeof this.canvas.animate !== 'function') return;
    this.canvas.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'none' }], {
      duration: 200,
      easing: 'cubic-bezier(.2,.8,.3,1.2)',
    });
  }

  /** The helping hand is switched off: back from your other hand, it fades out and is gone. */
  _popOut(animate) {
    const done = () => {
      if (this.role !== 'ai' || this.settings.helper !== false) return;
      this.shown = false;
      this.position = null;
      this.invalidate();
    };
    if (!animate || typeof this.canvas.animate !== 'function') {
      done();
      return;
    }
    const anim = this.canvas.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.6)' }], { duration: 180, easing: 'ease-in' });
    anim.onfinish = done;
  }

  /** Your other hand's view while joined: the hand cursor's, drawn reflected; else the own view. */
  _view() {
    if (this.role !== 'twin' || this._held) return this.ownView;
    const src = this.cursor.view;
    const view = this.twinView;
    view.scene = src.scene;
    view.rig = src.rig;
    view.orientation = src.orientation;
    view.light = src.light;
    // The mirror image of what the cursor draws (it draws the main model reflected for a left hand).
    view.reflect = !src.reflect;
    return view;
  }

  /** The own rig's pinned point, or the join's blend of it. */
  _ownPin(target, withOffset) {
    if (this.role === 'joining') return target.copy(this._joinPin);
    return super._ownPin(target, withOffset);
  }

  /**
   * Your other hand: the hand cursor's view drawn reflected across the vertical through its pinned
   * point (the root of the scene it shows takes the reflection for this draw only), lit by the same
   * light, pinned at twinPin.
   */
  _draw(view) {
    if (view !== this.twinView) {
      super._draw(view);
      return;
    }
    this.cursor.view.pin(this._twinAt, true);
    this._twinDrawing = true;
    try {
      if (!view.reflect) super._draw(view);
      else {
        reflectionAcross(_n.set(1, 0, 0).applyQuaternion(view.orientation), this._twinAt, _reflection);
        withRootMatrix(view.scene, _reflection, () => super._draw(view));
      }
    } finally {
      this._twinDrawing = false;
    }
  }

  dispose() {
    clearTimeout(this._controlTimer);
    for (const ink of this._carriedInk) ink.dispose();
    this.bubble.dispose();
    this.eyes.dispose();
    for (const off of this._off) off();
    for (const [type, fn] of this._listeners) window.removeEventListener(type, fn, { capture: true });
    super.dispose();
  }

  // ── per frame ──────────────────────────────────────────────────────────────────────────────

  update(dt) {
    this.clock += dt;
    if (this.role !== 'ai') return this._updateTwin(dt);
    let filled = this._stepFill(dt);
    if (this._stepInkCarry(dt)) filled = true;
    this._trackStillness(dt);
    this._stepTalk(dt);
    this._grow(dt);
    let moved = filled;
    if (this.shown) {
      if (this._aim()) {
        if (!this.position) {
          // First sighting: appear at the goal, with a wave.
          this.snap();
          this._appear();
        } else this._follow(dt);
      }
      if (this.position) {
        this._lookAt();
        if (this._placePin()) moved = true;
      }
    }
    if (super.update(dt)) moved = true;
    // The eyes on the rig as its pose and layers wrote it this frame.
    if (this.eyes.update(dt)) moved = true;
    return moved;
  }

  /**
   * stepSprites hook: the sprite's frame, then the bubble over where it was drawn. Lent to a duet,
   * its glove's colour change still runs (the stage draws the rig in this glove): a duet started
   * while it joins as your other hand ends white, one started while it leaves in its colour.
   */
  frame(dt) {
    if (this.duet) this._stepFill(dt);
    super.frame(dt);
    // Lent to a duet, its rig is in the stage's world: a bubble popping out stays where it was.
    if (!this.duet) this._placeBubble();
  }

  /**
   * Where the helper is heading (this.goal, client px of its back-of-the-hand point): beside the
   * cursor's hand and a little below its hotspot, on the chosen side, inside the window. False when
   * there is no pointer to follow yet.
   */
  _aim() {
    const pointer = this._cursorPin();
    if (!pointer) return false;
    const size = this.handSizePx;
    const gap = Math.max(0, Number(this.settings.helperDistance) || 0);
    const cur = this._cursorBox(size);
    const own = this._ownBox(size);
    const width = window.innerWidth;
    const height = window.innerHeight;
    // Side: its own (homeSide) unless that would push it off the window's edge on that side; back
    // to it once there is SIDE_HYSTERESIS px more room than it needs (a swap of hands: at once).
    const leftX = pointer.x - cur.left - gap - own.right;
    const rightX = pointer.x + cur.right + gap + own.left;
    const home = this.homeSide;
    const room = home < 0 ? leftX - own.left - EDGE : width - EDGE - own.right - rightX;
    if (this.side === home && room < 0) this.side = -home;
    else if (this.side !== home && room >= SIDE_HYSTERESIS) this.side = home;
    let x = this.side < 0 ? leftX : rightX;
    // A little below the hotspot: its fingertips just under the hotspot's level, beside the cursor's hand.
    let y = pointer.y + own.top + 0.08 * size;
    x = clamp(x, EDGE + own.left, width - EDGE - own.right);
    y = clamp(y, EDGE + own.top, height - EDGE - own.bottom);
    this.goal.x = x;
    this.goal.y = y;
    return true;
  }

  /**
   * Spring toward the goal (critically damped, exact for any dt) by a way around the cursor's hand
   * (_route), then out of the hand's way if it is on it (_keepOff). Without animation: at the goal.
   */
  _follow(dt) {
    const p = this.position;
    const v = this.velocity;
    const zone = this._keepOut();
    if (this.settings.animate === false || !zone) {
      p.x = this.goal.x;
      p.y = this.goal.y;
      v.x = v.y = 0;
      this.target = this.goal;
      if (zone) this._keepOff(zone, Infinity);
      return;
    }
    const target = (this.target = this._route(zone));
    const omega = FOLLOW_OMEGA * clamp(Number(this.settings.helperSpeed) || 1, 0.05, 10);
    const decay = Math.exp(-omega * dt);
    for (const k of ['x', 'y']) {
      const offset = p[k] - target[k];
      const temp = (v[k] + omega * offset) * dt;
      v[k] = (v[k] - omega * temp) * decay;
      p[k] = target[k] + (offset + temp) * decay;
    }
    this._keepOff(zone, dt);
  }

  /**
   * What the helper keeps out of: the cursor's hand (its box around the pointer, CLEARANCE around
   * it, client px) — with the helper's own extent and size. Null without a pointer.
   */
  _keepOut() {
    const pointer = this._cursorPin();
    if (!pointer) return null;
    const size = this.handSizePx;
    const own = this._ownBox(size);
    const cur = this._cursorBox(size);
    const m = Math.min(CLEARANCE, Math.max(0, Number(this.settings.helperDistance) || 0));
    const k = { x0: pointer.x - cur.left - m, x1: pointer.x + cur.right + m, y0: pointer.y - cur.top - m, y1: pointer.y + cur.bottom + m };
    // Nowhere clear beside the hand (a window too small for it): the goal itself overlaps it.
    const cramped = overlaps(boxAt(this.goal, own), k);
    return { pointer, size, own, k, cramped };
  }

  /**
   * The point the spring chases now: the goal, or on the way to it around the cursor's hand. A helper
   * on the wrong side of the hand (the cursor overtook it, or it switched sides) never goes through
   * it: it dips into a lane under the hand (over it near the window's bottom), crosses there, and
   * comes back up beside it on its side, the corners rounded by the spring.
   */
  _route(zone) {
    const { own, k, cramped } = zone;
    const goal = this.goal;
    if (cramped) return goal;
    const p = this.position;
    const h = boxAt(p, own);
    const s = this.side;
    if (s < 0 ? h.x1 <= k.x0 : h.x0 >= k.x1) return goal; // on its side: the way there is clear
    const lane = this._lane(zone, h);
    if (!lane) return goal;
    // In the lane: across, under (or over) the hand.
    if (lane.under ? h.y0 >= k.y1 : h.y1 <= k.y0) return { x: goal.x, y: lane.y };
    // On the far side: down (up) into the lane, toward the hand's near corner.
    if (s < 0 ? h.x0 >= k.x1 : h.x1 <= k.x0) return { x: s < 0 ? k.x1 + own.left : k.x0 - own.right, y: lane.y };
    // On the hand (_keepOff pushes it out): mostly on its side, its place; else into the lane.
    return isMine(h, k, s) ? goal : { x: p.x, y: lane.y };
  }

  /**
   * The lane the helper passes the cursor's hand by: { y (of its followed point), under }. Under the
   * hand, DIP past it; over it when there is no room under it or the helper already is over it.
   * Null when neither fits the window.
   */
  _lane({ own, k, size }, h) {
    const dip = DIP * size;
    const under = k.y1 + own.top + dip;
    const over = k.y0 - own.bottom - dip;
    const fitsUnder = under + own.bottom <= window.innerHeight - EDGE;
    const fitsOver = over - own.top >= EDGE;
    if (fitsOver && (!fitsUnder || h.y1 <= k.y0)) return { y: over, under: false };
    return fitsUnder ? { y: under, under: true } : null;
  }

  /**
   * Out of the cursor's hand when it is on it (the hand moved onto it, or a corner taken too tight):
   * pushed at most PUSH_SPEED px/s, so it is shoved, never teleported — toward its side when it is
   * mostly there, else the shorter way off the route (back out sideways, or into its lane), dropping
   * the velocity into the hand. In a window too small for a place beside the hand, only the hotspot is
   * kept clear. Without animation (dt Infinity) at once.
   */
  _keepOff(zone, dt) {
    const { own, k, pointer, cramped } = zone;
    const p = this.position;
    const v = this.velocity;
    const s = this.side;
    const step = PUSH_SPEED * dt;
    const push = (axis, d) => {
      p[axis] += clamp(d, -step, step);
      v[axis] = d < 0 ? Math.min(0, v[axis]) : Math.max(0, v[axis]);
    };
    const h = boxAt(p, own);
    if (cramped) {
      const margin = CLEARANCE;
      if (pointer.x > h.x0 - margin && pointer.x < h.x1 + margin && pointer.y > h.y0 - margin && pointer.y < h.y1 + margin) {
        push('x', s < 0 ? pointer.x - margin - h.x1 : pointer.x + margin - h.x0);
      }
      return;
    }
    if (!overlaps(h, k)) return;
    // The ways out (null where the helper would leave the window): beside the hand, or into the lane.
    const w = own.left + own.right;
    const left = k.x0 - w >= EDGE ? k.x0 - h.x1 : null;
    const right = k.x1 + w <= window.innerWidth - EDGE ? k.x1 - h.x0 : null;
    const toSide = s < 0 ? left : right;
    const toBack = s < 0 ? right : left;
    const lane = this._lane(zone, h);
    const toLane = lane ? (lane.under ? k.y1 - h.y0 : k.y0 - h.y1) : null;
    const mine = isMine(h, k, s);
    if (mine && toSide != null) push('x', toSide);
    else if (!mine && toBack != null && (toLane == null || Math.abs(toBack) <= Math.abs(toLane))) push('x', toBack);
    else if (toLane != null) push('y', toLane);
    else if (toSide != null) push('x', toSide);
  }

  /** The attention layer's goals: a lean toward the cursor and into the motion, the back turned to it. */
  _lookAt() {
    const goal = this.attention.goal;
    if (this.settings.animate === false || !this.position) {
      goal.lean = goal.turn = 0;
      return;
    }
    // Toward the cursor from where the helper is now (on its way round after a swap of hands, it is
    // not yet on the side it heads for).
    const pointer = this._cursorPin();
    const toward = pointer && pointer.x !== this.position.x ? Math.sign(pointer.x - this.position.x) : -this.side;
    const lean = toward * LEAN.toward + this.velocity.x * LEAN.perSpeed;
    goal.lean = clamp(lean, -LEAN.max, LEAN.max);
    // Talking, the beak's own aim turns it toward the cursor (Talk.aim): no turn of the back on top.
    goal.turn = this.talk.active ? 0 : toward * TURN;
    if (pointer) this.talk.aim(pointer.x - this.position.x, pointer.y - this.position.y, this.handSizePx, this.mirrored);
  }

  /** Pin the sprite at the followed point plus the bob, on whole device pixels (a move redraws nothing). */
  _placePin() {
    if (!this.position) return false;
    const ratio = window.devicePixelRatio || 1;
    const bob = this._bob();
    const x = Math.round(this.position.x * ratio) / ratio;
    const y = Math.round((this.position.y + bob) * ratio) / ratio;
    if (this.pin && this.pin.x === x && this.pin.y === y) return false;
    this.pin = { x, y };
    // Moving the canvas is a CSS transform; false only when it must be redrawn (never on the grid).
    return this._shownNow ? !this._place() : false;
  }

  /** 1 while talking (until the exit), else 0: where the growth is heading. */
  _growthGoal() {
    return this.talk.active && this.talk.phase !== 'exit' ? 1 : 0;
  }

  /** Ease the size toward TALK_SCALE while talking (until the exit), back to 1 after. */
  _grow(dt) {
    const goal = this._growthGoal();
    if (this._growth === goal) return;
    const step = this.settings.animate === false ? 1 : dt / TALK_GROW;
    this._growth = goal > this._growth ? Math.min(goal, this._growth + step) : Math.max(goal, this._growth - step);
    const e = this._growth * this._growth * (3 - 2 * this._growth);
    this.scale = 1 + (TALK_SCALE - 1) * e;
  }

  /**
   * Talk phases: the beak and the bubble while it talks (also after a seek back), the bubble out and
   * the idle pose on 'exit' (at once if a seek skipped it), the promise on 'done'.
   */
  _onTalkPhase(phase) {
    if (phase === 'exit' || phase === 'done') {
      if (this.bubble.shown && !this._keepBubble) this.bubble.hide({ animate: phase === 'exit' && this.settings.animate !== false });
      this._talkPose(HELPER_IDLE);
      if (phase === 'done') this._settle('done');
    } else {
      this._talkPose(BEAK);
      if (!this.bubble.shown && !this._lost) this._showLine(this.talk.text, false);
    }
    for (const fn of [...this._talkListeners]) {
      try {
        fn(phase);
      } catch (error) {
        console.error(error);
      }
    }
  }

  /** The bubble with `line`, one span per word (the highlight follows the reading), placed at once. */
  _showLine(line, animate) {
    this.bubble.show(line, { animate, words: splitWords(line) });
    this.bubble.highlight(this.talk.word);
    this._placeBubble();
  }

  /** Resolve the pending say() with `result`. */
  _settle(result) {
    const resolve = this._said;
    this._said = null;
    resolve?.(result);
  }

  /**
   * Go to a talk pose on the talk's own clock: the beak forms within the enter phase (and the hand
   * goes back as quickly), however long settings.transition makes other poses take.
   */
  _talkPose(pose) {
    const s = this.settings;
    s.transition = Math.min(Math.max(0, Number(s.transition ?? 0.5) || 0), this.talk.readStart);
    this.setPose(pose);
    delete s.transition; // the app's setting again
  }

  /**
   * Advance the talk, but hold it while the WebGL context is lost (no hand to talk): the bubble goes
   * meanwhile, and comes back where the reading was when the context is restored.
   */
  _stepTalk(dt) {
    const lost = this._lost && this.talk.active;
    if (lost !== this._talkHeld) {
      this._talkHeld = lost;
      if (lost) this.bubble.hide({ animate: false });
      else if (this.talk.active && this.talk.phase !== 'exit') this._showLine(this.talk.text, false);
    }
    if (!lost) this.talk.step(dt);
  }

  /**
   * Keep the bubble over the hand as drawn now: its tail aims between the followed point and the
   * beak's tip, just over the hand's top (or under its bottom near the window's top).
   */
  _placeBubble() {
    if (!this.bubble.shown || !this.pin || !this.size.width) return;
    let top = Infinity;
    let bottom = -Infinity;
    for (const name of TOP_MARKERS) {
      const p = this._clientOf(this.rig.getMarkerWorld(name, _w));
      if (p.y < top) top = p.y;
      if (p.y > bottom) bottom = p.y;
    }
    // The googly eyes stand up off the head: the tail stays over them too.
    this.eyes.extremes((world) => {
      const p = this._clientOf(world);
      if (p.y < top) top = p.y;
      if (p.y > bottom) bottom = p.y;
    });
    const wrist = this._clientOf(this.rig.object.getWorldPosition(_w));
    bottom = Math.max(bottom, wrist.y);
    const tip = this._clientOf(this.rig.getMarkerWorld('index_tip', _w));
    const ink = ((Number(this.settings.strokeWidth) || 6) / 2) * (this.handSizePx / 140);
    const x = this.pin.x + (tip.x - this.pin.x) * TAIL_AIM;
    // Spread away from the cursor: from the side the helper is on now (on its way round after a swap
    // of hands, the side it heads for is not yet where it is).
    const pointer = this._cursorPin();
    const side = pointer && this.position && this.position.x !== pointer.x ? Math.sign(this.position.x - pointer.x) : this.side;
    this.bubble.place({ x, top: top - ink - 2, bottom: bottom + ink + 2 }, side, this._avoid());
  }

  /** What the bubble should not cover (weighted client rects): see AVOID. */
  _avoid() {
    const pointer = this._cursorPin();
    if (!pointer) return [];
    const { x, y } = pointer;
    const cur = this._cursorBox(this.handSizePx);
    const list = [
      { x0: x - AIM, y0: y - AIM, x1: x + AIM, y1: y + AIM / 2, weight: AVOID.aim },
      { x0: x - cur.left - 4, y0: y - cur.top - 4, x1: x + cur.right + 4, y1: y + cur.bottom + 4, weight: AVOID.hand },
    ];
    if (this._control?.isConnected) {
      const r = this._control.getBoundingClientRect();
      if (r.width * r.height < CONTROL_MAX * window.innerWidth * window.innerHeight) list.push({ x0: r.left, y0: r.top, x1: r.right, y1: r.bottom, weight: AVOID.control });
    }
    return list;
  }

  /** Client px of a world point as drawn now (the camera and the canvas's placement; no layout read). */
  _clientOf(world) {
    _w.copy(world).project(this.camera);
    const ratio = this._sizedFor.ratio || 1;
    const left = Math.round((this.pin.x - this.hotspot.x) * ratio) / ratio;
    const top = Math.round((this.pin.y - this.hotspot.y) * ratio) / ratio;
    return { x: left + ((_w.x + 1) / 2) * this.size.width, y: top + ((1 - _w.y) / 2) * this.size.height };
  }

  /** No pointer yet (touch, a script): the stage's lower corner on its own side (left for a left hand). */
  _home() {
    const size = this.handSizePx;
    const own = this._ownBox(size);
    const rect = this.app.container.getBoundingClientRect();
    const x = this.homeSide < 0 ? rect.left + 24 + own.left : rect.right - 24 - own.right;
    this.position = { x, y: rect.bottom - 24 - own.bottom };
    this.velocity.x = this.velocity.y = 0;
    this._placePin();
  }

  /** Long stillness → one wave (again only after the pointer moved and stopped again). */
  _trackStillness(dt) {
    const pointer = this.cursor?.pointer;
    const last = this._lastPointer;
    if (pointer && (!last || last.x !== pointer.x || last.y !== pointer.y)) {
      this._lastPointer = { x: pointer.x, y: pointer.y };
      this._stillFor = 0;
      this._wavedIdle = false;
      return;
    }
    this._stillFor += dt;
    if (!this._wavedIdle && this._stillFor > IDLE_WAVE && this.visible) {
      this._wavedIdle = true;
      this.react('wave');
    }
  }

  /** Shown for the first time (or switched back on): fade and grow in, and wave. */
  _appear() {
    if (this.settings.animate !== false && typeof this.canvas.animate === 'function') {
      this.canvas.animate(
        [
          { opacity: 0, transform: 'translateY(10px) scale(0.85)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1.2)' },
      );
    }
    this.react('wave');
  }

  // ── geometry ───────────────────────────────────────────────────────────────────────────────

  /**
   * Where the cursor's hand is pinned (client px), what the helper keeps beside: the pointer, or
   * beside it while two-handed mode blends back to one hand (the cursor gliding onto it); null with
   * no pointer.
   */
  _cursorPin() {
    const c = this.cursor;
    return c?.pointer ? (c.pin ?? c.pointer) : null;
  }

  /** The cursor hand's extent around its hotspot (CSS px), from its fitted canvas; an arrow without it. */
  _cursorBox(size) {
    const c = this.cursor;
    // Lent to a duet, the cursor's hand is still there (its canvas as last fitted).
    if (!(c?.visible || (c?.duet && c.settings.handCursor !== false)) || !c.size.width) return ARROW;
    const cap = 1.2 * size;
    return {
      left: Math.min(cap, c.hotspot.x),
      right: Math.min(cap, c.size.width - c.hotspot.x),
      top: Math.min(cap, c.hotspot.y),
      bottom: Math.min(cap, c.size.height - c.hotspot.y),
    };
  }

  /**
   * The helper's own extent around its followed point (CSS px): its resting hand, or the beak while
   * talking (blended as it grows), measured with the ink and a little room for the lean; a right hand
   * (drawn so: mirrored at a swap's edge-on moment) takes the mirror of the left hand's.
   */
  _ownBox(size) {
    const k = this._growth * this._growth * (3 - 2 * this._growth);
    // The beak as it is turned now (Talk.aim): toward its own side (BEAK_BOX) or the other (BEAK_FAR_BOX).
    const r = (1 + this.talk.side) / 2;
    const box = {};
    for (const side of ['left', 'right', 'top', 'bottom']) {
      const beak = BEAK_BOX[side] + (BEAK_FAR_BOX[side] - BEAK_BOX[side]) * r;
      box[side] = (IDLE_BOX[side] + (beak - IDLE_BOX[side]) * k) * size;
    }
    if (!this.mirrored) [box.left, box.right] = [box.right, box.left];
    return box;
  }

  _onSetting(key, value) {
    // Your other hand (two-handed mode) stays: the switch and the colour are for when the AI is back.
    if (this.role !== 'ai' && (key === 'helper' || key === 'helperColor')) {
      if (key === 'helperColor') this.el.dataset.color = HELPER_COLORS[value] ? value : DEFAULT_HELPER_COLOR;
      return;
    }
    if (key === 'helper') {
      this.shown = value !== false;
      if (!this.shown) {
        this.position = null; // it appears afresh (with a wave) when switched back on
        this._settle('stopped');
        if (this.talk.active) this.talk.stop();
        this.bubble.hide({ animate: false });
        this.motion.emotes.clear();
        this.attention.reset();
      }
      this.invalidate();
    } else if (key === 'helperColor') {
      const id = HELPER_COLORS[value] ? value : DEFAULT_HELPER_COLOR;
      this.el.dataset.color = id;
      if (this._fillMix.t < 1) this._tweenFill(helperFill(id)); // on its way back to its colour
      else {
        this.setFill(helperFill(id));
        this._fillMix = { from: this.fill, to: this.fill, t: 1, duration: 0 };
      }
      this.bubble.setTint(helperFill(id));
    } else if (key === 'talkWpm') this.talk.retime(value);
    else if (key === 'googlyEyes') {
      storeGooglyEyes(value !== false);
      this.invalidate(); // they pop in or out over the next frames (GooglyEyes.update)
    } else if (key.startsWith('googly')) this.invalidate(); // where they sit, their size, the pupils (GooglyEyes.update)
  }
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/** Segments a line into graphemes (null without Intl.Segmenter). */
const graphemes = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

/**
 * `line` cut to at most `max` UTF-16 units (what a text area's maxlength counts), with an ellipsis:
 * on a grapheme boundary, so an emoji (surrogate pairs, ZWJ sequences, skin tones) or an accented
 * letter is never split.
 */
function cutLine(line, max) {
  if (line.length <= max) return line;
  let end = 0;
  if (graphemes) {
    for (const { index, segment } of graphemes.segment(line.slice(0, max + 32))) {
      if (index + segment.length > max - 1) break;
      end = index + segment.length;
    }
  } else {
    end = max - 1;
    const unit = line.charCodeAt(end - 1);
    if (unit >= 0xd800 && unit <= 0xdbff) end--; // never half a surrogate pair
  }
  return `${line.slice(0, end).trimEnd()}…`;
}

/** The client box { x0, x1, y0, y1 } of an extent { left, right, top, bottom } around point q. */
function boxAt(q, e) {
  return { x0: q.x - e.left, x1: q.x + e.right, y0: q.y - e.top, y1: q.y + e.bottom };
}

function overlaps(a, b) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

/** Box h is mostly on side s (−1 left, +1 right) of box k. */
function isMine(h, k, s) {
  return (h.x0 + h.x1 - k.x0 - k.x1) * s > 0;
}
