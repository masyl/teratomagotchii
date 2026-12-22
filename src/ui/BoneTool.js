import * as THREE from 'three';
import { h } from './dom.js';
import { boneLabel } from './labels.js';
import { GIZMO_RINGS, JointGizmo } from '../render/JointGizmo.js';

/** A press that moves less than this (CSS px) before it is released is a click. */
const CLICK_PX = 5;
/** Tooltip gap from the pointer, or from the hand cursor's canvas when it shows (CSS px). */
const TIP_GAP = 14;
/** Why there are no rings: the ragdoll writes every finger joint while it is on. */
const RAGDOLL_HINT = 'Ragdoll on — Esc to edit';

const round = (v) => Math.round(v * 10) / 10 + 0;
const _p = new THREE.Vector3();

/**
 * Pointing at the bones (settings.showBones) in the main view. Hovering (mouse, pen) highlights a
 * bone in polish and names it in a tooltip; clicking a joint (its bone or sphere) selects it and
 * puts rotation rings on it (JointGizmo); dragging a ring turns that one angle in whole degrees,
 * clamped to the joint's limits, through the pose editor (a draft + app.setPose(draft,
 * { animate: false })), so its sliders, "edited" badge and Copy JSON follow. Orbit and the hand's
 * re-centring are off only while a ring is pressed (it glides back to centred after); a ring
 * clicked without dragging selects the bone under it, if any. Escape during a ring drag cancels
 * it (the joint goes back; the ragdoll's Escape stands aside).
 * A click on empty space (or the fixed hand bone) clears the selection, as does hiding the bones.
 * While the ragdoll is on (settings.ragdoll) it owns the finger joints, so edits would not show:
 * no rings, and the selected joint is labelled "Ragdoll on — Esc to edit" instead.
 */
