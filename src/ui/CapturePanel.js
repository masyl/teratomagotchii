import './capture.css';
import { h, nextId, section, toggleField } from './dom.js';
import { HandTracker } from '../capture/HandTracker.js';
import { PointSmoother } from '../capture/oneEuro.js';
import { HAND_CONNECTIONS, LANDMARK_COUNT, Retargeter, averagePoints, fromMediaPipe } from '../capture/retarget.js';
import { customPoses } from '../capture/customPoses.js';

/** The pose the glove shows while it follows the camera, and the one a capture freezes. */
const LIVE_POSE = {
  id: 'capture-live',
  label: 'Live camera',
  glyph: '📷',
  pack: 'mine',
  tags: [],
  description: 'The glove follows your hand through the camera. The video stays on this device.',
  facing: 'side',
  brief: '',
};
const CAPTURE_ID = 'capture';
/** A capture's description (the stage's details, a saved pose). */
const captureDescription = (hand) => (hand ? `Captured from your ${hand} hand${hand === 'left' ? ', mirrored' : ''}.` : 'Captured from the camera.');
/** While following, an open editor shows the live angles this often (s). */
const EDITOR_REFRESH = 0.1;

/** A capture averages the filtered landmarks of the last AVERAGE s (≈ 12 frames at 30 fps). */
const AVERAGE = 0.4;
const COUNTDOWN = 3;
/** The camera turns itself off after this long without a hand (s). */
const IDLE_STOP = 60;
/** No video frame for this long (s): the camera is stalled (a muted track); checked every WATCH s. */
const STALL = 3;
const WATCH = 1;
/** A hand missing this long (s) is "lost": announced, its filters and history reset. */
const LOST_AFTER = 0.6;
/** Auto handedness switches after the other label is seen this many frames in a row at ≥ HAND_SCORE. */
const HAND_SWITCH_FRAMES = 10;
const HAND_SCORE = 0.8;
/** Crop to the hand: the hand's box × CROP_MARGIN fills the preview, zoomed at most CROP_MAX ×. */
const CROP_MARGIN = 1.9;
const CROP_MAX = 3;

const ERRORS = {
  unsupported: 'This browser cannot open a camera on this page (it needs HTTPS or localhost).',
  denied: 'Camera blocked. Allow it from the address bar, then try again.',
  'no-camera': 'No camera found.',
  busy: 'The camera is in use by another app.',
  model: 'The hand model could not download. Check the connection and try again.',
  runtime: 'Hand tracking cannot run on this device’s graphics. Try another browser.',
  disconnected: 'The camera went away (unplugged, or its permission was taken back).',
};
const HANDS = [
  ['auto', 'Auto'],
  ['right', 'Right'],
  ['left', 'Left'],
];

/**
 * The "Capture" panel section: make a pose with your own hand. "Use my camera" starts the camera
 * and MediaPipe's hand landmarker (src/capture/HandTracker.js, loaded only then); a small mirrored
 * preview shows the 21 landmarks, cropped to the hand; the main model follows the hand live
 * (1€-filtered world landmarks → src/capture/retarget.js → poseController, no 'pose' event per
 * frame; the editor's unedited draft tracks it). Choosing another pose, or editing the live one,
 * pauses following; switching it off or stopping the camera leaves the last frame as a capture.
 * Emotes play over the live glove (one pose object per follow session, updated in place).
 * "Capture in 3" counts down, averages the last 0.4 s and puts the result on the stage as
 * the pose editor's base, to tune and copy as JSON; until it is saved, "Show capture" brings it
 * back (with its edits) after another pose was chosen. "Save to Mine" keeps the editor's pose in
 * this browser (src/capture/customPoses.js); on a Mine pose, "Save" updates it in place and "Save
 * as new" makes a copy. A right hand is kept as the camera saw it; a left hand is mirrored onto
 * the right-hand glove, so it moves like a reflection.
 */
export function captureSection(app, editor) {
  return new CapturePanel(app, editor).el;
}

