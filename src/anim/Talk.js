import * as THREE from 'three';
import { JOINT_INDEX } from './deltaFrame.js';
import { WPM, buildTimeline } from './wordTimeline.js';

/*
 * Talk: the helping hand reads a line aloud. It turns into a "duck beak" in three-quarter view, the
 * bill coming out toward you — the knuckles as the top of the head, the four fingers together as
 * the upper beak, the thumb under them as the lower jaw — aimed at the cursor, and its jaw opens
 * and closes as it reads, while the line shows in a speech bubble (src/ui/SpeechBubble.js).
 *
 * A Talk is a motion layer on the helper (see MotionLayers): over the beak pose it adds the jaw (the
 * fingers lift, the thumb drops), a little nod of the head on each opening, and the aim (aim()):
 * the beak turned to the cursor's side and tipped toward it, eased, in the rig's space. Its clock `t` runs
 * from say(): 'enter' (the beak forms, the bubble pops in), 'reading', 'hold' (mouth closed, the
 * bubble stays to be read), then 'exit' (the bubble goes, the hand returns to its idle pose).
 *
 * The reading follows the line word by word (src/anim/wordTimeline.js, at settings.talkWpm words per
 * minute): one opening per syllable, the mouth shut between words, pauses at commas and sentence
 * ends; `word` is the index of the word being read (onWord tells when it changes, for the bubble's
 * highlight). Deterministic: `timeScale` (0 freezes) and seek(t) put it at any moment, e.g.
 * seek(talk.readStart + talk.timeline.words[i].peak) for word i's first opening.
 */

/**
 * The beak, mouth closed, in three-quarter view, the bill coming out toward you: the hand turned
 * 130° about the vertical from the back-to-the-viewer rest, 40° past profile, so the bill points
 * halfway between the cursor's side and you. A left helper's beak points to screen-right (a right
 * helper's, its mirror, to screen-left: toward the cursor either way). The knuckles are the top of
 * the duck's head, where its googly eyes sit; the wrist its neck; the four fingers, straight and
 * together, bend square at the knuckles as the upper bill; the thumb comes up under them as the
 * lower jaw, along the index side (the side toward you), and meets them along their length (the
 * rig's thumb is short, so this right angle is what lets it reach), twisted so that it drops out
 * under the bill as a clear V when it opens. The palm, which faces where the bill points, is the
 * duck's throat: the bill is tipped down 15° (pitch) and the head tilted 15° toward you (AIM.tilt),
 * so the top of the head and its eyes show and the palm is foreshortened under the bill; the roll
 * keeps the bill level on screen. The Talk layer then aims it at the cursor (aim(), AIM).
 */
export const BEAK = {
  id: 'helper-beak',
  label: 'Talking hand',
  hotspot: 'back_center',
  facing: 'back',
  root: [-15, 130, -8],
  joints: {
    thumb_cmc: [40, -45, -25],
    index_mcp: [90, -6, 0],
    middle_mcp: [90, -1, 0],
    ring_mcp: [90, 4, 0],
    pinky_mcp: [90, 9, 0],
  },
};

/** The jaw wide open, as angle deltas over BEAK: the thumb drops from its base, the bill lifts a little: a V. */
const JAW = {
  index_mcp: [-12, 0, 0],
  middle_mcp: [-12, 0, 0],
  ring_mcp: [-12, 0, 0],
  pinky_mcp: [-12, 0, 0],
  thumb_cmc: [26, 0, 0],
  thumb_mcp: [6, 0, 0],
};
const JAW_DELTAS = Object.entries(JAW).map(([name, delta]) => [JOINT_INDEX.get(name) * 3, delta]);

