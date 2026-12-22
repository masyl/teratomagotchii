import * as THREE from 'three';
import { h } from './dom.js';
import { TipHandles } from '../render/TipHandles.js';
import { chainTip, digitChain, solveTip } from '../control/ik.js';
import { facingToQuaternion } from '../rig/skeleton.js';
import { DIGITS } from '../rig/spec.js';

/** A press that moves less than this (CSS px) is a click: nothing is written. */
const CLICK_PX = 5;
/** Tooltip gap from the pointer, or from the hand cursor's canvas when it shows (CSS px). */
const TIP_GAP = 14;
/** The tip is on the pointer within this distance (u); farther, the target is out of reach. */
const REACHED = 0.5;
/** Arrow keys move a focused fingertip this far (u); with Shift, NUDGE_FAR. */
const NUDGE = 1;
const NUDGE_FAR = 5;
/** The hand cursor's context while a handle is hovered: between 'select' (20) and 'control' (10). */
const CURSOR_PRIORITY = 15;
/**
 * The hotspot marker's dot (5.5 px, a 2.5 px ink stroke) covers a handle (8 px idle) whose centre
 * is nearer than this to it (CSS px): the dot then steps aside, its crosshair stays around it.
 */
const HOTSPOT_PX = 16;
const NAMES = { thumb: 'Thumb', index: 'Index', middle: 'Middle', ring: 'Ring', pinky: 'Pinky' };

const _v = new THREE.Vector3();
const _p = {};
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _forward = new THREE.Vector3();

/**
 * The Tips control method (fingertip IK; src/control/ik.js). Five handles on the fingertips in the
 * main view (TipHandles, app.overlayScene): hovering one turns it polish and shows the hand cursor
 * pointing; dragging it (mouse, pen or touch) moves that digit's tip under the pointer in the view
 * plane — the solver bends the digit within JOINT_LIMITS, its DIP following its PIP — and writes
 * the joints through PoseEditor.setJoints (the joint sliders, the "edited" badge and Copy JSON
 * follow). One solve per frame, warm-started from the last, so a drag stays on its branch. The
 * hand does not re-centre while a handle is held, orbit is off, and Escape puts the digit back.
 * Handles come before the bones' rings and the bones under the pointer. Keyboard: the panel's
 * fingertip buttons; arrows move the focused tip 1 u on screen (Shift: 5 u), Page Up / Page Down
 * along the view. Hidden while the ragdoll is on (it writes every finger joint).
 */