class CapturePanel {
  constructor(app, editor) {
    this.app = app;
    this.editor = editor;
    this.mine = customPoses(app);
    this.retargeter = new Retargeter();
    this.smoother = new PointSmoother(LANDMARK_COUNT);
    /** Filtered camera-frame landmarks of the last AVERAGE s: { t, points, hand }. */
    this.history = [];
    /** The last retarget (the live pose's angles, the next solve's hint). */
    this.live = null;
    /** Handedness: the user's choice ('auto' | 'right' | 'left') and what auto decided. */
    this.handMode = 'auto';
    this.autoHand = null;
    this._otherFrames = 0;
    this.hand = null;
    this.follow = true;
    this.crop = true;
    this._own = false;
    this._lastHand = -Infinity;
    this._lastFrame = 0;
    this._lostSaid = true;
    this._image = null;
    this._view = { k: 1, x: 0, y: 0 };
    this._countdown = null;
    this._chipAt = 0;
    this._editorAt = -Infinity;
    this._stalled = false;
    this._watchdog = 0;
    /** The live pose of this follow session: one object, updated in place by every frame. */
    this._livePose = null;
    /**
     * The last capture (or an edited live frame) not saved yet: "Show capture" sets it again, and
     * the editor gives back its parked edits (it keeps them for this same pose object).
     */
    this.lastCapture = null;
    /** The Mine pose id the name field was filled for (null: a name of the user's or a default). */
    this._nameFor = null;

    this._build();
    this.tracker = new HandTracker(this.video, {
      onFrame: (result, t) => this._onFrame(result, t),
      onState: (state, detail) => this._onState(state, detail),
    });

    app.on('pose', (pose) => {
      if (!this._own && this.follow && this.tracker.running) {
        // Another pose was chosen (a button, a key, a Mine pose): stop following, keep it on screen.
        if (pose?.id !== LIVE_POSE.id) this._setFollow(false, { message: 'Following paused: a pose was chosen. Switch Follow on to go live again.' });
        // The live pose was edited (a slider, a bone ring): keep the edit, which the next frame would overwrite.
        else if (pose === this.editor.draft) {
          this.lastCapture = this.editor.base; // the edited frame stays reachable (Show capture)
          this._setFollow(false, { message: 'Following paused while you edit. Switch Follow on to go live again (drops the edit).' });
          this.editor.refresh(); // inputs skipped while typing show the frame the edit started from
        }
      }
      this._syncName(pose);
      this._syncSave();
    });
    app.on('settings', ({ key, value }) => {
      if (key === 'ui' && value === false) this.stop();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.tracker.state !== 'off' && this.tracker.state !== 'error') this.stop('Camera off while the tab was hidden.');
    });
    this.mine.onChange(() => this._renderMine());
    this._renderMine();
    this._onState('off');
  }

  /** Camera off; `message` replaces the status. */
  stop(message = '') {
    this._cancelCountdown();
    this.tracker.stop();
    if (message) this._say(message);
  }

  // ── DOM ──────────────────────────────────────────────────────────────────────────────────────

  _build() {
    this.cameraButton = h('button', { type: 'button', class: 'bb-btn bb-btn--ink', onclick: () => this._toggleCamera() }, 'Use my camera');
    this.captureButton = h('button', { type: 'button', class: 'bb-btn', onclick: () => this._toggleCountdown() }, `Capture in ${COUNTDOWN}`);
    this.showCaptureButton = h(
      'button',
      { type: 'button', class: 'bb-btn bb-capture-back', hidden: true, title: 'Show the last capture again, with its edits', onclick: () => this._showLastCapture() },
      'Show capture',
    );

    this.video = h('video', { class: 'bb-capture-video', muted: true, playsinline: true, autoplay: true, 'aria-hidden': 'true' });
    this.video.muted = true;
    this.video.addEventListener('loadedmetadata', () => this._fitFrame());
    this.canvas = h('canvas', { class: 'bb-capture-marks', 'aria-hidden': 'true' });
    this.media = h('div', { class: 'bb-capture-media' }, this.video, this.canvas);
    this.chip = h('span', { class: 'bb-capture-chip' }, 'Camera on');
    this.count = h('span', { class: 'bb-capture-count', 'aria-hidden': 'true' });
    this.frame = h(
      'div',
      { class: 'bb-capture-frame', role: 'img', 'aria-label': 'Camera preview', hidden: true },
      this.media,
      this.chip,
      this.count,
    );
    new ResizeObserver(() => this._sizeCanvas()).observe(this.frame);

    this.status = h('p', { class: 'bb-capture-status', role: 'status' });
    this.progress = h('progress', { class: 'bb-capture-progress', max: 1, hidden: true, 'aria-label': 'Hand model download' });

    const handLabel = nextId('capture-hand');
    this.handButtons = HANDS.map(([id, label]) =>
      h(
        'button',
        {
          type: 'button',
          class: 'bb-seg-btn',
          dataset: { hand: id },
          'aria-pressed': String(id === this.handMode),
          onclick: () => this._setHandMode(id),
        },
        label,
      ),
    );
    this.followToggle = toggleField({ label: 'Follow my hand', checked: this.follow, onchange: (v) => this._setFollow(v, { freeze: true }) });
    this.cropToggle = toggleField({
      label: 'Crop to hand',
      checked: this.crop,
      onchange: (v) => {
        this.crop = v;
      },
    });

    /** What matters only while the camera runs: which hand, follow, crop. */
    this.controls = h(
      'div',
      { class: 'bb-capture-controls', hidden: true },
      h(
        'div',
        { class: 'bb-field' },
        h('span', { class: 'bb-field-label', id: handLabel }, 'Hand'),
        h('div', { class: 'bb-seg bb-capture-hands', role: 'group', 'aria-labelledby': handLabel }, this.handButtons),
      ),
      h('div', { class: 'bb-toggles' }, this.followToggle.el, this.cropToggle.el),
      h('p', { class: 'bb-capture-note' }, 'Show your left hand and the glove moves like your reflection; a right hand is kept as the camera sees it.'),
    );

    // Mine
    const nameId = nextId('capture-name');
    this.nameInput = h('input', { id: nameId, type: 'text', class: 'bb-capture-name', maxlength: '60', autocomplete: 'off', spellcheck: 'false' });
    this.nameInput.value = this._defaultName();
    this.saveButton = h('button', { type: 'button', class: 'bb-btn bb-btn--ink', onclick: () => this._save() }, 'Save to Mine');
    this.saveNewButton = h('button', { type: 'button', class: 'bb-btn', hidden: true, onclick: () => this._save({ asNew: true }) }, 'Save as new');
    this.nameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this._save();
      }
    });
    this.mineTitle = h('p', { class: 'bb-pack-title', id: nextId('mine') });
    this.mineList = h('ul', { class: 'bb-mine-list', 'aria-labelledby': this.mineTitle.id });
    this.downloadButton = h('button', { type: 'button', class: 'bb-btn', onclick: () => this._download() }, 'Download .json');
    this.copyAllButton = h('button', { type: 'button', class: 'bb-btn', onclick: () => this._copy(this.mine.toJSON(), 'All of Mine copied as JSON.') }, 'Copy all');
    this.mineNote = h('p', { class: 'bb-capture-note' });
    this.jsonBox = h('textarea', { class: 'bb-json', readonly: true, rows: 6, 'aria-label': 'Pose JSON', hidden: true });

    this.el = section(
      'Capture',
      { hint: 'your hand → a pose', className: 'bb-capture' },
      h(
        'p',
        { class: 'bb-capture-note bb-capture-privacy' },
        h('strong', {}, 'The video stays on this device.'),
        ' The hand model runs in this tab; its first use downloads it (about 8 MB) from Google’s MediaPipe model storage.',
      ),
      h('div', { class: 'bb-actions' }, this.cameraButton, this.captureButton),
      this.frame,
      this.status,
      this.progress,
      this.controls,
      h(
        'div',
        { class: 'bb-capture-mine' },
        this.mineTitle,
        this.showCaptureButton,
        (this.saveRow = h(
          'div',
          { class: 'bb-capture-save' },
          h('label', { class: 'bb-sr', for: nameId }, 'Name of the pose to save'),
          this.nameInput,
          this.saveButton,
          this.saveNewButton,
        )),
        this.mineList,
        h('div', { class: 'bb-actions' }, this.copyAllButton, this.downloadButton),
        this.mineNote,
        this.jsonBox,
      ),
    );
    this._syncSave();
  }

  _renderMine() {
    const list = this.mine.list;
    this.mineTitle.textContent = `Mine · ${list.length}`;
    this.mineList.replaceChildren(
      ...list.map((pose) => {
        const del = h('button', { type: 'button', class: 'bb-btn bb-mine-btn', 'aria-label': `Delete ${pose.label}` }, 'Delete');
        let armed = null;
        del.addEventListener('click', () => {
          if (!armed) {
            del.textContent = 'Sure?';
            armed = setTimeout(() => {
              armed = null;
              del.textContent = 'Delete';
            }, 3000);
            return;
          }
          clearTimeout(armed);
          this.mine.remove(pose.id);
          this._say(`Deleted “${pose.label}”.`);
        });
        return h(
          'li',
          { class: 'bb-mine-item' },
          // The registered copy (what the grid shows), so the editor gives back its parked edits.
          h('button', { type: 'button', class: 'bb-mine-show', title: `Show ${pose.label}`, onclick: () => this.app.setPose(this._registered(pose)) }, pose.label),
          h(
            'button',
            { type: 'button', class: 'bb-btn bb-mine-btn', 'aria-label': `Copy ${pose.label} as JSON`, onclick: () => this._copy(this.mine.toJSON(pose), `“${pose.label}” copied as JSON.`) },
            'Copy',
          ),
          del,
        );
      }),
    );
    this.mineList.hidden = !list.length;
    this.downloadButton.disabled = !list.length;
    this.copyAllButton.disabled = !list.length;
    this.mineNote.textContent = !this.mine.persistent
      ? 'This browser does not keep Mine (private mode?): copy or download the JSON before leaving.'
      : this.mine.registered
        ? 'Mine is kept in this browser only; its poses also show in the pose grid.'
        : 'Mine is kept in this browser only: copy or download the JSON to keep it elsewhere.';
  }

  // ── camera ───────────────────────────────────────────────────────────────────────────────────

  _toggleCamera() {
    if (this.tracker.state === 'off' || this.tracker.state === 'error') {
      this.tracker.start();
    } else {
      this.stop('Camera off.');
    }
  }

  _onState(state, detail) {
    const off = state === 'off' || state === 'error';
    this.cameraButton.textContent = off ? 'Use my camera' : 'Stop camera';
    this.cameraButton.disabled = false;
    this.frame.hidden = off;
    this.progress.hidden = state !== 'loading';
    if (state === 'loading') {
      if (detail == null) this.progress.removeAttribute('value');
      else this.progress.value = detail;
    }
    this.captureButton.hidden = off;
    this.captureButton.disabled = state !== 'on';
    this.controls.hidden = off;
    if (state === 'starting') this._say('Asking for the camera…');
    else if (state === 'loading' && detail == null && !this._loadingSaid) {
      this._loadingSaid = true;
      this._say('Loading the hand model…');
    } else if (state === 'on') {
      this._lastHand = this._lastFrame = performance.now() / 1000;
      this._lostSaid = true;
      this._stalled = false;
      this._say(`Camera on (${this.tracker.delegate}). Show one hand, palm or back to the camera.`);
    } else if (state === 'error') this._say(ERRORS[detail] ?? ERRORS.model);
    if (state !== 'loading') this._loadingSaid = false;
    // Frames drive the idle stop: a watchdog covers a camera that stops sending them.
    clearInterval(this._watchdog);
    this._watchdog = state === 'on' ? setInterval(() => this._watch(), WATCH * 1000) : 0;
    if (off) {
      if (this.follow) this._freezeLive();
      this._reset();
    }
    this._syncSave();
  }

  /** No frame for STALL s (a muted or frozen camera): say so, and stop after IDLE_STOP without a hand. */
  _watch() {
    const t = performance.now() / 1000;
    if (!this.tracker.running || t - this._lastFrame < STALL) return;
    if (t - this._lastHand > IDLE_STOP) {
      this.stop(t - this._lastFrame > IDLE_STOP ? 'Camera off: no picture for a minute.' : 'Camera off: no hand for a minute.');
      return;
    }
    if (this._stalled) return;
    this._stalled = true;
    this._lostSaid = true; // a hand seen again is announced
    this.hand = null;
    this._image = null;
    this._draw();
    this._describe();
    this._say('The camera sends no picture.');
  }

  _reset() {
    this._cancelCountdown();
    this.history = [];
    this.smoother.reset();
    this.live = null;
    this.autoHand = null;
    this.hand = null;
    this._image = null;
    this._view = { k: 1, x: 0, y: 0 };
    this._applyView();
    this._draw();
    this._describe();
  }

  /** One video frame's result: filter, retarget, show. */
  _onFrame(result, t) {
    this._lastFrame = t;
    this._stalled = false;
    const world = result.worldLandmarks?.[0];
    const image = result.landmarks?.[0];
    if (t - this._chipAt > 0.25) {
      this._chipAt = t;
      this.chip.textContent = `Camera on · ${this.tracker.delegate} ${Math.round(this.tracker.detectMs)} ms`;
    }
    if (!world || world.length < LANDMARK_COUNT || !image) {
      this._image = null;
      if (t - this._lastHand > LOST_AFTER) this._lost(t);
      this._updateView();
      this._draw();
      return;
    }
    if (t - this._lastHand > LOST_AFTER) {
      // A new appearance: start the filters and the handedness from this frame.
      this.smoother.reset();
      this.history = [];
      this.autoHand = null;
    }
    this._lastHand = t;
    const hand = this._decideHand(result.handedness?.[0]?.[0]);
    if (hand !== this.hand || this._lostSaid) {
      this._lostSaid = false;
      this.hand = hand;
      this._say(hand === 'left' ? 'Left hand found: mirrored onto the glove.' : 'Right hand found.');
      this._describe();
    }

    const points = this.smoother.smooth(fromMediaPipe(world), t).map((p) => ({ ...p }));
    this.history.push({ t, points, hand });
    while (this.history.length && this.history[0].t < t - AVERAGE) this.history.shift();
    this.live = this.retargeter.solve(points, { handedness: hand, hint: this.live, hotspot: this.live?.hotspot });
    if (this.follow) {
      this._showLive(this.live);
      this._syncEditor(this.live, t);
    }

    this._image = image;
    this._updateView();
    this._draw();
  }

  _lost(t) {
    if (!this._lostSaid) {
      this._lostSaid = true;
      this.hand = null;
      this._say('No hand in view.');
      this._describe();
    }
    if (t - this._lastHand > IDLE_STOP) this.stop('Camera off: no hand for a minute.');
  }

  /** Auto: MediaPipe's label (the hand as the camera sees it), switching only after a steady run of the other. */
  _decideHand(category) {
    if (this.handMode !== 'auto') return this.handMode;
    const seen = String(category?.categoryName ?? 'Right').toLowerCase() === 'left' ? 'left' : 'right';
    if (!this.autoHand) {
      this.autoHand = seen;
      this._otherFrames = 0;
    } else if (seen !== this.autoHand && (category?.score ?? 0) >= HAND_SCORE) {
      if (++this._otherFrames >= HAND_SWITCH_FRAMES) {
        this.autoHand = seen;
        this._otherFrames = 0;
      }
    } else this._otherFrames = 0;
    return this.autoHand;
  }

  _setHandMode(mode) {
    this.handMode = mode;
    for (const b of this.handButtons) b.setAttribute('aria-pressed', String(b.dataset.hand === mode));
    this.live = null; // no hint across a mirror
  }

  /**
   * The glove shows `result`. The first frame (or, with `announce`, this one) goes through
   * app.setPose (a 'pose' event: the name on the stage, a fresh editor draft), the next ones
   * straight to the pose controller (no event per frame).
   */
  _showLive(result, { announce = false } = {}) {
    // One pose object per follow session: the motion layers see the same base pose, so an emote
    // plays over the live glove instead of being cut by every frame (a new pose interrupts it).
    const fresh = announce || !this._livePose || this.app.poseController.pose !== this._livePose;
    if (fresh) this._livePose = { ...LIVE_POSE };
    const pose = this._livePose;
    pose.hotspot = result.hotspot;
    pose.root = result.root;
    pose.joints = result.joints;
    if (fresh) {
      if (this.lastCapture?.id === LIVE_POSE.id) this.lastCapture = null; // going live drops an edited frame
      this._ownPose(() => this.app.setPose(pose, { animate: false }));
      return;
    }
    this.app.poseController.setPose(pose, { animate: false });
    this.app.requestRender();
  }

  /**
   * Keep the editor's unedited live draft on the latest frame (its inputs too, while it is open and
   * not being typed in), so an edit starts from what the glove shows.
   */
  _syncEditor(result, t) {
    const editor = this.editor;
    const draft = editor.draft;
    if (draft?.id !== LIVE_POSE.id || editor.edited) return;
    draft.root.splice(0, 3, ...result.root);
    for (const [name, angles] of Object.entries(result.joints)) draft.joints[name]?.splice(0, 3, ...angles);
    draft.hotspot = result.hotspot;
    const focus = document.activeElement;
    const typing = editor.el.contains(focus) && focus.matches('input:not([type=range]):not([type=checkbox]), select, textarea');
    if (!editor.el.open || typing || t - this._editorAt < EDITOR_REFRESH) return;
    this._editorAt = t;
    editor.refresh();
    // The control methods (Shape, Blend) re-read the draft on a draft change: they follow the hand too.
    editor._emitDraft?.('capture');
  }

  /** Follow the hand or not; with `freeze`, stopping hands the last live frame to the editor. */
  _setFollow(on, { message = '', freeze = false } = {}) {
    if (!on && freeze && this.follow) this._freezeLive();
    const resumed = on && !this.follow;
    this.follow = on;
    this.followToggle.set(on);
    if (on && this.live && this.tracker.running) this._showLive(this.live, { announce: resumed });
    if (message) this._say(message);
    else if (resumed && this.tracker.running) this._say(this.hand ? 'Following your hand.' : 'Following: show your hand.');
    this._syncSave();
  }

  /**
   * The glove keeps the last live frame when following stops: make it a capture, so the stage and
   * the editor (one 'pose' event; the frames before went to the pose controller only) have it.
   */
  _freezeLive() {
    const live = this.live;
    if (!live || !this._livePose || this.app.poseController.pose !== this._livePose) return;
    this._showCapture(this._capturePose(live));
  }

  /** Put a capture on the stage (the editor's base), kept as the last capture until it is saved. */
  _showCapture(pose) {
    this.lastCapture = pose;
    this._ownPose(() => this.app.setPose(pose, { animate: false }));
  }

  /** "Show capture": the last capture again; the editor restores the edits it parked for it. */
  _showLastCapture() {
    const pose = this.lastCapture;
    if (!pose) return;
    if (this.follow && this.tracker.running) this._setFollow(false, { message: 'Showing the last capture. Switch Follow on to go live again.' });
    this._ownPose(() => this.app.setPose(pose));
  }

  /** The pose a capture leaves on the stage and in the editor. */
  _capturePose(result) {
    return {
      id: CAPTURE_ID,
      label: 'Capture',
      glyph: '📷',
      pack: 'mine',
      tags: [],
      description: captureDescription(this.hand),
      hotspot: result.hotspot,
      brief: '',
      root: result.root,
      joints: result.joints,
    };
  }

  // ── capture ──────────────────────────────────────────────────────────────────────────────────

  _toggleCountdown() {
    if (this._countdown) {
      this._cancelCountdown();
      this._say('Capture cancelled.');
      return;
    }
    if (!this.tracker.running) return;
    if (!this.follow) this._setFollow(true);
    let left = COUNTDOWN;
    const tick = () => {
      if (left === 0) {
        this._cancelCountdown();
        this._capture();
        return;
      }
      this._showCount(left);
      this._say(`${left}…`);
      left--;
    };
    this.captureButton.textContent = 'Cancel';
    this._countdown = setInterval(tick, 1000);
    tick();
  }

  _cancelCountdown() {
    clearInterval(this._countdown);
    this._countdown = null;
    this.captureButton.textContent = `Capture in ${COUNTDOWN}`;
    this._showCount(null);
  }

  _showCount(n) {
    this.count.textContent = n == null ? '' : String(n);
    this.count.classList.toggle('bb-capture-count--on', n != null);
    // Restart the pop (none without animation: settings.animate, reduced motion).
    this.count.classList.remove('bb-capture-count--pop');
    if (n != null && this.app.settings.animate !== false) {
      void this.count.offsetWidth;
      this.count.classList.add('bb-capture-count--pop');
    }
  }

  /** Average the last AVERAGE s of the hand, retarget once, freeze it on the stage for the editor. */
  _capture() {
    const now = this._lastFrame;
    const frames = this.history.filter((f) => f.hand === this.hand && f.t >= now - AVERAGE);
    if (!frames.length || now - this._lastHand > 0.25) {
      this._say('No hand to capture. Show your hand and try again.');
      return;
    }
    const result = this.retargeter.solve(averagePoints(frames.map((f) => f.points)), { handedness: this.hand, hint: this.live, hotspot: this.live?.hotspot });
    const pose = this._capturePose(result);
    this._setFollow(false);
    this._showCapture(pose);
    this.editor.el.open = true;
    this.nameInput.value = this._defaultName();
    const guessed = result.confidence.thumb_cmc < 0.5 ? ' The thumb was straight: its twist is a guess.' : '';
    this._say(`Captured (${frames.length} frames). Tune it in Edit pose, then save it to Mine.${guessed}`);
    this._syncSave();
  }

  // ── Mine ─────────────────────────────────────────────────────────────────────────────────────

  _syncSave() {
    if (!this.saveButton) return;
    const following = this.follow && this.tracker?.running;
    const draft = this.editor.draft;
    const mine = !!draft && !!this.mine.get(draft.id);
    this.saveButton.textContent = mine ? 'Save' : 'Save to Mine';
    this.saveButton.disabled = this.saveNewButton.disabled = !draft || following;
    this.saveNewButton.hidden = !mine;
    this.saveRow.classList.toggle('bb-capture-save--mine', mine);
    this.saveButton.title = following ? 'Capture first: the glove is following the camera' : mine ? 'Save the changes to this pose of Mine' : 'Save the pose being edited';
    this.saveNewButton.title = 'Save the pose being edited as a new pose of Mine';
    const capture = this.lastCapture;
    this.showCaptureButton.hidden = !capture || (this.app.settings.pose === capture.id && !following);
  }

  /** The name field follows the Mine pose shown (its name, to rename it), else keeps what was typed. */
  _syncName(pose) {
    const id = pose && this.mine.get(pose.id) ? pose.id : null;
    if (id === this._nameFor) return;
    if (id) this.nameInput.value = this.mine.get(id).label;
    else if (this._nameFor) this.nameInput.value = this._defaultName();
    this._nameFor = id;
  }

  /**
   * Save the editor's pose: a Mine pose is updated in place ("Save": same id, renamed to the name
   * field), anything else (or "Save as new") becomes a new pose of Mine.
   */
  _save({ asNew = false } = {}) {
    if (this.saveButton.disabled) return;
    const editor = this.editor;
    const draft = editor.toPoseObject();
    // An edited live frame: describe the capture, not the live view.
    if (draft.id === LIVE_POSE.id) draft.description = captureDescription(this.hand);
    const current = this.mine.get(draft.id);
    let pose;
    if (current && !asNew) {
      // app.addPose replaces the shown pose, and the editor reloads it as saved.
      this._ownPose(() => {
        pose = this.mine.update(current.id, draft, { label: this.nameInput.value });
      });
      this._say(`Saved “${pose.label}”.`);
    } else {
      pose = this.mine.save(draft, { label: this._freeLabel(this.nameInput.value) });
      // The edits went into the new pose: the one they were made on keeps its own state.
      editor.load(editor.base);
      if (this.lastCapture && draft.id === this.lastCapture.id) this.lastCapture = null;
      this._say(`Saved “${pose.label}” to Mine.`);
    }
    const shown = this._registered(pose);
    if (this.app.poseController.pose !== shown) this._ownPose(() => this.app.setPose(shown, { animate: false }));
    this._nameFor = null; // the field shows the name as saved (trimmed; a blank one kept the old name)
    this._syncName(shown);
    this._syncSave();
  }

  /** The pose the app registered for a Mine pose (the grid's copy), else the stored one. */
  _registered(pose) {
    const added = this.mine.registered ? this.app.getPose(pose.id) : null;
    return added?.id === pose.id ? added : pose;
  }

  _defaultName() {
    const used = new Set(this.mine.list.map((p) => p.label));
    let n = this.mine.list.length + 1;
    while (used.has(`My pose ${n}`)) n++;
    return `My pose ${n}`;
  }

  /** `name`, or with a number after it when a pose of Mine has it already ("My fist 2"). */
  _freeLabel(name) {
    const label = String(name ?? '').trim().slice(0, 60) || this._defaultName();
    const used = new Set(this.mine.list.map((p) => p.label));
    if (!used.has(label)) return label;
    const [, stem, n] = label.match(/^(.*?)(?:\s+(\d+))?$/);
    let k = Number(n ?? 1) + 1;
    while (used.has(`${stem} ${k}`)) k++;
    return `${stem.slice(0, 54)} ${k}`;
  }

  async _copy(text, done) {
    this.jsonBox.value = text;
    try {
      await navigator.clipboard.writeText(text);
      this.jsonBox.hidden = true;
      this._say(done);
    } catch {
      this.jsonBox.hidden = false;
      this.jsonBox.focus();
      this.jsonBox.select();
      this._say('Clipboard unavailable: copy the JSON below.');
    }
  }

  _download() {
    const url = URL.createObjectURL(new Blob([this.mine.toJSON()], { type: 'application/json' }));
    const a = h('a', { href: url, download: 'bye-bye-hands-mine.json', hidden: true });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this._say('Downloading Mine as JSON.');
  }

  // ── preview ──────────────────────────────────────────────────────────────────────────────────

  /** The frame takes the video's aspect ratio. */
  _fitFrame() {
    const { videoWidth: w, videoHeight: h } = this.video;
    if (w && h) this.frame.style.aspectRatio = `${w} / ${h}`;
    this._sizeCanvas();
  }

  _sizeCanvas() {
    const rect = this.frame.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (w && h && (this.canvas.width !== w || this.canvas.height !== h)) {
      this.canvas.width = w;
      this.canvas.height = h;
      this._draw();
    }
  }

  /** The 21 landmarks and their bones over the video (the canvas is mirrored with it). */
  _draw() {
    const c = this.canvas;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    const lm = this._image;
    if (!lm) return;
    const s = c.width / 300; // line widths in preview px at the panel's width
    const at = (i) => [lm[i].x * c.width, lm[i].y * c.height];
    ctx.lineCap = 'round';
    for (const [width, color] of [
      [5 * s, 'rgba(255, 255, 255, 0.9)'],
      [2.2 * s, '#3D5AFE'],
    ]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (const [a, b] of HAND_CONNECTIONS) {
        ctx.moveTo(...at(a));
        ctx.lineTo(...at(b));
      }
      ctx.stroke();
    }
    ctx.lineWidth = 1.5 * s;
    ctx.strokeStyle = '#16141C';
    for (let i = 0; i < LANDMARK_COUNT; i++) {
      ctx.beginPath();
      ctx.arc(...at(i), (i % 4 === 0 ? 3.6 : 2.8) * s, 0, Math.PI * 2);
      ctx.fillStyle = i % 4 === 0 && i > 0 ? '#FF4F9A' : '#FFFFFF';
      ctx.fill();
      ctx.stroke();
    }
  }

  /** Ease the preview's zoom toward the hand's box (mirrored, like the video), or back to the whole frame. */
  _updateView() {
    let goal = { k: 1, x: 0, y: 0 };
    const lm = this._image;
    const rect = this.frame.getBoundingClientRect();
    if (this.crop && lm && rect.width) {
      let x0 = 1;
      let x1 = 0;
      let y0 = 1;
      let y1 = 0;
      for (const p of lm) {
        x0 = Math.min(x0, 1 - p.x);
        x1 = Math.max(x1, 1 - p.x);
        y0 = Math.min(y0, p.y);
        y1 = Math.max(y1, p.y);
      }
      const W = rect.width;
      const H = rect.height;
      const k = Math.min(CROP_MAX, Math.max(1, Math.min(W / ((x1 - x0) * W * CROP_MARGIN), H / ((y1 - y0) * H * CROP_MARGIN))));
      const cx = ((x0 + x1) / 2) * W;
      const cy = ((y0 + y1) / 2) * H;
      goal = {
        k,
        x: Math.min(0, Math.max(W - k * W, W / 2 - k * cx)),
        y: Math.min(0, Math.max(H - k * H, H / 2 - k * cy)),
      };
    }
    const ease = this.app.settings.animate === false ? 1 : 0.18;
    const v = this._view;
    v.k += (goal.k - v.k) * ease;
    v.x += (goal.x - v.x) * ease;
    v.y += (goal.y - v.y) * ease;
    this._applyView();
  }

  _applyView() {
    const v = this._view;
    this.media.style.transform = `translate(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px) scale(${v.k.toFixed(4)})`;
  }

  // ── helpers ──────────────────────────────────────────────────────────────────────────────────

  /** The preview's text alternative. */
  _describe() {
    const found = this.hand ? `, ${this.hand} hand found` : this.tracker?.running ? ', no hand in view' : '';
    this.frame.setAttribute('aria-label', `Camera preview${found}`);
  }

  /** Run fn (an app.setPose of ours) without the 'pose' listener treating it as someone else's choice. */
  _ownPose(fn) {
    this._own = true;
    try {
      fn();
    } finally {
      this._own = false;
    }
  }

  _say(text) {
    if (this.status.textContent !== text) this.status.textContent = text;
  }
}