/** Seconds of each phase around the reading. */
export const TALK_TIMING = { enter: 0.32, hold: 1.4, exit: 0.28 };
/** Reduced motion: the jaw holds this far open while reading (no flapping). */
const STILL_OPEN = 0.35;
/** Below this change of the jaw (0–1) a frame is not redrawn. */
const JAW_EPS = 0.004;
/** The head tips up this much (degrees, about the wrist) with the jaw wide open. */
const HEAD_TILT = 5;
/**
 * Aiming at the cursor (aim()): the beak turns to the side the cursor is on — the turn reaches it
 * fully once the cursor is `side` hand sizes to that side of the helper's followed point, passing
 * the bill through pointing straight at you (yaw 180) on the way, to yaw `far` on the other side
 * (45° past profile there, about the mirror of its own side's 40°: the thumb's jaw is then on the
 * far side of the bill but still drops into view past it, and the head's top, with the eyes, still
 * shows over the fingers) — and tips up or down toward it by `tip` of the cursor's elevation as
 * seen from there (degrees), within `up` and `down`. Both ease at `rate` (1/s); below `eps`
 * (degrees) of change a frame is not redrawn. The whole beak is also
 * tilted `tilt` degrees toward you about the screen's horizontal, whichever way it turns, so the
 * top of the head (the knuckles, the eyes) shows.
 */
export const AIM = { side: 0.45, far: 225, tip: 0.6, up: 26, down: 16, tilt: 15, rate: 5, eps: 0.05 };
/** The beak's turn (degrees) from its own side (yaw BEAK.root[1]) to the other (AIM.far), through yaw 180. */
const TURN = AIM.far - BEAK.root[1];

const _q = new THREE.Quaternion();
const _qt = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

const smoothstep = (u) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * (3 - 2 * v);
};

export class Talk {
  /**
   * @param {object} options
   * @param {object} options.settings  the helper's settings (animate)
   * @param {(phase: string) => void} [options.onPhase]  'enter' | 'reading' | 'hold' | 'exit' | 'done'
   * @param {(index: number) => void} [options.onWord]  the word being read changed (−1: none)
   */
  constructor({ settings, onPhase = null, onWord = null } = {}) {
    this.settings = settings;
    this.onPhase = onPhase;
    this.onWord = onWord;
    /** Index of the word being read (timeline.words), −1 before, between lines and after. */
    this.word = -1;
    /** The line being said, its timeline, the phase and the clock (s since say). */
    this.text = '';
    this.timeline = null;
    this.phase = 'idle';
    this.t = 0;
    /** Clock multiplier: 0 freezes it (tests; see seek()). */
    this.timeScale = 1;
    /** The jaw drawn last frame, 0–1. */
    this.open = 0;
    this._drawn = -1;
    this._seeked = false;
    /** Extra hold (s) asked by linger(). */
    this._linger = 0;
    /**
     * The aim, in the rig's space (so a swap of hands' mirror, at its edge-on moment, changes
     * nothing drawn): `side` −1 (the beak on the rig's left, as BEAK is authored) to +1 (turned to
     * the rig's right), `tip` degrees up; their goals (aim()) and what was drawn last.
     */
    this.side = -1;
    this.tip = 0;
    this.aimGoal = { side: -1, tip: 0 };
    this._aimDrawn = { side: -1, tip: 0, weight: 0 };
  }

  /**
   * Aim the beak at the cursor: `dx`, `dy` (client px, y down) from the helper's followed point to
   * the cursor's, `size` the hand's size (CSS px), `mirrored` whether the rig is drawn mirrored now
   * (a left hand). Sets the goals the layer eases toward (at once without animation).
   */
  aim(dx, dy, size, mirrored) {
    const screen = Math.max(-1, Math.min(1, dx / Math.max(1, AIM.side * size)));
    // BEAK points to the rig's left: screen-left on a right hand, screen-right on a mirrored left one.
    this.aimGoal.side = mirrored ? -screen : screen;
    const elevation = (Math.atan2(-dy, Math.abs(dx)) * 180) / Math.PI;
    this.aimGoal.tip = Math.max(-AIM.down, Math.min(AIM.up, elevation * AIM.tip));
  }

  /** The aim at its goals now (tests, the helper's snap()). */
  snapAim() {
    this.side = this.aimGoal.side;
    this.tip = this.aimGoal.tip;
  }

