import { h, nextId } from './dom.js';
import { poseLabel } from './labels.js';
import { thumbImage } from './thumbs.js';
import { applyBlend, applyBlendFacing, blendWeights, CORNERS, digitJoints, fitBlend } from '../control/blend.js';
import { DraftWatch } from '../control/draftWatch.js';
import { DIGITS } from '../rig/spec.js';

/** The pad's corners at first: open, pointing, closed, pinching (the research doc's sketch). */
const DEFAULT_CORNERS = { tl: 'splayed', tr: 'pointer', bl: 'fist', br: 'pinched' };
const CORNER_NAMES = { tl: 'Top left', tr: 'Top right', bl: 'Bottom left', br: 'Bottom right' };
const NAMES = { thumb: 'Thumb', index: 'Index', middle: 'Middle', ring: 'Ring', pinky: 'Pinky' };
/** Arrow keys move the puck this far (a fraction of the pad); with Shift, KEY_STEP_FAR. */
const KEY_STEP = 0.02;
const KEY_STEP_FAR = 0.1;
/** The puck's centre stays this far inside the pad's edge (CSS px), so a corner shows it whole. */
const PUCK_INSET = 12;
/** A draft changing in place (the live camera) is fitted again at most this often (ms). */
const WATCH_MS = 100;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const pct = (v) => `${Math.round(v * 100)} %`;

/**
 * The Blend control method (src/control/blend.js): four poses on the corners of a pad (each a
 * select with its thumbnail, following the library as poses are added and removed), a puck that
 * mixes them, per-digit toggles for what the mix moves (and the facing, off at first). The puck
 * starts where the mix is nearest the draft (and moves there again when the draft changes, the
 * live camera's frames included); a drag (or an arrow key on the puck) writes
 * B(p) + k·(D₀ − B(p₀)) through PoseEditor.setJoints: the draft's own detail is all kept where
 * the puck started and let go of toward the corners, so a corner at 100 % is that pose. The hand
 * holds still while the puck is pressed, Escape puts the draft back.
 */
export class BlendPad {
  constructor(app, editor) {
    this.app = app;
    this.editor = editor;
    this.active = false;
    this.corners = { ...DEFAULT_CORNERS };
    /** The digits the mix moves, and whether it turns the hand too. */
    this.mask = new Set(DIGITS);
    this.facing = false;
    this.puck = { u: 0.5, v: 0.5 };
    /** The gesture in progress: { base, root0, p0, names, edited, pointerId, grab }, or null. */
    this.gesture = null;
    /** The draft as last read or written here (DraftWatch), and when a change was last read. */
    this.seen = new DraftWatch();
    this._readAt = -Infinity;
    /** The corner poses as the pad last used them (a pose replaced or removed changes these). */
    this._used = {};

    this.selects = {};
    this.thumbs = {};
    const corner = (c) => {
      const id = nextId('blend');
      const select = h('select', { id, class: 'bb-select', 'aria-label': `${CORNER_NAMES[c]} pose` });
      select.addEventListener('change', () => {
        this.corners[c] = select.value;
        this._thumb(c);
        this.fit();
      });
      this.selects[c] = select;
      this.thumbs[c] = h('span', { class: 'bb-blend-thumb' });
      return h('div', { class: `bb-blend-corner bb-blend-corner--${c}` }, this.thumbs[c], select);
    };

    this.puckEl = h('div', {
      class: 'bb-blend-puck',
      role: 'slider',
      tabindex: '0',
      'aria-label': 'Blend position: arrow keys move it',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
    });
    this.pad = h('div', { class: 'bb-blend-pad' }, h('span', { class: 'bb-blend-cross', 'aria-hidden': 'true' }), this.puckEl);
    this.pad.addEventListener('pointerdown', (e) => this._down(e));
    this.pad.addEventListener('pointermove', (e) => this._move(e));
    this.pad.addEventListener('pointerup', (e) => this._up(e));
    this.pad.addEventListener('pointercancel', (e) => this._up(e, true));
    this.puckEl.addEventListener('keydown', (e) => this._key(e));

    this.toggles = [...DIGITS, 'facing'].map((key) =>
      h(
        'button',
        {
          type: 'button',
          class: 'bb-seg-btn',
          dataset: { mask: key },
          'aria-pressed': String(key === 'facing' ? this.facing : this.mask.has(key)),
          onclick: () => this._toggle(key),
        },
        key === 'facing' ? 'Facing' : NAMES[key],
      ),
    );
    this.readout = h('p', { class: 'bb-control-readout' });
    this.el = h(
      'div',
      { class: 'bb-control-body', hidden: true },
      h('div', { class: 'bb-blend-row' }, corner('tl'), corner('tr')),
      this.pad,
      h('div', { class: 'bb-blend-row' }, corner('bl'), corner('br')),
      h('p', { class: 'bb-control-group', id: 'bb-blend-mask' }, 'Mix'),
      h('div', { class: 'bb-seg bb-blend-mask', role: 'group', 'aria-labelledby': 'bb-blend-mask' }, this.toggles),
      this.readout,
    );
    this._options();

    editor.onDraft((draft, source) => {
      this.seen.take(draft);
      if (this.active && source !== 'blend') this.fit();
    });
    // A draft written in place, with no onDraft (the live camera while following): fit it again.
    app.addUpdater(() => this._watch());
    // A pose added or removed at runtime (Mine): the corner selects follow.
    app.on('poses', () => this._options());
    app.on('settings', ({ key }) => {
      if (key === 'ragdoll') this._lock();
    });
    // Before the ragdoll's Escape, which stands aside for a prevented event.
    window.addEventListener(
      'keydown',
      (event) => {
        // A pointer gesture only (a mouse's pointerId can be 0: Firefox).
        if (event.key !== 'Escape' || this.gesture?.pointerId == null || event.defaultPrevented) return;
        event.preventDefault();
        this._cancel();
      },
      { capture: true },
    );
  }

