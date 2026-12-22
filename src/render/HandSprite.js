import * as THREE from 'three';
import { GRID_HEIGHT, INK_LAYER, OUTLINE_LAYER, PALETTE } from '../config.js';
import { HandRig } from '../rig/HandRig.js';
import { CapsuleRig } from '../rig/CapsuleRig.js';
import { PoseController } from '../anim/PoseController.js';
import { MotionLayers } from '../anim/MotionLayers.js';
import { createHandMaterial, setHandFill, updateHandMaterial } from './materials.js';
import { ToonOutlineRenderer } from './ToonOutlineRenderer.js';
import { furSettling, handTexture, inkless, setHandTexture, textureName, textureReach } from './gloveTexture.js';

const CAMERA_DISTANCE = 1000;
/** The canvas grows in steps of this many CSS px and shrinks only by more than SHRINK_SLACK. */
const SIZE_STEP = 16;
const SHRINK_SLACK = 3 * SIZE_STEP;
/** Largest canvas side (CSS px), whatever the overlays do. */
const MAX_SIDE = 1024;
/** Largest backing store pixel ratio (the canvas is still placed on the screen's device pixels). */
const MAX_RATIO = 3;
/** Ink beyond the surface, in stroke widths: half the stroke plus the closing radius, with slack. */
const INK_REACH = 0.8;
/**
 * A thin glove-white ring around everything a sprite draws, sticker-like: four 1 px drop shadows of
 * its canvas (a 1 px dilation of what is drawn). Over ink (a pressed button, the main model's
 * outline) and dark or saturated backgrounds the hand's outline and its emote ink keep their shape,
 * and over busy light ones (a thumbnail's lines) it keeps a gap around them; on plain light ones it
 * is barely there. The compositor applies it: no extra draw, and moving the canvas stays a transform.
 */
export const HALO = ['1px 0', '-1px 0', '0 1px', '0 -1px'].map((offset) => `drop-shadow(${offset} 0 ${PALETTE.glove})`).join(' ');
/**
 * A muppet glove's canvas (src/render/gloveTexture.js) wears a soft shadow instead: its edge is the
 * fuzz of its strands, which a white ring would turn into an outline, and with no ink to read by it
 * needs something under it on a light page (a white pile on the desk): a plush thing lifted a
 * pixel off the page.
 */
export const PLUSH = `drop-shadow(0 1px 1.2px ${PALETTE.ink}66)`;
/** The filter a canvas drawing `meshes` wears: HALO with an icon glove among them, else PLUSH. */
export const haloFor = (meshes) => (meshes.some((mesh) => mesh.visible && !inkless(mesh)) ? HALO : PLUSH);
/** Light uniforms three wires to each renderer's own light state (never shared across renderers). */
const LIGHT_UNIFORMS = new Set(Object.keys(THREE.UniformsLib.lights));
/** Mesh resolution of a sprite's own rig (u): ~21k triangles, finer than a device pixel at cursor sizes. */
export const SPRITE_RESOLUTION = 1.5;
/** A swap of hands (setHandedness) turns the hand edge-on and back in this long (s). */
export const FLIP_TIME = 0.3;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

const _pin = new THREE.Vector3();
const _back = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _box = new THREE.Box3();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _turn = new THREE.Quaternion();
const IDENTITY = new THREE.Quaternion();

const smootherstep = (u) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * v * (v * (v * 6 - 15) + 10);
};

/** Every live sprite, advanced and drawn by stepSprites(). */
const live = new Set();

/** The reflection across the plane through `point` with unit normal `n`, as a Matrix4 (into `target`). */
export function reflectionAcross(n, point, target = new THREE.Matrix4()) {
  // I − 2 n nᵀ, and the translation that keeps `point` fixed: 2 (point · n) n.
  const d = 2 * point.dot(n);
  const { x, y, z } = n;
  return target.set(
    1 - 2 * x * x, -2 * x * y, -2 * x * z, d * x,
    -2 * y * x, 1 - 2 * y * y, -2 * y * z, d * y,
    -2 * z * x, -2 * z * y, 1 - 2 * z * z, d * z,
    0, 0, 0, 1,
  );
}

/**
 * Run `fn` with `scene`'s root matrix set to `matrix` (a reflection: three flips the winding of the
 * mirrored matrices, normals and outlines follow), then put the root back as it was.
 */
export function withRootMatrix(scene, matrix, fn) {
  const auto = scene.matrixAutoUpdate;
  scene.matrixAutoUpdate = false;
  scene.matrix.copy(matrix);
  scene.updateMatrixWorld(true);
  try {
    return fn();
  } finally {
    scene.matrixAutoUpdate = auto;
    scene.matrix.compose(scene.position, scene.quaternion, scene.scale);
    scene.updateMatrixWorld(true);
  }
}