export class TipsTool {
  constructor(app, editor) {
    this.app = app;
    this.editor = editor;
    this.canvas = app.renderer.domElement;
    this.handles = new TipHandles(app);
    this.active = false;
    /** The handle under the pointer, the one focused in the panel, the drag in progress. */
    this.hover = null;
    this.focus = null;
    this.drag = null;
    /** Where a mouse or pen hovers the canvas ({ clientX, clientY }), or null. */
    this.pointer = null;
    this.chains = new Map();

    this.readout = h('p', { class: 'bb-control-readout', 'aria-live': 'polite' });
    this.buttons = DIGITS.map((digit) =>
      h(
        'button',
        {
          type: 'button',
          class: 'bb-seg-btn',
          dataset: { digit },
          'aria-label': `${NAMES[digit]} fingertip: arrow keys move it, Page Up and Page Down in depth`,
          onfocus: () => this._focus(digit),
          onblur: () => this._focus(null),
          onkeydown: (event) => this._key(digit, event),
        },
        NAMES[digit],
      ),
    );
    this.el = h(
      'div',
      { class: 'bb-control-body', hidden: true },
      h('p', { class: 'bb-control-group' }, 'Keyboard'),
      h('div', { class: 'bb-seg bb-tips-keys', role: 'group', 'aria-label': 'Move a fingertip with the keyboard' }, this.buttons),
      h('p', { class: 'bb-hint bb-control-help' }, 'Focus a fingertip, then arrows (⇧ 5 u) · Page Up / Down for depth.'),
      this.readout,
    );

    this.tipName = h('span', { class: 'bb-bone-tip-name' });
    this.tipCode = h('span', { class: 'bb-bone-tip-code' });
    this.tip = h('div', { class: 'bb-bone-tip', 'aria-hidden': 'true', hidden: true }, this.tipName, this.tipCode);
    app.container.append(this.tip);

    // Window capture: before the bones' rings and OrbitControls (on the stage and the canvas).
    window.addEventListener('pointerdown', (e) => this._down(e), { capture: true });
    window.addEventListener('pointermove', (e) => this._move(e), { capture: true, passive: true });
    window.addEventListener('pointerup', (e) => this._up(e), { capture: true });
    window.addEventListener('pointercancel', (e) => this._up(e, true), { capture: true });
    window.addEventListener('blur', () => this._end());
    this.canvas.addEventListener('pointerleave', () => {
      this.pointer = null;
      if (!this.drag) this._setHover(null);
    });
    // Before the ragdoll's Escape, which stands aside for a prevented event.
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || !this.drag || event.defaultPrevented) return;
        event.preventDefault();
        this._cancel();
      },
      { capture: true },
    );
    // The tips move under a still pointer (a pose, the zoom, the view): hover again after a frame.
    app.on('frame', () => {
      if (!this.drag && this.pointer) this._hover(this.pointer);
      this._hotspot();
    });
    app.on('settings', ({ key }) => {
      if (key === 'showHotspot') this._hotspot();
    });
    app.on('settings', ({ key }) => {
      if (key === 'ragdoll') this._show();
    });
    app.on('pose', (pose) => {
      if (this.drag && pose !== editor.draft) this._end(); // another pose: the drag is over
    });
    app.addUpdater(() => this._step());
  }

  /** Shown (the Tips method is chosen) or hidden. */
  setActive(on) {
    this.active = on;
    this.el.hidden = !on;
    this._show();
  }

  /** Handles in the overlay while usable; a drag or hover ends when they go. */
  _show() {
    const usable = this._usable;
    if (usable) this.app.overlayScene.add(this.handles.object);
    else {
      this._end();
      this._setHover(null);
      this.handles.object.removeFromParent();
    }
    for (const b of this.buttons) b.disabled = !usable;
    this._hotspot();
    this.app.requestRender();
  }

  /**
   * The hotspot marker (a DOM dot over the canvas) would hide the handle of the fingertip it sits
   * on, the one most often dragged: while the handles show and it is on one, the stage gets
   * `bb-tips-hotspot` and the dot steps aside (control.css), its crosshair framing the handle.
   */
  _hotspot() {
    let on = false;
    const pc = this.app.poseController;
    if (this._usable && this.app.settings.showHotspot && pc.hotspot) {
      pc.getHotspotWorld(_v).project(this.app.camera);
      const { width, height } = this.app.views[0].rect;
      const x = ((_v.x + 1) / 2) * width;
      const y = ((1 - _v.y) / 2) * height;
      on = DIGITS.some((digit) => {
        this.handles.screen(digit, _p);
        return Math.hypot(_p.x - x, _p.y - y) < HOTSPOT_PX;
      });
    }
    if (on === this._onHotspot) return;
    this._onHotspot = on;
    this.app.container.classList.toggle('bb-tips-hotspot', on);
  }

  get _usable() {
    return this.active && !this.app.settings.ragdoll && !!this.editor.draft;
  }

  // ── pointer ──────────────────────────────────────────────────────────────────────────────────

  _down(event) {
    if (!this._usable || this.drag || event.button !== 0 || event.target !== this.canvas) return;
    const { x, y } = this._local(event);
    if (!this._inMainView(x, y)) return;
    const digit = this.handles.pick(x, y);
    if (!digit) return;
    // Ours: the bones' rings, OrbitControls and the stage's pinch never see this press.
    event.stopPropagation();
    event.preventDefault();
    const frame = this._frame(digit);
    this.drag = {
      ...frame,
      // The press point on the plane through the tip: the tip moves as far as the pointer from it.
      grab: this._unproject(x, y, frame.depth),
      pointerId: event.pointerId,
      x,
      y,
      moved: false,
      pending: null,
      warm: null,
      error: 0,
      edited: this.editor.edited,
      orbit: this.app.controls.enabled,
      release: this.app.poseController.holdLayout(),
    };
    this.app.controls.enabled = false;
    this.pointer = null;
    this._setHover(digit);
    this.handles.setState({ active: digit });
    this._showTip(event);
  }

  _move(event) {
    const d = this.drag;
    if (d) {
      if (event.pointerId !== d.pointerId) return;
      const { x, y } = this._local(event);
      d.moved ||= Math.hypot(x - d.x, y - d.y) > CLICK_PX;
      if (d.moved) d.pending = { x, y };
      this._showTip(event);
      return;
    }
    if (!this._usable || event.target !== this.canvas || event.pointerType === 'touch' || event.buttons) {
      if (this.hover) this._setHover(null);
      if (!this._usable || event.target !== this.canvas) this.pointer = null;
      this.tip.hidden = true;
      return;
    }
    this.pointer = { clientX: event.clientX, clientY: event.clientY };
    this._hover(this.pointer);
  }

  _up(event, cancelled = false) {
    const d = this.drag;
    if (!d || event.pointerId !== d.pointerId) return;
    if (!cancelled && d.pending) this._step(); // the last move lands
    this._end();
    if (event.pointerType !== 'touch' && event.target === this.canvas) {
      this.pointer = { clientX: event.clientX, clientY: event.clientY };
      this._hover(this.pointer);
    }
  }

  /** Once per frame: the drag's latest pointer position solved and written. True if it wrote. */
  _step() {
    const d = this.drag;
    if (!d?.pending) return false;
    const { x, y } = d.pending;
    d.pending = null;
    // The pointer's move on the plane through the tip at the grab, into the hand frame.
    const target = this._unproject(x, y, d.depth).sub(d.grab).applyQuaternion(d.inverse).add(d.tip0);
    const r = solveTip(d.chain, d.start, target, { view: d.view, warm: d.warm });
    d.warm = r.x;
    d.error = r.error;
    d.joints = r.joints;
    this.editor.setJoints(r.joints, { source: 'tips' });
    return true;
  }

  _end() {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    d.release();
    this.app.controls.enabled = d.orbit;
    this.handles.setState({ active: null });
    if (d.moved) this._say(d.digit, d.error);
    this._showTip(null);
  }

  /** Escape mid-drag: the digit goes back to where the press found it, then the drag ends. */
  _cancel() {
    const d = this.drag;
    if (!d) return;
    d.pending = null;
    if (d.moved) {
      const back = Object.fromEntries(d.chain.writes.map((name) => [name, [...(d.start[name] ?? [0, 0, 0])]]));
      this.editor.setJoints(back, { edited: d.edited, source: 'tips' }); // still held: no glide
      d.moved = false;
    }
    this._end();
  }

  /**
   * Everything a solve needs about the hand as the draft has it now: the chain, the joints, the
   * hand frame (the draft's facing, where the hand is placed: held during a drag), the camera's
   * direction in it, the tip and its depth on screen.
   */
  _frame(digit) {
    const chain = this._chain(digit);
    const draft = this.editor.draft;
    const start = Object.fromEntries(Object.entries(draft.joints).map(([k, v]) => [k, [...v]]));
    const facing = facingToQuaternion(draft.root, new THREE.Quaternion());
    const inverse = facing.clone().invert();
    const origin = this.app.rig.object.position.clone();
    const tip0 = chainTip(chain, start);
    const tipWorld = tip0.clone().applyQuaternion(facing).add(origin);
    const depth = tipWorld.clone().project(this.app.camera).z;
    const view = this.app.camera.getWorldDirection(new THREE.Vector3()).applyQuaternion(inverse);
    return { digit, chain, start, facing, inverse, origin, tip0, depth, view };
  }

  _chain(digit) {
    if (!this.chains.has(digit)) this.chains.set(digit, digitChain(digit, this.app.rig.skeleton.markers));
    return this.chains.get(digit);
  }

  // ── keyboard ─────────────────────────────────────────────────────────────────────────────────

  _focus(digit) {
    this.focus = digit;
    this.handles.setState({ hot: this.hover ?? digit });
  }

  /** Arrows: the tip 1 u (Shift: 5 u) on screen; Page Up / Down: toward / away from the viewer. */
  _key(digit, event) {
    const step = event.shiftKey ? NUDGE_FAR : NUDGE;
    const moves = { ArrowLeft: [-step, 0, 0], ArrowRight: [step, 0, 0], ArrowUp: [0, step, 0], ArrowDown: [0, -step, 0], PageUp: [0, 0, -step], PageDown: [0, 0, step] };
    const move = moves[event.key];
    if (!move || !this._usable || this.drag) return;
    event.preventDefault();
    const f = this._frame(digit);
    const camera = this.app.camera;
    _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    _up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    camera.getWorldDirection(_forward);
    _v.set(0, 0, 0).addScaledVector(_right, move[0]).addScaledVector(_up, move[1]).addScaledVector(_forward, move[2]);
    const target = _v.applyQuaternion(f.inverse).add(f.tip0);
    // On screen the tip only has to be under the target; a depth move is a 3D target.
    const r = solveTip(f.chain, f.start, target, { view: move[2] ? null : f.view });
    this.editor.setJoints(r.joints, { source: 'tips' });
    this._say(digit, r.error);
  }

  // ── feedback ─────────────────────────────────────────────────────────────────────────────────

  _hover(point) {
    const { x, y } = this._local(point);
    const digit = this._usable && this._inMainView(x, y) ? this.handles.pick(x, y) : null;
    this._setHover(digit);
    this._showTip(digit ? point : null);
  }

  _setHover(digit) {
    if (digit === this.hover) return;
    this.hover = digit;
    this.handles.setState({ hot: digit ?? this.focus });
    // The hand cursor points at a handle, like at a control (and pinches it once dragged).
    this.app.handCursor?.setContext('tips', digit ? { pose: 'pointer', hotspot: 'index_tip', priority: CURSOR_PRIORITY } : null);
    this.canvas.style.cursor = digit ? 'grab' : '';
  }

  /** The polite readout after a drag or a key: where the tip ended. */
  _say(digit, error) {
    this.readout.textContent = `${NAMES[digit]} tip ${error <= REACHED ? 'moved' : `out of reach by ${error.toFixed(1)} u`}.`;
  }

  /** Tooltip beside the pointer: the handle's name, then what a drag does or where it stands. */
  _showTip(event) {
    const digit = this.drag?.digit ?? this.hover;
    if (!digit || !event) {
      this.tip.hidden = true;
      return;
    }
    const d = this.drag;
    this.tipName.textContent = `${NAMES[digit]} fingertip`;
    if (!d?.moved) this.tipCode.textContent = 'drag · Esc cancels';
    else if (d.error > REACHED) this.tipCode.textContent = `out of reach · ${d.error.toFixed(1)} u`;
    else this.tipCode.textContent = this._angles(digit, d.joints);
    this.tip.hidden = false;
    const stage = this.app.container.getBoundingClientRect();
    const px = event.clientX - stage.left;
    const py = event.clientY - stage.top;
    // The hand cursor's canvas spans from (pointer − hotspot) over its size: keep to its right.
    const cursor = this.app.handCursor;
    const right = cursor?.visible ? cursor.size.width - cursor.hotspot.x : 0;
    const left = cursor?.visible ? cursor.hotspot.x : 0;
    const width = this.tip.offsetWidth;
    const height = this.tip.offsetHeight;
    let x = px + Math.max(TIP_GAP, right + 4);
    if (x + width > stage.width - 4) x = px - Math.max(TIP_GAP, left + 4) - width;
    const y = Math.min(stage.height - height - 4, Math.max(4, py + TIP_GAP));
    this.tip.style.transform = `translate(${Math.round(Math.max(4, x))}px, ${Math.round(y)}px)`;
  }

  /** 'MCP 32° · PIP 28° · DIP 14°' (fingers) or 'CMC 12° · MCP 5° · IP 9°' (the thumb): the flexes. */
  _angles(digit, joints) {
    if (!joints) return '';
    return Object.entries(joints)
      .map(([name, a]) => `${name.split('_')[1].toUpperCase()} ${Math.round(a[0]) + 0}°`)
      .join(' · ');
  }

  // ── geometry ─────────────────────────────────────────────────────────────────────────────────

  _local(event) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  /** In the main view and not under a small view. */
  _inMainView(x, y) {
    const inside = ({ rect }) => x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
    const [main, ...tiles] = this.app.views;
    return inside(main) && !tiles.some(inside);
  }

  /** World point under canvas point (x, y) (CSS px) at normalised depth z. */
  _unproject(x, y, z) {
    const { width, height } = this.app.views[0].rect;
    return new THREE.Vector3((x / width) * 2 - 1, 1 - (y / height) * 2, z).unproject(this.app.camera);
  }
}
