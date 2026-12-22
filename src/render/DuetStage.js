import * as THREE from 'three';
import { INK_LAYER, OUTLINE_LAYER } from '../config.js';
import { InkBatch } from '../anim/ink.js';
import { ToonOutlineRenderer } from './ToonOutlineRenderer.js';
import { HALO, PLUSH, haloFor, rendererCopy } from './HandSprite.js';
import { inkless, textureReach } from './gloveTexture.js';

const CAMERA_DISTANCE = 1000;
/** The canvas grows in steps of this many CSS px and shrinks only by more than SHRINK_SLACK. */
const SIZE_STEP = 16;
const SHRINK_SLACK = 3 * SIZE_STEP;
/** Largest canvas side (CSS px). */
const MAX_SIDE = 1536;
/** Ink beyond the surface, in stroke widths: half the stroke plus the closing radius, with slack. */
const INK_REACH = 0.8;
/**
 * Stand-in for a glove drawn on the other layer (a duet of an Outline Icon hand and a muppet one):
 * depth only, so it still hides what is behind it, and inkless (userData.inkless: in the outline
 * passes an occluder like a muppet glove, src/render/gloveTexture.js), so it adds no ink.
 */
const STAND_IN = new THREE.MeshBasicMaterial({ name: 'DuetStandIn', colorWrite: false });
STAND_IN.userData.inkless = true;

const _box = new THREE.Box3();

/**
 * One transparent canvas, fixed over the page, on which two hand sprites' rigs are drawn TOGETHER
 * while a two-hand emote plays (src/anim/DuetPlayer.js): one scene, one renderer, one outline pass,
 * so contacts, occlusion and the shared outline between the hands are right.
 *
 *   const stage = new DuetStage({ settings });
 *   stage.add(cursor); stage.add(helper, lightTurn);  // sprite.joinDuet(stage): holders join stage.scene
 *   stage.origin = { x, y }; stage.scale = 0.5;       // page px of the world origin; CSS px per u
 *   stage.draw();                                     // after writing both rigs
 *   stage.releaseAll();                               // sprite.leaveDuet() each, and hide
 *
 * World units are u (the hands' own), x right, y up, z toward the viewer; the camera looks down −z
 * from the front, so a world point W is drawn at page (origin.x + scale·W.x, origin.y − scale·W.y).
 * The holders keep their own transforms (a left hand's mirror); `light` per sprite turns its glove's
 * key light (a hand-over from a view lit from elsewhere eases back to the front's). The canvas is
 * fitted around both hands and the ink, with the origin on a device pixel, and moved by a CSS
 * transform, like a HandSprite's, and wears the sprites' own filter (see draw()). `ink` is the
 * stage's own InkBatch (impact ticks, bursts), in world u, with a glove-white halo of its own so it
 * reads over the hands and page controls.
 */