  setActive(on) {
    this.active = on;
    this.el.hidden = !on;
    this._lock();
    if (on) this.fit();
  }

  /** Put the puck where the mix is nearest the draft (no write). */
  fit() {
    const draft = this.editor.draft;
    this.seen.take(draft);
    if (!draft) return;
    this._end(); // the draft moved under a drag (a pose key): that drag is over
    const r = fitBlend(draft.joints, this._cornerJoints(), digitJoints([...this.mask]));
    this.puck = { u: r.u, v: r.v };
    this._show();
  }

  /**
   * Each frame: a draft that changed with no onDraft (written in place) is fitted again, at most
   * every WATCH_MS while it keeps changing, and only while the editor shows the pad.
   */
  _watch() {
    if (!this.active || this.gesture || !this.editor.el.open) return;
    const now = performance.now();
    if (now - this._readAt < WATCH_MS || !this.seen.changed(this.editor.draft)) return;
    this._readAt = now;
    this.fit();
  }

  /**
   * Fill the corner selects from the library (the rest pose, then every pose), keeping each
   * corner's pose; a corner whose pose was removed goes back to its first one. When a corner's
   * pose is gone or replaced, its thumbnail follows and the puck is fitted again.
   */
  _options() {
    const poses = [this.app.getPose('rest'), ...this.app.poses];
    const ids = new Set(poses.map((p) => p.id));
    let moved = false;
    for (const c of CORNERS) {
      if (!ids.has(this.corners[c])) this.corners[c] = DEFAULT_CORNERS[c];
      const select = this.selects[c];
      select.replaceChildren(...poses.map((p) => h('option', { value: p.id }, poseLabel(p))));
      select.value = this.corners[c];
      if (this._used[c] !== this.app.getPose(this.corners[c])) {
        moved = true;
        this._thumb(c);
      }
    }
    if (moved && this.active) this.fit();
    else this._show();
  }

  // ── gestures ─────────────────────────────────────────────────────────────────────────────────

  /** Before a gesture: a draft that moved in place since it was fitted (a camera frame) is fitted now. */
  _refit() {
    if (this.seen.changed(this.editor.draft)) this.fit();
  }

  _begin(pointerId = null) {
    const draft = this.editor.draft;
    this.gesture = {
      base: Object.fromEntries(Object.entries(draft.joints).map(([k, v]) => [k, [...v]])),
      root0: [...draft.root],
      p0: { ...this.puck },
      names: digitJoints([...this.mask]),
      edited: this.editor.edited,
      pointerId,
    };
    return this.gesture;
  }

  /** Move the puck to p and write the mix's change since the gesture began. */
  _apply(p) {
    const g = this.gesture;
    this.puck = p;
    const joints = applyBlend(g.base, this._cornerJoints(), g.p0, p, g.names);
    const root = this.facing ? applyBlendFacing(g.root0, this._cornerPoses().map((pose) => pose.root ?? [0, 0, 0]), g.p0, p) : null;
    this.editor.setJoints(joints, { source: 'blend', root });
    this._show();
  }