export class BoneTool {
  constructor(app, editor) {
    this.app = app;
    this.editor = editor;
    this.display = app.boneDisplay;
    this.canvas = app.renderer.domElement;
    this.gizmo = new JointGizmo(app, { hint: (name) => editor.draft?.joints[name] });
    /** Joint under the pointer, ring under the pointer (-1: none), selected joint. */
    this.hoverJoint = null;
    this.hoverRing = -1;
    this.selected = null;
    /**
     * The ring pressed: { pointerId, x, y (press), moved, ring, drag (JointGizmo's), start (angles),
     * edited (the editor's flag at the press), orbit, release (the hand's layout hold) }.
     */
    this.dragging = null;
    /** A press that may become a click: { pointerId, x, y }. */
    this.press = null;
    /** Where a mouse or pen hovers the canvas ({ clientX, clientY }), or null. */
    this.pointer = null;
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();

    this.tipName = h('span', { class: 'bb-bone-tip-name' });
    this.tipCode = h('span', { class: 'bb-bone-tip-code' });
    this.tip = h('div', { class: 'bb-bone-tip', 'aria-hidden': 'true', hidden: true }, this.tipName, this.tipCode);
    app.container.append(this.tip);

    // Capture on the stage: runs before OrbitControls' own pointerdown on the canvas.
    app.container.addEventListener('pointerdown', (e) => this._down(e), { capture: true });
    this.canvas.addEventListener('pointermove', (e) => this._move(e));
    this.canvas.addEventListener('pointerup', (e) => this._up(e));
    this.canvas.addEventListener('pointercancel', (e) => this._up(e, true));
    this.canvas.addEventListener('lostpointercapture', (e) => {
      if (this.dragging?.pointerId === e.pointerId) this._endDrag(); // e.g. the window lost focus
    });
    this.canvas.addEventListener('pointerleave', () => {
      this.pointer = null;
      if (!this.dragging) this._setHover(null, -1);
    });
    // The bones move under a still pointer (pose, zoom, view, the ragdoll): hover again after
    // each frame, or keep the ragdoll's label on the selected joint.
    app.on('frame', () => {
      if (this.dragging) return;
      if (this.pointer) this._hover(this.pointer);
      else if (this.selected && this._limp) this._showTip(null);
    });
    app.on('settings', ({ key, value }) => {
      if (key === 'showBones' && !value) this.clear();
      if (key === 'ragdoll') this._ragdoll(!!value);
    });
    app.on('pose', (pose) => {
      if (this.dragging && pose !== editor.draft) this._endDrag();
    });
    // Window capture: before the ragdoll's Escape, which stands aside for a prevented event.
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || !this.dragging || event.defaultPrevented) return;
        event.preventDefault();
        this._cancelDrag();
      },
      { capture: true },
    );
  }

  /** True while the ragdoll writes the joints: editing them would not show. */
  get _limp() {
    return !!this.app.settings.ragdoll;
  }

  /** Select joint `name` (rings on it, its sliders in view); null, 'hand' or an unknown name clears. */
  select(name) {
    const def = name && this.app.rig.skeleton.defs.find((d) => d.name === name);
    name = def?.limits ? name : null;
    if (name === this.selected) return;
    if (this.dragging) this._endDrag();
    this.selected = name;
    this.gizmo.setJoint(name);
    if (name && !this._limp) this.app.overlayScene.add(this.gizmo.object);
    else this.gizmo.object.removeFromParent();
    this.editor.focusJoint(name);
    this._paint();
    if (!this.hoverJoint && this.hoverRing < 0) this._showTip(null); // the ragdoll's label, or none
  }

  /** Drop hover, drag and selection (the bones were hidden). */
  clear() {
    this._endDrag(); // first: a drag's ring tip has no pointer to sit by once the hover is dropped
    this.press = null;
    this._setHover(null, -1);
    this.select(null);
  }

  // ── pointer ──────────────────────────────────────────────────────────────────────────────────

  _down(event) {
    if (event.target !== this.canvas || !this.app.settings.showBones || this.dragging) return;
    if (event.button !== 0) return;
    const { x, y } = this._local(event);
    if (!this._inMainView(x, y)) return;
    const ring = this.selected && !this._limp ? this.gizmo.pick(x, y) : -1;
    if (ring < 0) {
      this.press = { pointerId: event.pointerId, x, y };
      return;
    }
    // A ring: no orbit for this drag (OrbitControls ignores the press while disabled), and no
    // re-centring either, so the joint and its rings stay under the pointer (glides back after).
    const { controls } = this.app;
    this.dragging = {
      pointerId: event.pointerId,
      x,
      y,
      moved: false,
      ring,
      drag: this.gizmo.startDrag(ring, x, y),
      start: [...(this.editor.draft?.joints[this.selected] ?? [0, 0, 0])],
      edited: this.editor.edited,
      orbit: controls.enabled,
      release: this.app.poseController.holdLayout(),
    };
    controls.enabled = false;
    this.pointer = null; // no hover while pressed: a drag ended early (Escape, ragdoll) waits for a move
    this.canvas.setPointerCapture?.(event.pointerId);
    event.preventDefault();
    this._setHover(null, ring);
    this._showTip(event);
  }

  _move(event) {
    const d = this.dragging;
    if (d) {
      if (event.pointerId !== d.pointerId) return;
      const { x, y } = this._local(event);
      // Nothing turns until the press has moved: a click on a ring still selects what is under it.
      d.moved ||= Math.hypot(x - d.x, y - d.y) > CLICK_PX;
      if (!d.moved) return;
      const index = d.ring; // rings are in [flex, spread, twist] order
      const { sign } = GIZMO_RINGS[index];
      const angles = [...(this.editor.draft?.joints[this.selected] ?? d.start)];
      const value = d.start[index] + Math.round(sign * this.gizmo.dragDegrees(d.drag, x, y));
      const limits = this._limits(this.selected)[index];
      const clamped = Math.min(limits[1], Math.max(limits[0], value));
      if (clamped !== angles[index]) {
        angles[index] = clamped;
        this.editor.setJoint(this.selected, angles);
      }
      this._showTip(event);
      return;
    }
    if (this.press && event.pointerId === this.press.pointerId) {
      const { x, y } = this._local(event);
      if (Math.hypot(x - this.press.x, y - this.press.y) > CLICK_PX) this.press = null; // an orbit
    }
    // Hover: mouse and pen only, not while a button is held (orbiting).
    if (event.pointerType === 'touch' || event.buttons) {
      this.pointer = null;
      this._setHover(null, -1);
      return;
    }
    this.pointer = { clientX: event.clientX, clientY: event.clientY };
    this._hover(this.pointer);
  }

  /** Hover what is under a client point (a ring of the selected joint first, then a bone). */
  _hover(point) {
    const { x, y } = this._local(point);
    if (!this.app.settings.showBones || !this._inMainView(x, y)) {
      this._setHover(null, -1);
      return;
    }
    const ring = this.selected && !this._limp ? this.gizmo.pick(x, y) : -1;
    this._setHover(ring < 0 ? this._pickJoint(x, y) : null, ring);
    this._showTip(point);
  }

  _up(event, cancelled = false) {
    const d = this.dragging;
    if (d) {
      if (event.pointerId !== d.pointerId) return;
      this._endDrag();
      if (cancelled) return;
      // A click (no drag) on a ring that crosses another bone selects that bone.
      const joint = d.moved ? null : this._pickJoint(d.x, d.y);
      if (joint) this.select(joint);
      if (event.pointerType !== 'touch') this._move(event); // hover what is under it now
      return;
    }
    const press = this.press;
    this.press = null;
    if (cancelled || !press || event.pointerId !== press.pointerId || !this.app.settings.showBones) return;
    const { x, y } = this._local(event);
    if (Math.hypot(x - press.x, y - press.y) > CLICK_PX) return;
    this.select(this._pickJoint(x, y));
    if (event.pointerType !== 'touch') this._move(event);
  }

  _endDrag() {
    const d = this.dragging;
    if (!d) return;
    this.dragging = null;
    d.release();
    this.app.controls.enabled = d.orbit;
    if (this.canvas.hasPointerCapture?.(d.pointerId)) this.canvas.releasePointerCapture(d.pointerId);
    this._setHover(null, -1);
  }

  /** Escape mid-drag: the joint goes back to where the press found it, then the drag ends. */
  _cancelDrag() {
    const d = this.dragging;
    if (!d) return;
    if (d.moved) this.editor.setJoint(this.selected, d.start, { edited: d.edited }); // still held: no glide
    this._endDrag();
  }

  /** The ragdoll turned on (it owns the joints: no rings, a label instead) or off (rings back). */
  _ragdoll(on) {
    if (on) {
      this._endDrag(); // what was turned so far stays in the draft and shows once it is off
      this.gizmo.object.removeFromParent();
    } else if (this.selected) {
      this.app.overlayScene.add(this.gizmo.object);
    }
    if (this.pointer) this._hover(this.pointer);
    else this._showTip(null);
    this._paint();
  }

  // ── picking ──────────────────────────────────────────────────────────────────────────────────

  /** Canvas CSS px of a pointer event. */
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

  /** Name of the bone or joint sphere nearest the camera under canvas point (x, y), or null. */
  _pickJoint(x, y) {
    if (!this.display.object.parent) return null;
    const { width, height } = this.app.views[0].rect;
    this.display.object.updateMatrixWorld(); // the bones as the rig is now
    this._ndc.set((x / width) * 2 - 1, 1 - (y / height) * 2);
    this._raycaster.setFromCamera(this._ndc, this.app.camera);
    const hit = this._raycaster.intersectObjects(this.display.pickables, false)[0];
    return hit?.object.userData.joint ?? null;
  }

  _limits(name) {
    return this.app.rig.skeleton.defs.find((d) => d.name === name).limits;
  }

  /** Client px of joint `name` as the rig shows it now: { clientX, clientY }. */
  _jointPoint(name) {
    this.app.rig.skeleton.bones.get(name).getWorldPosition(_p).project(this.app.camera);
    const canvas = this.canvas.getBoundingClientRect();
    const { width, height } = this.app.views[0].rect;
    return { clientX: canvas.left + ((_p.x + 1) / 2) * width, clientY: canvas.top + ((1 - _p.y) / 2) * height };
  }

  // ── feedback ─────────────────────────────────────────────────────────────────────────────────

  _setHover(joint, ring) {
    if (joint === this.hoverJoint && ring === this.hoverRing) return;
    this.hoverJoint = joint;
    this.hoverRing = ring;
    this._paint();
    if (!joint && ring < 0) this._showTip(null); // hidden, or the ragdoll's label
  }

  /** Highlights, rings and cursor from the current state; redraws. */
  _paint() {
    this.display.setHot([this.selected, this.hoverJoint]);
    this.gizmo.setHot(this.dragging ? this.dragging.ring : this.hoverRing);
    this.canvas.style.cursor = this.dragging ? 'grabbing' : this.hoverRing >= 0 ? 'grab' : this.hoverJoint ? 'pointer' : '';
    this.app.requestRender();
  }

  /**
   * Tooltip for what is hovered or dragged, beside the pointer `event` (and clear of the hand
   * cursor). With nothing hovered while the ragdoll is on, it labels the selected joint instead.
   */
  _showTip(event) {
    const ring = this.dragging ? this.dragging.ring : this.hoverRing;
    let point = event;
    if (ring >= 0 && this.selected && event) {
      const { label, axis } = GIZMO_RINGS[ring];
      const value = this.editor.draft?.joints[this.selected]?.[ring] ?? 0;
      const [min, max] = this._limits(this.selected)[ring];
      this.tipName.textContent = `${label} ${round(value)}°`;
      this.tipCode.textContent = `${this.selected} · local ${axis} · ${min}…${max}`;
    } else if (this.hoverJoint && event) {
      this.tipName.textContent = boneLabel(this.hoverJoint);
      this.tipCode.textContent = this.hoverJoint === 'hand' ? 'hand · fixed' : this._limp ? RAGDOLL_HINT : this.hoverJoint;
    } else if (this.selected && this._limp && this.app.settings.showBones) {
      this.tipName.textContent = boneLabel(this.selected);
      this.tipCode.textContent = RAGDOLL_HINT;
      point = this._jointPoint(this.selected);
    } else {
      this.tip.hidden = true;
      return;
    }
    this.tip.hidden = false;
    const stage = this.app.container.getBoundingClientRect();
    const px = point.clientX - stage.left;
    const py = point.clientY - stage.top;
    // The hand cursor's canvas spans from (pointer − hotspot) over its size: keep to its right.
    const cursor = point === event ? this.app.handCursor : null;
    const right = cursor?.visible ? cursor.size.width - cursor.hotspot.x : 0;
    const left = cursor?.visible ? cursor.hotspot.x : 0;
    const width = this.tip.offsetWidth;
    const height = this.tip.offsetHeight;
    let x = px + Math.max(TIP_GAP, right + 4);
    if (x + width > stage.width - 4) x = px - Math.max(TIP_GAP, left + 4) - width;
    const y = Math.min(stage.height - height - 4, Math.max(4, py + TIP_GAP));
    this.tip.style.transform = `translate(${Math.round(Math.max(4, x))}px, ${Math.round(y)}px)`;
  }
}
