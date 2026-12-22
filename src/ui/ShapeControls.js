import { h, nextId, paintRange } from './dom.js';
import { applyShape, fingerFitError, fitShape, graspShape, graspOf, SHAPE_RANGES, withCurl } from '../control/fingerModel.js';
import { DraftWatch } from '../control/draftWatch.js';
import { FINGERS } from '../rig/spec.js';

const NAMES = { index: 'Index', middle: 'Middle', ring: 'Ring', pinky: 'Pinky' };
/** A finger the model misses by more than this (degrees of flex) is marked ≈. */
const APPROX = 5;
/** A draft changing in place (the live camera) is read again at most this often (ms). */
const WATCH_MS = 100;

const plain = (v) => v + 0; // −0 → 0
const pct = (v) => `${plain(Math.round(v * 100))} %`;
const deg = (v) => `${v > 0.5 ? '+' : ''}${plain(Math.round(v))}°`;
const FORMATS = {
  grasp: pct,
  curl: pct,
  cup: pct,
  bend: pct,
  fan: (v) => `${v > 0.005 ? '+' : ''}${plain(Number(v.toFixed(2)))}×`,
  oppose: (v) => (Math.abs(v) < 0.005 ? '0' : v < 0 ? `in ${pct(-v)}` : `out ${pct(v)}`),
  tuck: (v) => (Math.abs(v) < 0.005 ? '0' : v > 0 ? `tuck ${pct(v)}` : `roll ${pct(-v)}`),
  knuckle: deg,
  spread: deg,
};
const STEPS = { grasp: 0.01, curl: 0.01, cup: 0.01, bend: 0.01, fan: 0.05, oppose: 0.01, tuck: 0.01, knuckle: 1, spread: 1 };

/** The parameter a field key names: 'fan', 'thumb.bend', 'index.curl'. */
function read(p, key) {
  const [owner, name] = key.split('.');
  if (!name) return owner === 'grasp' ? graspOf(p) : p[owner];
  return owner === 'thumb' ? p.thumb[name] : p.fingers[owner][name];
}

/**
 * The parameters a gesture from `p0` gives with field `key` at `value` (`from`: where its slider
 * started): Grasp closes or opens the whole hand, a Curl opens or closes its finger (opening lets
 * go of the detail the curl explained), any other sets its one value.
 */
function moved(p0, key, value, from) {
  if (key === 'grasp') return graspShape(p0, value, from);
  const [owner, name] = key.split('.');
  return name === 'curl' ? withCurl(p0, owner, value) : withValue(p0, key, value);
}

/** A copy of parameters `p` with one parameter set (Grasp is not one: see graspShape). */
function withValue(p, key, value) {
  const q = { fingers: Object.fromEntries(FINGERS.map((f) => [f, { ...p.fingers[f] }])), fan: p.fan, cup: p.cup, thumb: { ...p.thumb } };
  const [owner, name] = key.split('.');
  if (!name) q[owner] = value;
  else if (owner === 'thumb') q.thumb[name] = value;
  else q.fingers[owner][name] = value;
  return q;
}

/**
 * The Shape control method ("Curl & spread", postural synergies; src/control/fingerModel.js): a
 * few sliders that each move a coordinated part of the hand — Grasp (the whole hand closes toward
 * a fist), Fan, Cup, the thumb's Oppose and Bend, a Curl per finger, and per-finger Tuck, Knuckle
 * and Spread in a disclosure. Values are read back from the draft whenever it changes elsewhere
 * (a pose, a slider, a ring, Tips; the live camera, which writes it in place, at 10 Hz). A gesture
 * (a slider pressed, or one key step) writes the draft as D₀ + f(P) − f(P₀) from where it started,
 * through PoseEditor.setJoints (so the joint sliders, the "edited" badge and Copy JSON follow);
 * a Curl or Grasp that opens a finger lets go of the detail its curl explained, so 0 straightens
 * it. Moved back to its start it restores the draft exactly, and Escape while a slider is held
 * cancels it. The hand holds still meanwhile.
 */