  /** True when the aim has reached its goals (the helper's `settled`). */
  get aimSettled() {
    return Math.abs(this.side - this.aimGoal.side) * TURN < AIM.eps && Math.abs(this.tip - this.aimGoal.tip) < AIM.eps;
  }

  /**
   * How much of the beak's aim shows, 0–1, from the clock: it comes in over the enter phase as the
   * beak forms and goes out over the exit as the hand returns (the aim is about the beak pose).
   */
  beakWeight(t = this.t) {
    if (!this.active) return 0;
    const { enter, exit } = TALK_TIMING;
    if (this.settings.animate === false) return this.phase === 'exit' ? 0 : 1;
    if (t < enter) return smoothstep(t / enter);
    const out = this.holdEnd;
    return t < out ? 1 : 1 - smoothstep((t - out) / exit);
  }

  /**
   * The aim's rotation about the wrist in the rig's space, `weight` of it: the turn about the
   * vertical (from the beak's side through pointing at the viewer to the other), then the tip up
   * toward the cursor (and the jaw's nod, `nod` degrees) about the horizontal across the beak,
   * whichever way it points, then the tilt toward the viewer (AIM.tilt) about the screen's
   * horizontal (the same in a mirrored holder).
   */
  aimQuaternion(weight, nod = 0, target = new THREE.Quaternion()) {
    const { side, tip } = this._aimDrawn;
    const turn = (TURN * (side + 1)) / 2;
    const yaw = ((BEAK.root[1] + turn) * Math.PI) / 180;
    // The beak points along (−sin yaw, 0, −cos yaw); tipping it up turns it about beak × up.
    _axis.set(Math.cos(yaw), 0, -Math.sin(yaw));
    target.setFromAxisAngle(Y_AXIS, ((turn * weight) * Math.PI) / 180);
    target.premultiply(_qt.setFromAxisAngle(_axis, ((tip * weight + nod) * Math.PI) / 180));
    return target.premultiply(_qt.setFromAxisAngle(X_AXIS, ((AIM.tilt * weight) * Math.PI) / 180));
  }

  /** Ease the aim toward its goals (at once without animation); true if it moved enough to redraw. */
  _stepAim(dt, weight) {
    const k = this.settings.animate === false ? 1 : 1 - Math.exp(-dt * AIM.rate);
    this.side += (this.aimGoal.side - this.side) * k;
    this.tip += (this.aimGoal.tip - this.tip) * k;
    const d = this._aimDrawn;
    const moved = Math.abs(this.side - d.side) * TURN > AIM.eps || Math.abs(this.tip - d.tip) > AIM.eps || Math.abs(weight - d.weight) > 1e-3;
    if (moved) {
      d.side = this.side;
      d.tip = this.tip;
      d.weight = weight;
    }
    return moved;
  }

  get active() {
    return this.phase !== 'idle';
  }

  /** When the reading starts and ends (s on the talk clock). */
  get readStart() {
    return TALK_TIMING.enter;
  }

  get readEnd() {
    return this.readStart + (this.timeline?.duration ?? 0);
  }

  /** When the hold ends and the exit starts (s on the talk clock): TALK_TIMING.hold after the reading, or later (linger()). */
  get holdEnd() {
    return this.readEnd + TALK_TIMING.hold + this._linger;
  }

  /**
   * Keep the line up (the beak, the bubble, the googly eyes) at least `seconds` more from now: the
   * hold lasts until then if it would end sooner. Not once the exit has started.
   */
  linger(seconds) {
    if (!this.active || this.phase === 'exit') return;
    this._linger = Math.max(this._linger, this.t + seconds - this.readEnd - TALK_TIMING.hold);
  }

  /** Say `text` from the top, at settings.talkWpm. */
  start(text) {
    this.text = String(text);
    this.timeline = buildTimeline(this.text, { wpm: this.settings.talkWpm ?? WPM.default });
    this.t = 0;
    this._linger = 0;
    this.snapAim(); // aimed from the start: the aim comes in with the beak (beakWeight)
    this._setWord(-1);
    this._setPhase('enter');
  }