/**
 * This renderer's copy of a glove material (`clones`: a WeakMap source → copy, one per renderer).
 * A ShaderMaterial with `lights: true` shares its uniforms object with every renderer that draws
 * it, and each renderer points the light uniforms at its own light state, so another renderer would
 * end up reading this one's lights. The copy has its own uniforms, refreshed from the source on
 * every call (shading strength, colours…). Shared with the duet stage (src/render/DuetStage.js).
 */
export function rendererCopy(clones, source) {
  let copy = clones.get(source);
  if (!copy || copy.userData.sourceVersion !== source.version) {
    copy?.dispose();
    copy = source.clone();
    copy.userData.sourceVersion = source.version;
    clones.set(source, copy);
  }
  for (const [name, uniform] of Object.entries(source.uniforms)) {
    if (LIGHT_UNIFORMS.has(name)) continue;
    const target = copy.uniforms[name];
    const value = uniform.value;
    if (!target) copy.uniforms[name] = { value };
    else if (value?.isVector2 || value?.isVector3 || value?.isVector4 || value?.isColor || value?.isMatrix3 || value?.isMatrix4) {
      target.value.copy(value);
    } else target.value = value;
  }
  return copy;
}

/**
 * Advance and draw every live HandSprite: main.js calls it once per animation frame, after the main
 * frame (so a sprite showing the main rig sees this frame's state). A failing sprite is reported
 * through `onError` and does not stop the others.
 */
export function stepSprites(dt, onError = (error) => console.error(error)) {
  for (const sprite of live) {
    try {
      sprite.frame(dt);
    } catch (error) {
      onError(error);
    }
  }
}

/**
 * A hand drawn on its own small transparent canvas, fixed above the page (pointer-events: none),
 * with one of its points pinned at a page point: the hand cursor, a second "helping" hand.
 *
 *   const sprite = new HandSprite({ settings, handedness: 'left', getPose, pose: 'wave', handSize: 64 });
 *   sprite.setPin(x, y);              // client px; setPin(null) hides it
 *   sprite.setPose('pointer');        // its own PoseController (transitions follow settings.transition)
 *   sprite.playEmote('bye-bye');      // its own MotionLayers: emotes and the ragdoll (sprite.ragdoll = true)
 *   sprite.setFill('#78CFF2');        // a costume colour for its own glove (the ink stays ink)
 *   sprite.dispose();
 *
 * It owns a WebGLRenderer, a ToonOutlineRenderer (no occluders, device-resolution G-buffer), an
 * orthographic camera seen from the front, a scene and a HandRig at SPRITE_RESOLUTION (the rest build
 * is cached in HandRig, so a second sprite costs a few ms). A left hand is the mirror image of the
 * right: the rig hangs under a holder with scale.x = −1, which is a negative X scale on the rig with
 * its facing (and position) mirrored, so every pose and emote written for the right hand reads as a
 * left hand while the rig, the PoseController and the motion layers keep the right-hand conventions
 * in the holder's space. three flips the winding for the mirrored matrix, normals go through the
 * normal matrix, markers (getMarkerWorld) are in true world space. setHandedness() swaps it live: the
 * hand turns edge-on about the view's vertical through its pinned point, the mirror switches while it
 * is edge-on (where a mirror does not show) and it turns back, still doing what it did.
 *
 * `settings` is a per-sprite view of the app's settings (Object.create): stroke, outline, shading,
 * animate and transition are read live from the app; a sprite's own keys (`ragdoll`) shadow them.
 *
 * The pin: `marker` (a MARKERS name) or, when null, the pose's hotspot as the PoseController glides
 * it (and as an emote floats it). The camera looks at the pinned point and puts it on a whole device
 * pixel of a canvas fitted to the hand; moving the pin only moves the canvas (a CSS transform).
 * Changing what is pinned glides (`pinOffset` fades out over the transition time) instead of jumping.
 * It draws only when something changed: its pose, layers or glides moved, its settings or size changed.
 * The canvas wears a thin glove-white halo (HALO, a CSS filter) so the hand reads on any background.
 */