export class ShapeControls {
  constructor(app, editor) {
    this.app = app;
    this.editor = editor;
    this.active = false;
    /** The parameters shown (fitted from the draft, or being dragged). */
    this.params = null;
    /** The gesture in progress: { field, base, p0, from, before, edited }, or null. */
    this.gesture = null;
    /** Escape cancelled the held slider: ignore it until it is released. */
    this.cancelled = null;
    /** Fields by key: { key, input, output, shown }. */
    this.fields = new Map();
    this.approx = new Map();
    /** The draft as last read or written here (DraftWatch), and when a change was last read. */
    this.seen = new DraftWatch();
    this._readAt = -Infinity;

    const group = (title) => h('p', { class: 'bb-control-group' }, title);
    const fingers = FINGERS.map((f) => {
      const mark = h('span', { class: 'bb-approx', hidden: true, title: 'This finger has detail Shape does not describe; moving it keeps that detail.' }, '≈');
      this.approx.set(f, mark);
      return this._field(`${f}.curl`, [NAMES[f], mark], `${NAMES[f]} curl`, SHAPE_RANGES.curl);
    });
    const details = FINGERS.map((f) =>
      h(
        'fieldset',
        { class: 'bb-joint bb-shape-finger' },
        h('legend', { class: 'bb-label' }, NAMES[f]),
        this._field(`${f}.tuck`, 'Tuck', `${NAMES[f]} tuck`, SHAPE_RANGES.tuck),
        this._field(`${f}.knuckle`, 'Knuckle', `${NAMES[f]} knuckle`, SHAPE_RANGES.knuckle),
        this._field(`${f}.spread`, 'Spread', `${NAMES[f]} spread`, SHAPE_RANGES.spread),
      ),
    );
    this.body = h(
      'fieldset',
      { class: 'bb-shape' },
      h('legend', { class: 'bb-sr' }, 'Shape'),
      group('Hand'),
      this._field('grasp', 'Grasp', 'Grasp: close the whole hand', SHAPE_RANGES.grasp),
      this._field('fan', 'Fan', 'Fan: spread the fingers', SHAPE_RANGES.fan),
      this._field('cup', 'Cup', 'Cup the palm', SHAPE_RANGES.cup),
      group('Thumb'),
      this._field('thumb.oppose', 'Oppose', 'Thumb opposition: in across the palm, or out', SHAPE_RANGES.oppose),
      this._field('thumb.bend', 'Bend', 'Thumb bend', SHAPE_RANGES.bend),
      group('Curl'),
      fingers,
      h(
        'details',
        { class: 'bb-digit bb-shape-more' },
        h('summary', {}, h('span', { class: 'bb-chevron', 'aria-hidden': 'true', html: '<svg viewBox="0 0 10 10" width="10" height="10"><path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' }), 'Tuck, knuckle, spread', h('span', { class: 'bb-hint' }, 'per finger')),
        h('div', { class: 'bb-digit-body' }, details),
      ),
    );
    this.el = h('div', { class: 'bb-control-body', hidden: true }, this.body);

    editor.onDraft((draft, source) => {
      this.seen.take(draft);
      if (!this.active || source === 'shape') return;
      this.gesture = null; // the draft moved under the gesture (a pose switch): start again from it
      this.sync();
    });
    // A draft written in place, with no onDraft (the live camera while following): read it again.
    app.addUpdater(() => this._watch());
    app.on('settings', ({ key }) => {
      if (key === 'ragdoll') this._lock();
    });
    // Window capture: before the ragdoll's Escape, which stands aside for a prevented event.
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || !this.gesture || !this._held || event.defaultPrevented) return;
        event.preventDefault();
        this._cancel();
      },
      { capture: true },
    );
  }

  /** Shown (the Shape method is chosen) or hidden. */
  setActive(on) {
    this.active = on;
    this.el.hidden = !on;
    this.gesture = null;
    if (on) this.sync();
    this._lock();
  }

  /** Read the parameters back from the draft and show them (no write). */
  sync() {
    const draft = this.editor.draft;
    this.seen.take(draft);
    if (!draft) return;
    this.params = fitShape(draft.joints, this.params);
    this._showAll();
    for (const f of FINGERS) this.approx.get(f).hidden = fingerFitError(draft.joints, f) <= APPROX;
  }

  /**
   * Each frame: a draft that changed with no onDraft (written in place) is read again, at most
   * every WATCH_MS while it keeps changing, and only while the editor shows these sliders.
   */
  _watch() {
    if (!this.active || this._held || !this.editor.el.open) return;
    const now = performance.now();
    if (now - this._readAt < WATCH_MS || !this.seen.changed(this.editor.draft)) return;
    this._readAt = now;
    this.gesture = null;
    this.sync();
  }

  // ── gestures ─────────────────────────────────────────────────────────────────────────────────

  _input(field) {
    if (this.cancelled === field) {
      this._set(field, this.gesture?.from ?? read(this.params, field.key));
      return;
    }
    if (this.editor.jointsLocked || !this.editor.draft || !this.params) return;
    if (this.gesture && this.gesture.field !== field) this.gesture = null;
    if (!this.gesture && this.seen.changed(this.editor.draft)) {
      // The draft moved in place since it was read (a camera frame): start from it as it is now.
      const value = field.input.value;
      this.sync();
      field.input.value = value;
    }
    const g = (this.gesture ??= this._begin(field));
    const value = Number(field.input.value);
    const p = moved(g.p0, field.key, value, g.from);
    this.params = p;
    this.editor.setJoints(applyShape(g.base, g.p0, p), { source: 'shape' });
    field.output.textContent = FORMATS[this._kind(field.key)](value);
    field.input.setAttribute('aria-valuetext', field.output.textContent);
    paintRange(field.input);
    this._showAll(field);
  }

  /**
   * A gesture starts from the draft now and the parameters shown, the moved one at the value its
   * slider shows (snapped to its step), so that value written back gives the draft exactly.
   */
  _begin(field) {
    const joints = this.editor.draft.joints;
    return {
      field,
      base: Object.fromEntries(Object.entries(joints).map(([k, v]) => [k, [...v]])),
      p0: field.key === 'grasp' ? this.params : withValue(this.params, field.key, field.shown),
      from: field.shown,
      before: this.params,
      edited: this.editor.edited,
    };
  }

  /** The slider was released (or a key step taken): the gesture ends, the values are read again. */
  _commit(field) {
    if (this.cancelled === field) return;
    if (this.gesture?.field !== field) return;
    this.gesture = null;
    this.sync();
  }

  /** Escape while a slider is held: the draft goes back to where the gesture found it. */
  _cancel() {
    const g = this.gesture;
    this.gesture = null;
    this.cancelled = g.field;
    this.editor.setJoints(g.base, { edited: g.edited, source: 'shape' });
    this.params = g.before;
    this._showAll();
  }

  /** Hold the hand still (no re-centring) and remember the press until the pointer is released. */
  _press() {
    if (this._held) return;
    const release = this.app.poseController.holdLayout();
    this._held = true;
    const end = () => {
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
      this._held = false;
      release();
      if (this.cancelled) {
        this.cancelled = null;
        this.sync();
      } else if (this.gesture) {
        this._commit(this.gesture.field);
      }
    };
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
  }

  // ── display ──────────────────────────────────────────────────────────────────────────────────

  _kind(key) {
    return key.includes('.') ? key.split('.')[1] : key;
  }

  _showAll(except = null) {
    if (!this.params) return;
    for (const field of this.fields.values()) if (field !== except) this._set(field, read(this.params, field.key));
  }

  _set(field, value) {
    field.input.value = String(value);
    field.shown = Number(field.input.value); // snapped to the step: where a gesture starts
    field.output.textContent = FORMATS[this._kind(field.key)](value);
    field.input.setAttribute('aria-valuetext', field.output.textContent);
    paintRange(field.input);
  }

  /** While the ragdoll is on it writes every finger joint: the sliders are disabled. */
  _lock() {
    this.body.disabled = !!this.app.settings.ragdoll;
  }

  _field(key, label, name, [min, max]) {
    const id = nextId('shape');
    const kind = this._kind(key);
    const input = h('input', { id, type: 'range', class: 'bb-range', min: String(min), max: String(max), step: String(STEPS[kind]), 'aria-label': name });
    const output = h('output', { class: 'bb-value', for: id });
    const field = { key, input, output, shown: 0 };
    this.fields.set(key, field);
    input.addEventListener('pointerdown', () => this._press());
    input.addEventListener('input', () => this._input(field));
    input.addEventListener('change', () => this._commit(field));
    return h('div', { class: 'bb-field' }, h('label', { class: 'bb-field-label', for: id }, label), input, output);
  }
}
