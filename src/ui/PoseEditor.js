import { h, nextId, paintRange } from './dom.js';
import { digitOf, facingOfRoot, markerLabel, poseGlyph, poseLabel } from './labels.js';
import { rememberDetails } from './panelState.js';

const AXES = ['flex', 'spread', 'twist'];
const FACING_AXES = ['pitch', 'yaw', 'roll'];
const FACING_RANGE = [-180, 180];
const DIGIT_NAMES = { thumb: 'Thumb', index: 'Index', middle: 'Middle', ring: 'Ring', pinky: 'Pinky', palm: 'Palm' };
/** Keys of a pose file, in file order (docs/ARCHITECTURE.md, "Poses"). */
const POSE_KEYS = ['id', 'label', 'glyph', 'pack', 'sets', 'motion', 'tags', 'description', 'hotspot', 'facing', 'brief', 'root', 'joints'];
/** Keys of a pose added at runtime that a pose file does not have (its picture). */
const RUNTIME_KEYS = ['thumbSrc'];

const CHEVRON = '<svg viewBox="0 0 10 10" width="10" height="10"><path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const chevron = () => h('span', { class: 'bb-chevron', 'aria-hidden': 'true', html: CHEVRON });

/** For display only: the draft and the copied JSON keep every digit. */
const round = (v) => Math.round(v * 10) / 10 + 0;
const plain = (v) => v + 0; // -0 → 0
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

/** Pretty JSON with number arrays kept on one line, like the pose files. Undefined values are left out. */
function stringify(value, indent = '') {
  if (Array.isArray(value)) return `[${value.map((v) => JSON.stringify(v) ?? 'null').join(', ')}]`;
  if (value && typeof value === 'object') {
    const inner = `${indent}  `;
    const items = Object.entries(value)
      .filter(([, v]) => v !== undefined && typeof v !== 'function')
      .map(([k, v]) => `${inner}${JSON.stringify(k)}: ${stringify(v, inner)}`);
    return items.length ? `{\n${items.join(',\n')}\n${indent}}` : '{}';
  }
  return JSON.stringify(value) ?? 'null';
}

/**
 * "Edit pose": live sliders for the facing and every joint, a hotspot picker, copy-as-JSON and
 * revert. Edits are applied through app.setPose(draft, { animate: false }), which also stops any
 * running transition. Unsaved edits are kept per pose: switching poses (buttons, keys, code) and
 * coming back restores them; only Revert discards them. While the ragdoll is on (it writes every
 * finger joint) the joint sliders are disabled, with a hint.
 */