export class HandSprite {
  /**
   * @param {object} options
   * @param {object} options.settings      the app's settings (read live)
   * @param {'right' | 'left'} [options.handedness]
   * @param {THREE.Material} [options.material]  glove material (default: a new one, kept to the settings);
   *   drawn through a copy of its own, so it may be the main view's material
   * @param {(id: string) => object} [options.getPose]  pose id → pose (setPose(id), emotes' `set: { pose }`)
   * @param {object | string} [options.pose]  first pose (default: the bind pose)
   * @param {string} [options.fill]  fill colour of its own glove ('#RRGGBB'; default white; needs no `material`)
   * @param {number} [options.handSize]  the 140 u grid's height in CSS px; null follows settings.cursorSize
   * @param {number} [options.resolution]  own rig's mesh resolution (u)
   * @param {number} [options.zIndex]
   * @param {string} [options.className]  class of the fixed layer
   */
  constructor({
    settings,
    handedness = 'right',
    material = null,
    getPose = null,
    pose = null,
    fill = null,
    handSize = null,
    resolution = SPRITE_RESOLUTION,
    zIndex = 2147483000,
    className = 'bb-hand-sprite',
  } = {}) {
    this.settings = Object.create(settings);
    this.settings.ragdoll = false;
    this.handedness = handedness === 'left' ? 'left' : 'right';
    this.getPose = getPose;
    this.handSize = handSize;
    /** False hides the sprite whatever its pin (subclasses may derive it from settings). */
    this.shown = true;
    /** Page point (client CSS px) the pinned point sits on, or null (hidden). */
    this.pin = null;
    /** Marker pinned at `pin`; null: the pose's hotspot (gliding with transitions and emotes). */
    this.marker = null;
    /** Pinned point inside the canvas, CSS px (on the device pixel grid; _phase adds a fractional pin's part). */
    this.hotspot = { x: 0, y: 0 };
    this._phase = { x: 0, y: 0 };
    /** Canvas size in CSS px. */
    this.size = { width: 0, height: 0 };
    /** What the last draw drew around the pinned point (CSS px, its outline and halo included). */
    this.extent = { left: 0, right: 0, top: 0, bottom: 0 };
    /** World offset (view plane) added to the pinned point: what is left of a pin change's glide. */
    this.pinOffset = new THREE.Vector3();
    /** Turn applied to the glove's key light in the own view (eases a hand-over from another view). */
    this.lightTurn = new THREE.Quaternion();
    /** Draw count and the last draw's CPU time (ms), for profiling. */
    this.stats = { draws: 0, drawMs: 0 };
    /**
     * The duet stage the rig is lent to (joinDuet), or null. Meanwhile the sprite neither advances
     * nor draws: the stage draws its rig, with the other hand's, on one shared canvas.
     */
    this.duet = null;
    /** The swap's turn in progress (setHandedness), or null. */
    this._flip = null;
    /**
     * fn(settings) → the material its own glove wears ('icon' | 'felt' | 'hairy'), read every frame;
     * null keeps its material's (a shared material's texture is its owner's: the main view's).
     */
    this.textureOf = null;

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = false;
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = `display:block;position:absolute;left:0;top:0;filter:${HALO};`;

    this.el = document.createElement('div');
    this.el.className = className;
    this.el.style.cssText = `position:fixed;left:0;top:0;width:0;height:0;z-index:${zIndex};pointer-events:none;will-change:transform;`;
    this.el.hidden = true;
    this.el.append(this.canvas);
    document.body.append(this.el);

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, CAMERA_DISTANCE * 4);
    this.camera.layers.set(OUTLINE_LAYER);
    this.camera.layers.enable(INK_LAYER);

    // Own scene: the rig under its holder (the mirror of a left hand). No lights: the glove shades
    // from its key-light uniform, and nothing here casts shadows.
    this.scene = new THREE.Scene();
    this.holder = new THREE.Group();
    this.holder.name = `${this.handedness}Hand`;
    if (this.handedness === 'left') this.holder.scale.x = -1;
    this.holder.updateMatrixWorld(true);
    this.scene.add(this.holder);
    this._ownsMaterial = !material;
    this.material = material ?? createHandMaterial(this.settings, fill ? { fill } : undefined);
    this.rig = settings.rig === 'capsule' ? new CapsuleRig({ material: this.material }) : new HandRig({ material: this.material, resolution });
    this.holder.add(this.rig.object);
    this.poseController = new PoseController(this.rig, { settings: this.settings });
    /** Emotes and the ragdoll over the sprite's pose; the ragdoll maps pointer px through this canvas. */
    // Over the page, emote ink keeps a glove-white edge on dark controls from the canvas's HALO (the
    // ink's own wider halo, InkBatch.addHalo(), would swell the marks into one white blob over ink).
    this.motion = new MotionLayers(this.rig, this.poseController, { settings: this.settings, camera: this.camera, getPose, element: this.canvas });
    this.poseController.setPose(this._resolvePose(pose) ?? { id: 'bind', hotspot: 'index_tip', root: [0, 0, 0], joints: {} }, { animate: false });

    // A hand this small gets its G-buffer at full device resolution.
    this.outline = new ToonOutlineRenderer(this.renderer, this.scene, this.camera, this.settings, { occluders: false, deviceGBuffer: true });

    /** The sprite's own view: its rig, from the front. */
    this.ownView = {
      scene: this.scene,
      rig: this.rig,
      orientation: IDENTITY,
      light: this.lightTurn,
      pin: (target, withOffset) => this._ownPin(target, withOffset),
    };