  _down(event) {
    if (event.button !== 0 || this.gesture || !this._usable) return;
    event.preventDefault();
    this.puckEl.focus({ preventScroll: true });
    this.pad.setPointerCapture?.(event.pointerId);
    this._refit();
    this._begin(event.pointerId);
    // Hold the hand still (no re-centring) while the puck is pressed.
    this.gesture.release = this.app.poseController.holdLayout();
    this.puckEl.classList.add('bb-blend-puck--active');
    // Pressed on the puck: it keeps its place under the press (a press alone changes nothing);
    // elsewhere on the pad it jumps there.
    if (event.target === this.puckEl) {
      const at = this._at(event, false);
      this.gesture.grab = { u: at.u - this.puck.u, v: at.v - this.puck.v };
    } else {
      this._apply(this._at(event));
    }
  }

  _move(event) {
    if (this.gesture?.pointerId !== event.pointerId) return;
    const at = this._at(event, false);
    const grab = this.gesture.grab ?? { u: 0, v: 0 };
    this._apply({ u: clamp01(at.u - grab.u), v: clamp01(at.v - grab.v) });
  }

  _up(event) {
    if (this.gesture?.pointerId !== event.pointerId) return;
    this._end();
  }

  _end() {
    const g = this.gesture;
    if (!g) return;
    this.gesture = null;
    g.release?.();
    this.puckEl.classList.remove('bb-blend-puck--active');
    if (g.pointerId != null && this.pad.hasPointerCapture?.(g.pointerId)) this.pad.releasePointerCapture(g.pointerId);
  }

  /** Escape while the puck is pressed: the draft and the puck go back to where the press found them. */
  _cancel() {
    const g = this.gesture;
    const back = Object.fromEntries(g.names.map((name) => [name, g.base[name]]));
    this.editor.setJoints(back, { edited: g.edited, source: 'blend', root: this.facing ? g.root0 : null });
    this.puck = g.p0;
    this._end();
    this._show();
  }

  /** Arrows move the puck (Shift: farther); each key press is a gesture of its own. */
  _key(event) {
    const step = event.shiftKey ? KEY_STEP_FAR : KEY_STEP;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (!d || this.gesture || !this._usable) return;
    event.preventDefault();
    this._refit();
    this._begin();
    this._apply({ u: clamp01(this.puck.u + d[0]), v: clamp01(this.puck.v + d[1]) });
    this._end();
  }

  _toggle(key) {
    if (key === 'facing') this.facing = !this.facing;
    else if (this.mask.has(key)) this.mask.delete(key);
    else this.mask.add(key);
    for (const b of this.toggles) {
      const k = b.dataset.mask;
      b.setAttribute('aria-pressed', String(k === 'facing' ? this.facing : this.mask.has(k)));
    }
    this.fit();
  }

  // ── display ──────────────────────────────────────────────────────────────────────────────────

  get _usable() {
    return this.active && !this.app.settings.ragdoll && !!this.editor.draft;
  }

  _cornerPoses() {
    return CORNERS.map((c) => this.app.getPose(this.corners[c]));
  }

  _cornerJoints() {
    return this._cornerPoses().map((pose) => pose.joints ?? {});
  }

  /**
   * Pad point under a pointer event, { u, v } in [0, 1]² (the puck's travel is inset by
   * PUCK_INSET); with `clamped` false, past the edges too.
   */
  _at(event, clamped = true) {
    const r = this.pad.getBoundingClientRect();
    const span = (size) => Math.max(1, size - 2 * PUCK_INSET);
    const u = (event.clientX - r.left - PUCK_INSET) / span(r.width);
    const v = (event.clientY - r.top - PUCK_INSET) / span(r.height);
    return clamped ? { u: clamp01(u), v: clamp01(v) } : { u, v };
  }

  _show() {
    const { u, v } = this.puck;
    this.puckEl.style.left = `calc(${PUCK_INSET}px + ${u} * (100% - ${2 * PUCK_INSET}px))`;
    this.puckEl.style.top = `calc(${PUCK_INSET}px + ${v} * (100% - ${2 * PUCK_INSET}px))`;
    const w = blendWeights(u, v);
    const text = CORNERS.map((c, i) => `${poseLabel(this.app.getPose(this.corners[c]))} ${pct(w[i])}`).join(' · ');
    this.readout.textContent = text;
    this.puckEl.setAttribute('aria-valuenow', String(Math.round(u * 100)));
    this.puckEl.setAttribute('aria-valuetext', text);
  }

  _thumb(c) {
    const pose = this.app.getPose(this.corners[c]);
    this._used[c] = pose;
    this.thumbs[c].replaceChildren(thumbImage('poses', pose));
  }

  /** While the ragdoll is on it writes every finger joint: the pad is disabled. */
  _lock() {
    const off = !!this.app.settings.ragdoll;
    this.el.classList.toggle('bb-blend--off', off);
    this.puckEl.setAttribute('aria-disabled', String(off));
    if (off) this._end();
  }
}