export class PoseEditor {
  constructor(app) {
    this.app = app;
    this.skeleton = app.rig.skeleton;
    this.base = null;
    this.draft = null;
    this.edited = false;
    /** Inputs keyed 'root.0' or '<joint>.<axis>', each { range, number, limits }. */
    this.fields = new Map();
    /** Edited drafts of the poses not on screen, by pose id: { base, draft }. */
    this.unsaved = new Map();
    /** onDraft() listeners: fn(draft, source) after every change of the draft. */
    this._draftListeners = new Set();

    this.status = h('p', { class: 'bb-editor-status', role: 'status' });
    this.jsonBox = h('textarea', { class: 'bb-json', readonly: true, rows: 8, 'aria-label': 'Pose JSON', hidden: true });
    this.hotspotSelect = this._hotspotSelect();
    this.summaryPose = h('span', { class: 'bb-editor-pose' });
    this.editedBadge = h('span', { class: 'bb-badge', hidden: true }, 'edited');
    /** True while the ragdoll is on: joint sliders disabled, setJoint() ignored. */
    this.jointsLocked = false;
    this.lockHint = h('p', { class: 'bb-hint', hidden: true }, 'Ragdoll on — turn it off (Esc) to edit the joints');

    const facing = h(
      'fieldset',
      { class: 'bb-joint bb-joint--facing' },
      h('legend', { class: 'bb-label' }, 'Facing'),
      FACING_AXES.map((axis, i) => this._row(`root.${i}`, axis, FACING_RANGE, 'Facing')),
    );

    const digits = new Map();
    for (const def of this.skeleton.defs) {
      if (!def.limits) continue;
      const digit = digitOf(def.name);
      if (!digits.has(digit)) digits.set(digit, []);
      digits.get(digit).push(def);
    }
    const groups = [...digits].map(([digit, defs]) => {
      const digitName = DIGIT_NAMES[digit] ?? digit;
      return h(
        'details',
        { class: 'bb-digit', open: digit === 'index' },
        h('summary', {}, chevron(), digitName, h('span', { class: 'bb-hint' }, `${defs.length} joints`)),
        h(
          'div',
          { class: 'bb-digit-body' },
          defs.map((def) => {
            const joint = def.name.split('_').slice(1).join(' ').toUpperCase();
            // On screen the summary names the finger; screen readers get it in every name.
            return h(
              'fieldset',
              { class: 'bb-joint', dataset: { joint: def.name } },
              h('legend', { class: 'bb-label' }, h('span', { class: 'bb-sr' }, `${digitName} `), joint),
              AXES.map((axis, i) => this._row(`${def.name}.${i}`, axis, def.limits[i], `${digitName} ${joint}`)),
            );
          }),
        ),
      );
    });

    /** The digits' joint sliders (the control methods move them into a "Joint values" disclosure). */
    this.jointsEl = h('div', { class: 'bb-joint-groups' }, groups);

    const copy = h('button', { type: 'button', class: 'bb-btn bb-btn--ink', onclick: () => this.copyJSON() }, 'Copy pose JSON');
    const revert = h('button', { type: 'button', class: 'bb-btn', onclick: () => this.revert() }, 'Revert');

    this.el = h(
      'details',
      { class: 'bb-sec bb-editor' },
      h('summary', { class: 'bb-editor-summary' }, chevron(), h('span', { class: 'bb-label' }, 'Edit pose'), this.summaryPose, this.editedBadge),
      h(
        'div',
        { class: 'bb-editor-body' },
        h(
          'div',
          { class: 'bb-field bb-field--select' },
          h('label', { class: 'bb-field-label', for: this.hotspotSelect.id }, 'Hotspot', h('span', { class: 'bb-sr' }, ' marker')),
          this.hotspotSelect,
        ),
        facing,
        this.lockHint,
        this.jointsEl,
        h('div', { class: 'bb-actions' }, copy, revert),
        this.status,
        this.jsonBox,
      ),
    );
    rememberDetails(this.el, 'edit-pose'); // closed on a first visit; then as the viewer left it

    app.on('pose', (pose) => {
      if (pose !== this.draft) this._switchTo(pose);
    });
    app.on('settings', ({ key, value }) => {
      if (key === 'ragdoll') this._lockJoints(!!value);
    });
    this._lockJoints(!!app.settings.ragdoll);
    if (app.settings.pose) this.load(app.getPose(app.settings.pose));
  }

  /** Start editing a copy of `pose` (discards unsaved edits). */
  load(pose) {
    this.base = pose;
    this.draft = {
      ...pose,
      root: [...(pose.root ?? [0, 0, 0])],
      joints: Object.fromEntries(this.skeleton.joints.map((name) => [name, [...(pose.joints?.[name] ?? [0, 0, 0])]])),
    };
    this._setEdited(false);
    this.jsonBox.hidden = true;
    this.status.textContent = '';
    this.refresh();
    this._emitDraft('load');
  }

  /** Push the draft's values into every input. */
  refresh() {
    const d = this.draft;
    if (!d) return;
    this.summaryPose.textContent = poseLabel(d);
    this.hotspotSelect.value = d.hotspot;
    for (const [key, field] of this.fields) this._show(field, this._read(key));
  }

  /**
   * Set joint `name` of the draft to `angles` ([flex, spread, twist], each clamped to its limits)
   * and apply it live, like moving its sliders (the bones' rotation rings use this). `edited`
   * false puts back an unedited draft (a cancelled drag). Ignored while the ragdoll is on.
   */
  setJoint(name, angles, { edited = true } = {}) {
    if (this.jointsLocked || !this.draft?.joints[name]) return;
    angles.forEach((value, i) => {
      const key = `${name}.${i}`;
      const field = this.fields.get(key);
      const v = clamp(value, field.limits);
      this._write(key, v);
      this._show(field, v);
    });
    this._apply(edited);
  }