    /** Source material → its copy for this renderer (see _materialFor). */
    this._clones = new WeakMap();
    this._stale = true;
    this._lost = false;
    this._shownNow = null;
    this._signature = '';
    this._glide = null;
    this._sizedFor = { width: 0, height: 0, ratio: 0 };
    /** Device pixels per CSS px the canvas was last placed for (devicePixelRatio at the draw). */
    this._grid = 1;

    this.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this._lost = true;
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this._lost = false;
      // Fresh outline targets and glove copies: the old ones belong to the lost context.
      this.outline.restoreContext();
      this._clones = new WeakMap();
      this._sizedFor.ratio = 0; // re-apply the canvas size
      this._render();
    });
    live.add(this);
  }

  /** Shown: `shown`, pinned somewhere, a working context, and its rig not lent to a duet. */
  get visible() {
    return this.shown && this.pin !== null && !this._lost && !this.duet;
  }

  /** True while the rig is drawn mirrored (a left hand): its holder's x scale is negative. */
  get mirrored() {
    return this.holder.scale.x < 0;
  }

  /** True while a swap of hands turns it (setHandedness). */
  get flipping() {
    return !!this._flip;
  }

  /**
   * What it draws now: { scene, rig, orientation (camera quaternion), light (key light turn or
   * null), pin(target, withOffset), reflect } (its own view, or a subclass's: the hand cursor's
   * mirror of the main model).
   */
  get view() {
    return this._view();
  }

  /**
   * Become the `handedness` hand ('right' | 'left'): whatever it shows (pose, transition, emotes,
   * ragdoll, ink, glides) goes on as its mirror image. Animated, the hand turns edge-on about the
   * view's vertical through its pinned point (which stays put), switches while edge-on and turns
   * back, FLIP_TIME s in all; asked back mid-turn, it turns back the way it came from where it is.
   * Instant without animation or while not shown. `handedness` is the hand it is (or is becoming);
   * `mirrored` is how it is drawn now.
   */
  setHandedness(handedness, { animate = this.settings.animate !== false } = {}) {
    const to = handedness === 'left' ? 'left' : 'right';
    if (to === this.handedness) return;
    this.handedness = to;
    const flip = this._flip;
    if (flip) flip.dir = to === flip.to ? 1 : -1;
    else if (animate && this.visible) {
      const sign = to === 'left' ? 1 : -1;
      this._flip = { from: to === 'left' ? 'right' : 'left', to, p: 0, dir: 1, sign: [sign, sign] };
    }
    if (!animate || !this.visible) this.finishFlip();
    this._stale = true;
  }

  /** A swap's turn in progress ends now: drawn as the hand it is (a duet takes the rig as it is). */
  finishFlip() {
    this._flip = null;
    this._setMirror(this.handedness === 'left');
  }

  /** CSS px of the 140 u grid: handSize, or settings.cursorSize. */
  get handSizePx() {
    return Math.max(1, Number(this.handSize ?? this.settings.cursorSize) || 48);
  }

  /** The ragdoll of this sprite's own rig (MotionLayers' Ragdoll, settings.ragdoll of the sprite). */
  get ragdoll() {
    return !!this.settings.ragdoll;
  }

  set ragdoll(on) {
    this.settings.ragdoll = !!on;
    this._stale = true;
  }

  /** Pin the sprite at client (x, y) CSS px; setPin(null) hides it. Moves the canvas, draws only if stale. */
  setPin(x, y) {
    this.pin = x == null ? null : { x, y };
    if (this.visible && (this._stale || !this._place())) this._render();
    else this._show();
  }

  /**
   * Pin `marker` (a MARKERS name, null: the pose's hotspot) instead; the hand glides so the new
   * point arrives under the pin over the transition time instead of jumping.
   */
  setMarker(marker = null) {
    if (marker === this.marker) return;
    const before = this.ownView.pin(_pin.clone(), true);
    this.marker = marker;
    this._glideFrom(before, null);
  }

  /** Go to `pose` (a pose or its id) on the sprite's own rig; animated per settings. */
  setPose(pose, options = {}) {
    const def = this._resolvePose(pose);
    if (!def) return;
    this.poseController.setPose(def, { animate: this.settings.animate !== false, ...options });
    this._stale = true;
  }

  /** Fill colour of the glove ('#RRGGBB'): white unless set with `fill` or setFill(). */
  get fill() {
    return this.material.userData.fill ?? '#FFFFFF';
  }

  /**
   * Dress the sprite's own glove in `color` ('#RRGGBB'): lit parts take it, the shading a darker
   * shade of it, the outline stays ink. Only for a sprite with its own material (not the main view's).
   */
  setFill(color) {
    if (!this._ownsMaterial) throw new Error('HandSprite.setFill: the glove material is shared (pass no `material`)');
    setHandFill(this.material, color);
    this._stale = true;
  }

  /** Play an emote on the sprite's own rig (its ragdoll goes off first); resolves like app.playEmote. */
  playEmote(id, options) {
    this.settings.ragdoll = false;
    this._stale = true;
    return this.motion.emotes.play(id, options);
  }

  /** Redraw at the next frame (settings the signature does not cover, a material swap…). */
  invalidate() {
    this._stale = true;
  }

  /**
   * Advance the sprite's own pose, motion layers and glides by dt (s). True if what it shows moved.
   * Subclasses that draw something else (the hand cursor's mirror) override it.
   */
  update(dt) {
    let moved = this._stepFlip(dt);
    if (this.poseController.update(dt)) moved = true;
    if (this.motion.update(dt)) moved = true;
    if (this._stepGlide(dt)) moved = true;
    return moved;
  }

  /** stepSprites hook: update, then draw if anything changed (settings, size and pixel ratio included). */
  frame(dt) {
    if (this.duet) {
      // Lent to a duet: the stage drives and draws the rig; draw afresh once it is back.
      this._stale = true;
      this._show();
      return;
    }
    let moved = this.update(dt);
    // A muppet glove's strands still settling after a move (its own rig: a shared one's view redraws it).
    if (this._view().rig === this.rig && furSettling(this.rig)) moved = true;
    const s = this.settings;
    const own = this._ownsMaterial && this.textureOf;
    const texture = own ? textureName(this.textureOf(s)) : handTexture(this.material);
    const signature = `${s.strokeWidth}|${s.outline}|${s.shadow}|${s.castShadow}|${this.handSizePx}|${window.devicePixelRatio}|${texture}`;
    if (signature !== this._signature) {
      this._signature = signature;
      if (this._ownsMaterial) updateHandMaterial(this.material, s);
      if (own) setHandTexture(this.material, texture);
      moved = true;
    }
    if (moved || this._stale) this._render();
    else this._show();
  }

  /** Draw now if visible (else remember to when it shows). */
  render() {
    this._render();
  }

  /** Draw now if visible, else mark stale (what render() does; subclasses may give render() another meaning). */
  _render() {
    if (this.visible) {
      this._stale = false;
      const t0 = performance.now();
      this._draw(this._view());
      this.stats.draws++;
      this.stats.drawMs = performance.now() - t0;
      this._place();
    } else this._stale = true;
    this._show();
  }

  /** Client CSS px where `world` is drawn now (through the sprite's camera and canvas as laid out). */
  project(world) {
    _v.copy(world).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return { x: rect.left + ((_v.x + 1) / 2) * rect.width, y: rect.top + ((1 - _v.y) / 2) * rect.height };
  }

  /** Client CSS px where the pinned point (without what is left of a glide) is drawn: pin error = distance to `pin`. */
  drawnPin() {
    return this.project(this._view().pin(_pin, false));
  }

  /** Client CSS px of a marker of the sprite's own rig (a speech bubble's anchor…). */
  markerClient(name) {
    return this.project(this.rig.getMarkerWorld(name, _pin));
  }

  /**
   * Client CSS px where the view draws `world` (a point of the scene it shows) once it is drawn as
   * things stand: its pinned point (with what is left of a glide) on the pin, the view's
   * orientation, handSizePx. No layout read, and right before the first draw too. Null unpinned.
   */
  clientOf(world) {
    if (!this.pin) return null;
    const view = this._view();
    view.pin(_pin, true);
    _v.copy(world).sub(_pin).applyQuaternion(_q.copy(view.orientation).invert());
    if (view.reflect) _v.x = -_v.x; // a view drawn reflected across its vertical through the pin
    const scale = this.handSizePx / GRID_HEIGHT;
    return { x: this.pin.x + _v.x * scale, y: this.pin.y - _v.y * scale };
  }

  /**
   * Lend the rig to a duet stage (src/render/DuetStage.js): its holder joins the stage's scene, the
   * sprite stops advancing and drawing and hides. The stage writes the rig directly meanwhile.
   */
  joinDuet(stage) {
    if (this.duet === stage) return;
    this.finishFlip(); // a swap of hands turning now ends at once: the duet starts from the rig as it is
    this.duet = stage;
    stage.scene.add(this.holder);
    this._show();
  }

  /**
   * Take the rig back from the duet: the holder returns (unscaled) to the sprite's scene and the
   * sprite draws again at the next frame. Its pose and layers are as the duet left them: put the
   * sprite in the state the duet ended on (setPose(…, { animate: false })) before the next frame.
   */
  leaveDuet() {
    if (!this.duet) return;
    this.duet = null;
    this.holder.scale.set(this.handedness === 'left' ? -1 : 1, 1, 1);
    this.holder.position.set(0, 0, 0);
    this.scene.add(this.holder);
    this.holder.updateMatrixWorld(true);
    this.rig.object.updateMatrixWorld(true);
    this._shownNow = null; // shown or not, say so again at the next frame
    this._stale = true;
  }

  /**
   * Glide the pinned point from client px `from` (where it is drawn now, e.g. by a duet) to the
   * pin over the transition time, instead of jumping there.
   */
  glidePinFrom(from) {
    if (!this.pin || !from) return;
    const scale = this.handSizePx / GRID_HEIGHT;
    const start = this.ownView.pin(new THREE.Vector3(), false);
    start.x -= (from.x - this.pin.x) / scale;
    start.y += (from.y - this.pin.y) / scale;
    this._glideFrom(start, null);
  }

  dispose() {
    live.delete(this);
    this.motion.dispose();
    this.outline.dispose();
    this.renderer.dispose();
    this.rig.dispose();
    if (this._ownsMaterial) this.material.dispose();
    this.el.remove();
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  /**
   * One frame of a swap's turn: at the edge-on moment the mirror switches (_setMirror), then the turn
   * goes back from the side the hook says (a pose swapped for its half-turned partner turns back
   * from the other side). True while turning.
   */
  _stepFlip(dt) {
    const flip = this._flip;
    if (!flip) return false;
    const before = flip.p;
    flip.p = Math.min(1, Math.max(0, flip.p + (flip.dir * dt) / FLIP_TIME));
    if (before < 0.5 !== flip.p < 0.5) {
      const forward = flip.p >= 0.5;
      const turned = this._setMirror((forward ? flip.to : flip.from) === 'left');
      if (forward) flip.sign[1] = turned ? -flip.sign[0] : flip.sign[0];
      else flip.sign[0] = turned ? -flip.sign[1] : flip.sign[1];
    }
    if ((flip.dir > 0 && flip.p >= 1) || (flip.dir < 0 && flip.p <= 0)) this._flip = null;
    this._stale = true;
    return true;
  }

  /**
   * The swap's turn now: radians about the view's vertical through the pinned point (the camera
   * turns, so the hand shows turned the other way), 0 when not swapping. Eased so it passes edge-on
   * (a quarter turn) fastest; past it, the turn goes back from the side `sign[1]` says.
   */
  _flipAngle() {
    const flip = this._flip;
    if (!flip) return 0;
    const phi = (Math.PI * (1 - Math.cos(Math.PI * flip.p))) / 2; // 0 → π
    return flip.p < 0.5 ? flip.sign[0] * phi : flip.sign[1] * (Math.PI - phi);
  }

  /**
   * Mirror the rig (a left hand) or not, now, keeping whatever it shows as its mirror image: the
   * holder's x scale flips (the layers work in its space and go on), the own view's world offsets (a
   * pin glide's) mirror with it. `_onMirror(left)` lets a subclass follow; true when it swapped the
   * shown pose for its half-turned partner (the hand cursor over a select box).
   */
  _setMirror(left) {
    if (this.mirrored === left) return false;
    this.holder.scale.x = -this.holder.scale.x;
    this.holder.name = `${left ? 'left' : 'right'}Hand`;
    this.holder.updateMatrixWorld(true);
    this.pinOffset.x = -this.pinOffset.x;
    if (this._glide) this._glide.offset.x = -this._glide.offset.x;
    this._stale = true;
    return this._onMirror?.(left) === true;
  }

  /** What to draw: { scene, rig, orientation (camera quaternion), light (key light turn or null), pin(target, withOffset), reflect }. */
  _view() {
    return this.ownView;
  }

  _resolvePose(pose) {
    if (!pose) return null;
    return typeof pose === 'string' ? (this.getPose?.(pose) ?? null) : pose;
  }

  /** The own rig's pinned point (world): the marker or the pose's hotspot, plus the glide's offset. */
  _ownPin(target, withOffset = true) {
    if (this.marker) this.rig.getMarkerWorld(this.marker, target);
    else this.poseController.getHotspotWorld(target);
    return withOffset ? target.add(this.pinOffset) : target;
  }

  /**
   * Start a glide so the point drawn under the pin is `from` (world, own view) now and the pinned
   * point after the transition time; `light`, if given, is where the key light's turn starts.
   */
  _glideFrom(from, light) {
    const duration = this.settings.animate === false ? 0 : Math.max(0, Number(this.settings.transition) || 0);
    this._ownPin(_v, false);
    const offset = from.clone().sub(_v);
    // Only the part in the view plane moves the picture.
    _back.set(0, 0, 1).applyQuaternion(this.ownView.orientation);
    offset.addScaledVector(_back, -offset.dot(_back));
    const turn = (light ?? this.lightTurn).clone();
    if (duration <= 0) {
      this.pinOffset.set(0, 0, 0);
      this.lightTurn.identity();
      this._glide = null;
    } else {
      this.pinOffset.copy(offset);
      this.lightTurn.copy(turn);
      this._glide = { offset, light: turn, t: 0, duration };
    }
    this._stale = true;
  }

  _stepGlide(dt) {
    const glide = this._glide;
    if (!glide) return false;
    glide.t = Math.min(1, glide.t + dt / glide.duration);
    const left = 1 - smootherstep(glide.t);
    this.pinOffset.copy(glide.offset).multiplyScalar(left);
    this.lightTurn.slerpQuaternions(IDENTITY, glide.light, left);
    if (glide.t >= 1) this._glide = null;
    return true;
  }

  _show() {
    const on = this.visible;
    if (on === this._shownNow) return;
    this._shownNow = on;
    this.el.hidden = !on;
    this._onShow?.(on);
  }

  /**
   * Move the canvas so its pinned point sits on the pin, the canvas on whole device pixels (the
   * compositor would snap it there). A pin off the device pixel grid (a fractional pointer) is drawn
   * at its sub-pixel phase instead: false when that phase changed since the draw (redraw needed).
   * The grid is the screen's (devicePixelRatio as of the draw), also above the backing store's cap.
   */
  _place() {
    if (!this.pin) return true;
    const ratio = this._grid;
    const x = this.pin.x - this.hotspot.x;
    const y = this.pin.y - this.hotspot.y;
    const ox = Math.round(x * ratio) / ratio;
    const oy = Math.round(y * ratio) / ratio;
    if (Math.abs(x - ox - this._phase.x) > 1e-4 || Math.abs(y - oy - this._phase.y) > 1e-4) {
      this._stale = true;
      return false;
    }
    this.el.style.transform = `translate(${ox}px, ${oy}px)`;
    return true;
  }

  /** Fit the camera and canvas around the pinned point for what the view shows now, then draw. */
  _draw(view) {
    const { camera, settings } = this;
    // The backing store is capped at 3× (finer is invisible at cursor sizes); placement keeps the
    // screen's own device pixel grid, where pointer positions lie (a 1/4 px grid at 4×).
    const grid = window.devicePixelRatio || 1;
    const ratio = Math.min(grid, MAX_RATIO);
    this._grid = grid;
    const scale = this.handSizePx / GRID_HEIGHT; // CSS px per u

    // The view's orientation, looking at the pinned point: it lands at view (0, 0). A swap of hands
    // turns the camera about its vertical through that point.
    view.pin(_pin, true);
    camera.quaternion.copy(view.orientation);
    const turn = this._flipAngle();
    if (turn) camera.quaternion.multiply(_turn.setFromAxisAngle(Y_AXIS, turn));
    _back.set(0, 0, 1).applyQuaternion(camera.quaternion);
    camera.position.copy(_pin).addScaledVector(_back, CAMERA_DISTANCE);
    camera.updateMatrixWorld();

    // What is drawn, in view u around the pinned point, plus the ink's reach (CSS px) and a muppet
    // glove's strands past its surface.
    const b = this._viewBounds(view);
    let fur = 0;
    for (const mesh of view.rig.meshes) fur = Math.max(fur, textureReach(mesh.material, 1 / (scale * ratio)));
    const ink = ((Number(settings.strokeWidth) || 0) / 2 + fur) * scale + 1; // the outline and the halo
    const extent = this.extent;
    extent.left = Math.max(0, -b.minX) * scale + ink;
    extent.right = Math.max(0, b.maxX) * scale + ink;
    extent.top = Math.max(0, b.maxY) * scale + ink;
    extent.bottom = Math.max(0, -b.minY) * scale + ink;
    const margin = ((Number(settings.strokeWidth) || 0) * INK_REACH + fur) * scale + 2;
    const left = Math.min(MAX_SIDE / 2, Math.max(0, -b.minX) * scale + margin);
    const right = Math.min(MAX_SIDE / 2, Math.max(0, b.maxX) * scale + margin);
    const top = Math.min(MAX_SIDE / 2, Math.max(0, b.maxY) * scale + margin);
    const bottom = Math.min(MAX_SIDE / 2, Math.max(0, -b.minY) * scale + margin);
    this._fitCanvas(left + right, top + bottom, ratio);

    // The pinned point on the device pixel grid, so the canvas lands on whole device pixels, plus
    // the pin's own sub-pixel phase (0 for a mouse, whose positions are on that grid).
    const hx = Math.round(left * grid) / grid;
    const hy = Math.round(top * grid) / grid;
    this.hotspot.x = hx;
    this.hotspot.y = hy;
    const phase = this._phase;
    phase.x = this.pin ? this.pin.x - hx - Math.round((this.pin.x - hx) * grid) / grid : 0;
    phase.y = this.pin ? this.pin.y - hy - Math.round((this.pin.y - hy) * grid) / grid : 0;
    camera.left = -(hx + phase.x) / scale;
    camera.right = (this.size.width - hx - phase.x) / scale;
    camera.top = (hy + phase.y) / scale;
    camera.bottom = -(this.size.height - hy - phase.y) / scale;
    camera.updateProjectionMatrix();

    const halo = haloFor(view.rig.meshes);
    if (halo !== this._halo) this.canvas.style.filter = this._halo = halo;

    const scene = view.scene;
    const background = scene.background;
    const swapped = this._swapMaterials(view);
    scene.background = null;
    this.outline.scene = scene;
    try {
      this.outline.render();
    } finally {
      scene.background = background;
      for (const [mesh, material] of swapped) mesh.material = material;
    }
  }

  /** Canvas at least width × height CSS px: grows in steps, shrinks only when well too big. */
  _fitCanvas(width, height, ratio) {
    const step = (v) => Math.min(MAX_SIDE, Math.ceil(v / SIZE_STEP) * SIZE_STEP);
    let w = this.size.width;
    let h = this.size.height;
    if (width > w || height > h || w - width > SHRINK_SLACK || h - height > SHRINK_SLACK) {
      w = step(width);
      h = step(height);
    }
    const sized = this._sizedFor;
    if (sized.width === w && sized.height === h && sized.ratio === ratio) return;
    sized.width = w;
    sized.height = h;
    sized.ratio = ratio;
    this.size.width = w;
    this.size.height = h;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h);
    this.outline.setSize(w, h);
  }

  /** View-space x/y extent (u, pinned point at 0) of the view rig's surface and of its scene's ink overlays. */
  _viewBounds(view) {
    const viewMatrix = this.camera.matrixWorldInverse;
    const b = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
    const add = (x, y) => {
      if (x < b.minX) b.minX = x;
      if (x > b.maxX) b.maxX = x;
      if (y < b.minY) b.minY = y;
      if (y > b.maxY) b.maxY = y;
    };
    for (const mesh of view.rig.meshes) {
      if (!mesh.visible) continue;
      const e = _m.multiplyMatrices(viewMatrix, mesh.matrixWorld).elements;
      const p = mesh.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        add(e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2] + e[12], e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13]);
      }
    }
    // Ink overlays, and other things drawn with the hand (`userData.bounds`: the helper's googly
    // eyes): the corners of their world boxes.
    view.scene.traverseVisible((object) => {
      if (!object.geometry) return;
      if (!object.userData.bounds && (!object.layers.isEnabled(INK_LAYER) || object.layers.isEnabled(OUTLINE_LAYER))) return;
      _box.setFromObject(object);
      if (_box.isEmpty()) return;
      for (let i = 0; i < 8; i++) {
        _v.set(i & 1 ? _box.max.x : _box.min.x, i & 2 ? _box.max.y : _box.min.y, i & 4 ? _box.max.z : _box.min.z);
        _v.applyMatrix4(viewMatrix);
        add(_v.x, _v.y);
      }
    });
    if (b.minX > b.maxX) Object.assign(b, { minX: -1, maxX: 1, minY: -1, maxY: 1 });
    return b;
  }

  /**
   * Put this renderer's own copy of each rig material on the view rig's meshes; returns [mesh,
   * original] pairs to put back. A ShaderMaterial with `lights: true` shares its uniforms object with
   * every renderer that draws it, and each renderer points the light uniforms at its own light state,
   * so the main renderer would end up reading this one's lights. The copy has its own uniforms,
   * refreshed from the original on every draw (shading strength, colours…); the view's light turn
   * rotates its key light, and a swap's turn turns it with the camera (the hand seems to turn under a
   * light that stays put).
   */
  _swapMaterials(view) {
    const swapped = [];
    // The camera's turn from the view's orientation, in the world (identity when not swapping).
    const turn = _turn.copy(view.orientation).invert().premultiply(this.camera.quaternion);
    const turning = this._flip !== null;
    for (const mesh of view.rig.meshes) {
      const material = mesh.material;
      if (!material?.isShaderMaterial || !material.lights) continue;
      swapped.push([mesh, material]);
      const copy = this._materialFor(material);
      const key = copy.uniforms.uKeyDirection?.value;
      if (key && view.light) key.applyQuaternion(view.light);
      if (key && turning) key.applyQuaternion(turn);
      mesh.material = copy;
    }
    return swapped;
  }

  _materialFor(source) {
    return rendererCopy(this._clones, source);
  }
}