export class DuetStage {
  constructor({ settings, zIndex = 2147482990, className = 'bb-duet-stage' } = {}) {
    this.settings = settings;
    /** Page point (client CSS px) of the world origin: the meeting point. */
    this.origin = { x: 0, y: 0 };
    /** CSS px per u. */
    this.scale = 48 / 140;
    /** Sprites whose rigs are drawn here (joinDuet adds their holders to `scene`). */
    this.sprites = [];
    /** sprite → key light turn (Quaternion), identity when absent. */
    this.lights = new Map();
    /** Origin inside the canvas, CSS px; canvas size, CSS px. */
    this.hotspot = { x: 0, y: 0 };
    this.size = { width: 0, height: 0 };
    this.stats = { draws: 0, drawMs: 0 };

    this.el = document.createElement('div');
    this.el.className = className;
    this.el.style.cssText = `position:fixed;left:0;top:0;width:0;height:0;z-index:${zIndex};pointer-events:none;will-change:transform;`;
    this.el.hidden = true;
    document.body.append(this.el);

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, CAMERA_DISTANCE * 4);
    this.camera.layers.set(OUTLINE_LAYER);
    this.camera.layers.enable(INK_LAYER);
    this.camera.position.set(0, 0, CAMERA_DISTANCE);
    this.camera.updateMatrixWorld();
    this.scene = new THREE.Scene();
    /** The stage's ink lives under this (identity) group: primitives in world u. */
    this.inkHost = new THREE.Group();
    this.inkHost.name = 'duetInk';
    this.scene.add(this.inkHost);
    this.ink = new InkBatch(this.inkHost).addHalo();
    /**
     * What it draws with: one layer (renderer, canvas, outline, material copies), and a second one
     * under it, made the first time an Outline Icon hand and a muppet hand play together (see draw()).
     */
    this.main = this._layer();
    this._plush = null;
    this.renderer = this.main.renderer;
    this.canvas = this.main.canvas;
    this.outline = this.main.outline;
  }

  /** True while the stage shows (between the first draw() and hide()). */
  get shown() {
    return !this.el.hidden;
  }

  /** Lend `sprite`'s rig to the stage (HandSprite.joinDuet), its key light turned by `light`. */
  add(sprite, light = null) {
    if (!this.sprites.includes(sprite)) this.sprites.push(sprite);
    sprite.joinDuet(this);
    this.lights.set(sprite, light ?? new THREE.Quaternion());
  }

  /** Give every rig back (HandSprite.leaveDuet) and hide. */
  releaseAll() {
    for (const sprite of this.sprites) sprite.leaveDuet();
    this.sprites.length = 0;
    this.lights.clear();
    this.ink.clear();
    this.hide();
  }

  hide() {
    this.el.hidden = true;
  }

  /** Client px of world point `world` (see the class comment). */
  clientOf(world) {
    return { x: this.origin.x + world.x * this.scale, y: this.origin.y - world.y * this.scale };
  }

  /**
   * Fit the canvas around the hands and the ink, draw, and place it over the page.
   *
   * The canvas wears the sprites' own filter (HandSprite's haloFor: the glove-white HALO round an
   * Outline Icon hand, the soft PLUSH shadow under a muppet one), so the hands look as they did as
   * sprites when the duet takes over and when it gives them back. One CSS filter cannot be both, so
   * while an icon hand and a muppet hand play together each is drawn on a layer of its own wearing
   * its filter, the muppet's under the icon's: the same scene and camera, the other layer's glove
   * drawn depth-only (STAND_IN), so occlusion between the hands stays right; the stage's ink is on
   * the icon layer.
   */
  draw() {
    if (this.main.lost) return;
    const t0 = performance.now();
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const scale = this.scale;
    const b = this._bounds();
    // The ink's reach, and a muppet glove's strands past its surface.
    let fur = 0;
    for (const sprite of this.sprites) for (const mesh of sprite.rig.meshes) fur = Math.max(fur, textureReach(mesh.material, 1 / (scale * ratio)));
    const margin = ((Number(this.settings.strokeWidth) || 0) * INK_REACH + fur) * scale + 2;
    const half = MAX_SIDE / 2;
    const left = Math.min(half, Math.max(0, -b.minX) * scale + margin);
    const right = Math.min(half, Math.max(0, b.maxX) * scale + margin);
    const top = Math.min(half, Math.max(0, b.maxY) * scale + margin);
    const bottom = Math.min(half, Math.max(0, -b.minY) * scale + margin);
    this._fitCanvas(left + right, top + bottom, ratio);

    // The origin on the device pixel grid (the canvas then lands on whole device pixels), plus the
    // origin's own sub-pixel phase.
    const hx = Math.round(left * ratio) / ratio;
    const hy = Math.round(top * ratio) / ratio;
    this.hotspot.x = hx;
    this.hotspot.y = hy;
    const ox = this.origin.x - hx;
    const oy = this.origin.y - hy;
    const px = Math.round(ox * ratio) / ratio;
    const py = Math.round(oy * ratio) / ratio;
    const camera = this.camera;
    camera.left = -(hx + ox - px) / scale;
    camera.right = (this.size.width - hx - (ox - px)) / scale;
    camera.top = (hy + oy - py) / scale;
    camera.bottom = -(this.size.height - hy - (oy - py)) / scale;
    camera.updateProjectionMatrix();

    const meshes = this.sprites.flatMap((sprite) => sprite.rig.meshes.filter((mesh) => mesh.visible));
    const icons = meshes.filter((mesh) => !inkless(mesh));
    const muppets = meshes.filter((mesh) => inkless(mesh));
    if (icons.length && muppets.length) {
      const plush = (this._plush ??= this._layer(true));
      plush.canvas.hidden = false;
      // Under: the muppet gloves, the icon ones standing in, no stage ink.
      const ink = this.inkHost.visible;
      this.inkHost.visible = false;
      try {
        this._render(plush, PLUSH, icons);
      } finally {
        this.inkHost.visible = ink;
      }
      this._render(this.main, HALO, muppets);
    } else {
      if (this._plush) this._plush.canvas.hidden = true;
      this._render(this.main, haloFor(meshes), []);
    }
    this.el.style.transform = `translate(${px}px, ${py}px)`;
    this.el.hidden = false;
    this.stats.draws++;
    this.stats.drawMs = performance.now() - t0;
  }

  dispose() {
    this.releaseAll();
    this.ink.dispose();
    for (const layer of [this.main, this._plush]) {
      if (!layer) continue;
      layer.outline.dispose();
      layer.renderer.dispose();
    }
    this.el.remove();
  }

  // ── internals ──────────────────────────────────────────────────────────────────────────────

  /**
   * A layer: its renderer and canvas (in `el`; `under`: below the others), outline renderer, this
   * renderer's material copies, the size it was set to, and its context loss.
   */
  _layer(under = false) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = false;
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = `display:block;position:absolute;left:0;top:0;filter:${HALO};`;
    if (under) this.el.prepend(canvas);
    else this.el.append(canvas);
    const layer = {
      renderer,
      canvas,
      outline: new ToonOutlineRenderer(renderer, this.scene, this.camera, this.settings, { occluders: false, deviceGBuffer: true }),
      clones: new WeakMap(),
      sized: { width: 0, height: 0, ratio: 0 },
      filter: HALO,
      lost: false,
    };
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      layer.lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      layer.lost = false;
      layer.outline.restoreContext();
      layer.clones = new WeakMap();
      layer.sized.ratio = 0;
    });
    if (this.size.width) this._sizeLayer(layer, this.size.width, this.size.height, this._ratio);
    return layer;
  }

  /** Draw the scene on `layer`, wearing `filter`, with `standIns` drawn depth-only. */
  _render(layer, filter, standIns) {
    if (layer.lost) return;
    if (filter !== layer.filter) layer.canvas.style.filter = layer.filter = filter;
    this._sizeLayer(layer, this.size.width, this.size.height, this._ratio);
    const swapped = this._swapMaterials(layer, standIns);
    try {
      layer.outline.render();
    } finally {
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
    this.size.width = w;
    this.size.height = h;
    this._ratio = ratio;
  }

  _sizeLayer(layer, w, h, ratio) {
    const sized = layer.sized;
    if (sized.width === w && sized.height === h && sized.ratio === ratio) return;
    Object.assign(sized, { width: w, height: h, ratio });
    layer.renderer.setPixelRatio(ratio);
    layer.renderer.setSize(w, h);
    layer.outline.setSize(w, h);
  }

  /** World x/y extent (u) of every lent rig's surface and of the scene's ink. */
  _bounds() {
    const b = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
    const add = (x, y) => {
      if (x < b.minX) b.minX = x;
      if (x > b.maxX) b.maxX = x;
      if (y < b.minY) b.minY = y;
      if (y > b.maxY) b.maxY = y;
    };
    for (const sprite of this.sprites) {
      for (const mesh of sprite.rig.meshes) {
        if (!mesh.visible) continue;
        const e = mesh.matrixWorld.elements;
        const p = mesh.geometry.attributes.position.array;
        for (let i = 0; i < p.length; i += 3) add(e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2] + e[12], e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13]);
      }
    }
    this.scene.traverseVisible((object) => {
      if (!object.geometry || !object.layers.isEnabled(INK_LAYER) || object.layers.isEnabled(OUTLINE_LAYER)) return;
      _box.setFromObject(object);
      if (_box.isEmpty()) return;
      add(_box.min.x, _box.min.y);
      add(_box.max.x, _box.max.y);
    });
    if (b.minX > b.maxX) Object.assign(b, { minX: -1, maxX: 1, minY: -1, maxY: 1 });
    return b;
  }

  /**
   * Each lent rig's glove drawn through `layer`'s renderer's own copy, its key light turned; the
   * meshes in `standIns` drawn depth-only instead (STAND_IN).
   */
  _swapMaterials(layer, standIns) {
    const swapped = [];
    for (const sprite of this.sprites) {
      const light = this.lights.get(sprite);
      for (const mesh of sprite.rig.meshes) {
        const material = mesh.material;
        if (standIns.includes(mesh)) {
          swapped.push([mesh, material]);
          mesh.material = STAND_IN;
          continue;
        }
        if (!material?.isShaderMaterial || !material.lights) continue;
        swapped.push([mesh, material]);
        const copy = rendererCopy(layer.clones, material);
        const key = copy.uniforms.uKeyDirection?.value;
        if (key && light) key.applyQuaternion(light);
        mesh.material = copy;
      }
    }
    return swapped;
  }
}