  /**
   * Set several joints at once ({ name: [flex, spread, twist] }), and the facing too if `root`
   * ([pitch, yaw, roll]) is given, and apply them in one app.setPose, like setJoint: the control
   * methods' writes (src/ui/ControlPanel.js). A value equal to the draft's is kept as it is; a
   * changed one is clamped to its limits. `source` names the writer for onDraft listeners.
   * Ignored while the ragdoll is on.
   */
  setJoints(map, { edited = true, source = 'joints', root = null } = {}) {
    if (this.jointsLocked || !this.draft) return;
    const entries = Object.entries(map);
    if (root) entries.push(['root', root]);
    for (const [name, angles] of entries) {
      if (name !== 'root' && !this.draft.joints[name]) continue;
      angles.forEach((value, i) => {
        const key = `${name}.${i}`;
        const field = this.fields.get(key);
        const v = value === this._read(key) ? value : clamp(value, field.limits);
        this._write(key, v);
        this._show(field, v);
      });
    }
    this._apply(edited, source);
  }

  /**
   * fn(draft, source) after every change of the draft: 'joints' (sliders, rings), 'facing',
   * 'hotspot', 'load' (a pose switch, a revert) or the source a setJoints() named. Returns off().
   */
  onDraft(fn) {
    this._draftListeners.add(fn);
    return () => this._draftListeners.delete(fn);
  }