  /**
   * A new reading speed mid-line: the timeline is rebuilt, and the clock scaled so the reading goes
   * on from the same point of the same word (every duration is a multiple of the word unit).
   */
  retime(wpm) {
    if (!this.timeline) return;
    const old = this.timeline;
    const next = buildTimeline(this.text, { wpm });
    if (next.unit === old.unit) return;
    const start = this.readStart;
    if (this.t > start + old.duration) this.t += next.duration - old.duration; // in the hold or later (the linger keeps its length)
    else if (this.t > start) this.t = start + (this.t - start) * (next.unit / old.unit);
    this.timeline = next;
    this._seeked = true;
    this._syncPhase();
  }

  /** Stop at once: the exit phase (the bubble goes, the hand returns). */
  stop() {
    if (this.phase === 'idle' || this.phase === 'exit') return;
    this.t = Math.max(this.t, this.holdEnd);
    this._setWord(-1);
    this._setPhase('exit');
  }

  /** Put the clock at t (s since say); with timeScale 0, frames can be captured exactly. */
  seek(t) {
    if (!this.active) return;
    this.t = Math.max(0, t);
    this._seeked = true;
    this._syncPhase();
  }

  /** Advance the clock and the phases. */
  step(dt) {
    if (!this.active) return;
    this.t += dt * this.timeScale;
    this._syncPhase();
  }

  /** The word being read at clock time t (−1 outside the reading). */
  wordAt(t = this.t) {
    if (!this.timeline || t < this.readStart || t >= this.readEnd) return -1;
    return this.timeline.wordAt(t - this.readStart);
  }

  /** The jaw at the clock now, 0–1.15 (held still without animation). */
  jaw() {
    if (this.phase !== 'reading' || !this.timeline) return 0;
    if (this.settings.animate === false) return STILL_OPEN;
    return this.timeline.open(this.t - this.readStart);
  }

  /**
   * MotionLayers hook: the jaw over the base pose, and the beak aimed at the cursor (turned to its
   * side, tipped toward it) with a nod of the head on each opening.
   */
  update(dt, base, frame) {
    if (!this.active) {
      this.open = 0;
      this._drawn = -1;
      this._aimDrawn.weight = 0;
      return { active: false, moving: false };
    }
    const open = (this.open = this.jaw());
    const weight = this.beakWeight();
    let moving = this._seeked || Math.abs(open - this._drawn) > JAW_EPS;
    this._seeked = false;
    if (moving) this._drawn = open;
    if (this._stepAim(dt, weight)) moving = true;
    const k = this._drawn;
    for (const [o, delta] of JAW_DELTAS) {
      frame.a[o] += delta[0] * k;
      frame.a[o + 1] += delta[1] * k;
      frame.a[o + 2] += delta[2] * k;
    }
    // In the rig's space (the holder mirrors a left hand), so it holds through a swap of hands mid-line.
    frame.q.premultiply(this.aimQuaternion(this._aimDrawn.weight, HEAD_TILT * k, _q));
    return { active: k > 0 || this._aimDrawn.weight > 0, moving };
  }

  _syncPhase() {
    const { enter, exit } = TALK_TIMING;
    const t = this.t;
    let phase;
    if (t < enter) phase = 'enter';
    else if (t < this.readEnd) phase = 'reading';
    else if (t < this.holdEnd) phase = 'hold';
    else if (t < this.holdEnd + exit) phase = 'exit';
    else phase = 'idle';
    if (phase !== this.phase) this._setPhase(phase);
    this._setWord(phase === 'reading' ? this.wordAt(t) : -1);
  }

  _setWord(index) {
    if (index === this.word) return;
    this.word = index;
    this.onWord?.(index);
  }

  _setPhase(phase) {
    this.phase = phase;
    this.onPhase?.(phase === 'idle' ? 'done' : phase);
  }
}