  /** Mark joint `name`'s sliders (null: none) and, with the panel shown, open and scroll to them. */
  focusJoint(name) {
    for (const el of this.el.querySelectorAll('.bb-joint--selected')) el.classList.remove('bb-joint--selected');
    const fieldset = name ? this.el.querySelector(`.bb-joint[data-joint="${name}"]`) : null;
    if (!fieldset) return;
    fieldset.classList.add('bb-joint--selected');
    if (this.el.closest('[hidden]')) return;
    // Its digit, and any disclosure around the sliders (a control method's "Joint values").
    for (let d = fieldset.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    fieldset.scrollIntoView({ block: 'nearest' });
  }

  revert() {
    if (!this.base) return;
    this.load(this.base);
    this.app.setPose(this.draft);
  }

  /**
   * The draft as a pose file's object: the same keys in the same order, every one present (label
   * and glyph fall back to what the panel shows, tags to [], description and brief to ''; pack,
   * sets and motion only if set), any extra keys kept (not a runtime pose's thumbSrc), and numbers at full
   * precision so pasting it back gives exactly the pose on screen. Joints at bind are omitted.
   */
  toPoseObject() {
    const d = this.draft;
    const joints = {};
    for (const name of this.skeleton.joints) {
      const angles = d.joints[name].map(plain);
      if (angles.some((v) => v !== 0)) joints[name] = angles;
    }
    const root = d.root.map(plain);
    const extra = Object.fromEntries(Object.entries(d).filter(([key]) => !POSE_KEYS.includes(key) && !RUNTIME_KEYS.includes(key)));
    return {
      id: d.id,
      label: poseLabel(d),
      glyph: poseGlyph(d),
      pack: d.pack,
      sets: d.sets ? [...d.sets] : undefined,
      motion: d.motion,
      tags: [...(d.tags ?? [])],
      description: d.description ?? '',
      hotspot: d.hotspot,
      facing: facingOfRoot(root),
      brief: d.brief ?? '',
      ...extra,
      root,
      joints,
    };
  }

  async copyJSON() {
    const text = `${stringify(this.toPoseObject())}\n`;
    this.jsonBox.value = text;
    try {
      await navigator.clipboard.writeText(text);
      this.jsonBox.hidden = true;
      this._say('Copied to the clipboard.');
    } catch {
      this.jsonBox.hidden = false;
      this.jsonBox.focus();
      this.jsonBox.select();
      const copied = document.execCommand?.('copy');
      this._say(copied ? 'Copied to the clipboard.' : 'Clipboard unavailable: copy the JSON below.');
    }
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  _apply(edited = true, source = 'joints') {
    this._setEdited(edited);
    this.app.setPose(this.draft, { animate: false });
    this._emitDraft(source);
  }

  _emitDraft(source) {
    for (const fn of [...this._draftListeners]) fn(this.draft, source);
  }

  /**
   * While the ragdoll is on it writes every finger joint over the pose, so joint edits would not
   * show: their sliders are disabled, with a hint (the facing and hotspot still apply).
   */
  _lockJoints(locked) {
    this.jointsLocked = locked;
    for (const fieldset of this.el.querySelectorAll('.bb-digit .bb-joint')) fieldset.disabled = locked;
    this.lockHint.hidden = !locked;
  }

  /**
   * The app moved to `pose`. Park the current draft if it has edits; if `pose` has a parked draft
   * (made from this same pose object), resume it and send the rig there instead of `pose`.
   */
  _switchTo(pose) {
    const from = this.draft;
    if (this.edited && from) this.unsaved.set(from.id, { base: this.base, draft: from });
    const kept = this.unsaved.get(pose.id);
    this.unsaved.delete(pose.id);
    if (!kept || kept.base !== pose) {
      this.load(pose);
      return;
    }
    this.base = kept.base;
    this.draft = kept.draft;
    this._setEdited(true);
    this.jsonBox.hidden = true;
    this.refresh();
    if (kept.draft !== from) this._say('Unsaved edits restored.');
    // Same kind of move as the one just asked for: animated only if it started a transition, so
    // setPose(id, { animate: false }) still lands instantly (on the draft, not via the stored pose).
    this.app.setPose(this.draft, { animate: this.app.poseController.isTransitioning });
    this._emitDraft('load');
  }

  /** Keep the hand from re-centring until the pointer that pressed a slider is released. */
  _holdLayout() {
    if (this._releaseLayout) return;
    const release = this.app.poseController.holdLayout();
    const end = () => {
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
      this._releaseLayout = null;
      release();
    };
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    this._releaseLayout = end;
  }

  /** Status line text; cleared after a moment unless the JSON box is showing. */
  _say(text) {
    this.status.textContent = text;
    clearTimeout(this._statusTimer);
    this._statusTimer = setTimeout(() => {
      if (this.jsonBox.hidden) this.status.textContent = '';
    }, 2400);
  }

  _setEdited(edited) {
    this.edited = edited;
    this.editedBadge.hidden = !edited;
  }

  /** Draft value behind a field key ('root.1', 'index_mcp.0'). */
  _read(key) {
    const [owner, index] = key.split('.');
    return (owner === 'root' ? this.draft.root[index] : this.draft.joints[owner][index]) ?? 0;
  }

  _write(key, value) {
    const [owner, index] = key.split('.');
    if (owner === 'root') this.draft.root[index] = value;
    else this.draft.joints[owner][index] = value;
  }

  _show(field, value) {
    field.range.value = String(clamp(value, field.limits));
    paintRange(field.range);
    field.number.value = String(round(value));
  }

  /** One axis row: label, range (clamped to `limits`), number input. `context` ('Index MCP') prefixes the names. */
  _row(key, axis, limits, context) {
    const id = nextId('ed');
    const [min, max] = limits;
    const range = h('input', {
      id,
      type: 'range',
      class: 'bb-range',
      min: String(min),
      max: String(max),
      step: '1',
      'aria-label': `${context} ${axis}`,
    });
    // No inputmode: iOS's decimal pad has no minus key, while a plain number field gets the
    // numbers-and-punctuation keyboard. step 'any' so typed decimals are valid (and kept).
    const number = h('input', {
      type: 'number',
      class: 'bb-number',
      min: String(min),
      max: String(max),
      step: 'any',
      'aria-label': `${context} ${axis}, degrees`,
    });
    const field = { range, number, limits };
    this.fields.set(key, field);
    const source = key.startsWith('root.') ? 'facing' : 'joints';
    // A joint slider dragged holds the hand in place, like a bone's ring (the facing re-centres).
    if (!key.startsWith('root.')) range.addEventListener('pointerdown', () => this._holdLayout());
    range.addEventListener('input', () => {
      const v = Number(range.value);
      this._write(key, v);
      number.value = String(v);
      paintRange(range);
      this._apply(true, source);
    });
    number.addEventListener('change', () => {
      if (number.value === '' || Number.isNaN(number.valueAsNumber)) {
        this._show(field, this._read(key));
        return;
      }
      const v = clamp(number.valueAsNumber, limits);
      this._write(key, v);
      this._show(field, v);
      this._apply(true, source);
    });
    return h('div', { class: 'bb-axis' }, h('label', { class: 'bb-axis-label', for: id }, axis), range, number);
  }

  _hotspotSelect() {
    const select = h('select', { id: nextId('hotspot'), class: 'bb-select' });
    const groups = new Map();
    for (const name of Object.keys(this.skeleton.markers)) {
      const digit = digitOf(name);
      if (!groups.has(digit)) groups.set(digit, h('optgroup', { label: DIGIT_NAMES[digit] ?? digit }));
      groups.get(digit).append(h('option', { value: name }, markerLabel(name)));
    }
    select.append(...groups.values());
    select.addEventListener('change', () => {
      this.draft.hotspot = select.value;
      this._apply(true, 'hotspot');
    });
    return select;
  }
}
