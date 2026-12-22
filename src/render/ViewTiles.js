import * as THREE from 'three';
import { GRID_HEIGHT, INK_LAYER, OUTLINE_LAYER, VIEWS, viewName } from '../config.js';
import { ToonOutlineRenderer } from './ToonOutlineRenderer.js';

const CAMERA_DISTANCE = 1000;
const D2R = Math.PI / 180;
/** The small views, top to bottom, when the main view shows the front. */
export const TILE_VIEWS = ['left', 'right', 'top', 'three-quarter'];
/** The 140 u grid fills this share of a tile, whatever the main zoom (less if the label needs room). */
const TILE_FILL = 0.75;
/** Every pose stays within 61 u of the orbit target in every preset view; plus half the stroke. */
const TILE_REACH = 64;
/** Tile size (outer, CSS px): this share of the stage's smaller side, within [MIN, MAX]. */
const TILE_SHARE = 0.21;
const TILE_MIN = 56;
const TILE_MAX = 128;
/**
 * Smallest tile (outer CSS px) when the main hand or the stage's height leaves less room than
 * TILE_MIN; with no room even for that, the tiles are hidden until there is.
 */
const TILE_FLOOR = 24;
/** Space (CSS px) kept between the tiles and the main hand's ink. */
const HAND_GAP = 8;
/** Growing back into room the hand left: once that room has stayed the same this long (s), eased (s). */
const GROW_DELAY = 0.25;
const GROW_EASE = 0.08;
/** Frame border (CSS px): the view is drawn inside it. */
export const TILE_BORDER = 2;
/**
 * The label chip over a tile's top-left corner, by tile size (outer CSS px): its height (CSS px; ui.css
 * draws `.bb-tiles[data-label=name]` chips that tall). The tile's camera keeps the hand below it;
 * smaller tiles have no chip.
 */
const LABELS = [
  { min: 100, height: 19, name: 'l' },
  { min: 64, height: 16, name: 'm' },
  { min: 44, height: 13, name: 's' },
];

/** The label chip for a tile of `size` outer CSS px: { height, name }, or null (no chip). */
export function tileLabel(size) {
  return LABELS.find((label) => size >= label.min) ?? null;
}

/** Inset from the stage's edges and gap between tiles (CSS px) for tiles of `size`. */
function spacing(size) {
  if (size >= 100) return { inset: 12, gap: 10 };
  return size >= 48 ? { inset: 8, gap: 6 } : { inset: 6, gap: 4 };
}

const _m = new THREE.Matrix4();

/**
 * The four small views ("projections") floating down the stage's top-left: each the same scene
 * (stage, glove, ink overlays) from another preset, drawn into a rectangle of the main canvas with
 * its own orthographic camera and ToonOutlineRenderer, framed on the centred hand (the 140 u grid
 * fills 75 % of the tile, below the label chip) independently of the main zoom.
 *
 * They stay on the stage and clear of the main hand: their size (the stage's smaller side × 21 %,
 * 56–128 px) shrinks, down to 24 px, until all four fit its height and none meets the hand's
 * projected bounds (its ink plus a gap) in the main view; with no room even then they are hidden.
 * They shrink at once when the hand comes near, and grow back into the room it left once that room
 * has stayed the same for a moment (after a transition, an emote or a drag, not during it).
 *
 *   const tiles = new ViewTiles(renderer, scene, settings, { rig, camera });   // camera: the main one
 *   tiles.layout(width, height);  // stage CSS size → each tile's rect (fitted at once)
 *   tiles.update(dt, moved);      // each frame (measures the hand if `moved`): true if the rects changed
 *   tiles.reset(mainView);        // default views, minus the main one
 *   tiles.swapIn(name, previous); // the tile showing `name` now shows `previous`
 *   tiles.render();               // after the main view, same frame (shadow map not redrawn)
 *   tiles.restoreContext();       // after a WebGL context restore: new outline targets
 *
 * tiles.views: [{ name, camera, rect, outline }] with rect = { x, y, width, height }, CSS px from
 * the canvas's top-left (the area inside the frame's border). tiles.shown is false while hidden,
 * tiles.settled false while they grow back.
 */
export class ViewTiles {
  constructor(renderer, scene, settings, { rig = null, camera = null } = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.settings = settings;
    this.rig = rig;
    this.mainCamera = camera;
    /** Outer tile size (CSS px) in use; 0 while hidden. */
    this.size = 0;
    this._eased = 0;
    this._goal = 0;
    /** Seconds the room for the tiles has stayed the same (growing waits for GROW_DELAY of it). */
    this._still = 0;
    this._stage = { width: 1, height: 1 };
    this.views = TILE_VIEWS.map((name) => {
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, CAMERA_DISTANCE * 4);
      camera.layers.enable(OUTLINE_LAYER);
      camera.layers.enable(INK_LAYER);
      const outline = new ToonOutlineRenderer(renderer, scene, camera, settings, { deviceGBuffer: true });
      const view = { name, camera, rect: { x: 0, y: 0, width: 1, height: 1 }, outline };
      this._aim(view);
      return view;
    });
  }

  /** False while there is no room for the tiles (nothing drawn, no rects listed). */
  get shown() {
    return this.size > 0;
  }

  /** False while the tiles are growing back toward the room they have. */
  get settled() {
    return this.size === this._goal;
  }

  /** Default views, the main view's own replaced by the front. */
  reset(mainView = 'front') {
    const main = viewName(mainView);
    TILE_VIEWS.forEach((name, i) => this._show(this.views[i], name === main ? 'front' : name));
  }

  /** The main view goes to `name`: the tile that showed it now shows `previous`. Returns that tile. */
  swapIn(name, previous) {
    const view = this.views.find((v) => v.name === name);
    if (view && previous && previous !== name) this._show(view, viewName(previous));
    return view ?? null;
  }

  /** The stage's CSS size changed: re-fit to it and to the hand at once. */
  layout(width, height) {
    this._stage = { width, height };
    this._goal = this._fit();
    this._eased = this._goal;
    this._apply(this._goal);
  }

  /**
   * Each frame, before drawing: re-measure the main hand if anything `moved` (the frame is dirty),
   * shrink at once if it needs room, and grow back into room it left once that room has stayed the
   * same for GROW_DELAY (after a transition, an emote or a drag, not during it), eased. True if the
   * rects changed.
   */
  update(dt, moved = true) {
    const goal = moved ? this._fit() : this._goal;
    if (goal !== this._goal) {
      this._goal = goal;
      this._still = 0;
    } else this._still += dt;
    let size = this.size;
    if (goal < size || this.settings.animate === false) size = this._eased = goal;
    else if (goal > size && this._still >= GROW_DELAY) {
      if (size === 0) size = goal; // back from hidden: no growing from nothing
      else {
        this._eased += (goal - this._eased) * (1 - Math.exp(-dt / GROW_EASE));
        size = Math.min(goal, Math.max(size + 1, Math.round(this._eased)));
      }
    }
    if (size === this.size) return false;
    if (size === goal) this._eased = goal;
    this._apply(size);
    return true;
  }

  /** Draw every tile into its rect (after the main view: its shadow map is reused, not redrawn). */
  render() {
    if (!this.shown) return;
    const shadowMap = this.renderer.shadowMap;
    const autoUpdate = shadowMap.autoUpdate;
    shadowMap.autoUpdate = false;
    try {
      for (const view of this.views) view.outline.render();
    } finally {
      shadowMap.autoUpdate = autoUpdate;
    }
  }

  /** After a WebGL context restore: each tile's outline targets anew (see ToonOutlineRenderer). */
  restoreContext() {
    for (const view of this.views) view.outline.restoreContext();
  }

  dispose() {
    for (const view of this.views) view.outline.dispose();
  }

  _show(view, name) {
    view.name = name;
    this._aim(view);
  }

  /**
   * The largest tile size (outer CSS px) for which all four fit the stage's height and keep clear of
   * the main hand; 0 if not even TILE_FLOOR does.
   */
  _fit() {
    const { width, height } = this._stage;
    const hand = this._handRect();
    const n = this.views.length;
    const largest = Math.round(Math.min(TILE_MAX, Math.max(TILE_MIN, Math.min(width, height) * TILE_SHARE)));
    for (let size = largest; size >= TILE_FLOOR; size--) {
      const { inset, gap } = spacing(size);
      if (2 * inset + n * size + (n - 1) * gap > height || inset + size > width) continue;
      if (!hand || inset + size <= hand.left || inset >= hand.right) return size;
      let clear = true;
      for (let i = 0; i < n && clear; i++) {
        const top = inset + i * (size + gap);
        clear = top + size <= hand.top || top >= hand.bottom;
      }
      if (clear) return size;
    }
    return 0;
  }

  /**
   * The main view's hand, CSS px from the canvas's top-left: its surface projected through the main
   * camera, grown by half the stroke and HAND_GAP. Null without a rig or camera, or nothing drawn.
   */
  _handRect() {
    const { rig, mainCamera: camera } = this;
    if (!rig || !camera) return null;
    rig.object.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const mesh of rig.meshes) {
      if (!mesh.visible) continue;
      const e = _m.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld).elements;
      const p = mesh.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const x = e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2] + e[12];
        const y = e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    if (minX > maxX) return null;
    const perU = this._stage.width / ((camera.right - camera.left) / camera.zoom); // CSS px per u
    const pad = (Math.max(0, Number(this.settings.strokeWidth) || 0) / 2) * perU + HAND_GAP;
    const left = camera.left / camera.zoom;
    const top = camera.top / camera.zoom;
    return {
      left: (minX - left) * perU - pad,
      right: (maxX - left) * perU + pad,
      top: (top - maxY) * perU - pad,
      bottom: (top - minY) * perU + pad,
    };
  }

  /** Stack the tiles of `size` down from the stage's top-left and frame each camera in its rect. */
  _apply(size) {
    this.size = size;
    if (!size) return;
    const { inset, gap } = spacing(size);
    const inner = size - 2 * TILE_BORDER;
    // Square frustum, `half` u each way from the hand's centre: the grid at TILE_FILL. The hand
    // (within TILE_REACH of the centre) stays below the label chip: lowered, and smaller only if the
    // tile cannot hold both.
    const band = tileLabel(size)?.height ?? 0;
    let half = GRID_HEIGHT / TILE_FILL / 2;
    if (TILE_REACH * inner > (inner - band) * half) half = (TILE_REACH * inner) / (inner - band);
    const top = Math.max(half, TILE_REACH + (band * 2 * half) / inner);
    this.views.forEach((view, i) => {
      view.rect = { x: inset + TILE_BORDER, y: inset + i * (size + gap) + TILE_BORDER, width: inner, height: inner };
      Object.assign(view.camera, { left: -half, right: half, top, bottom: top - 2 * half });
      view.camera.updateProjectionMatrix();
      view.outline.setViewport(view.rect);
    });
  }

  /** Point the tile's camera at the hand (centred on the origin) from its preset. */
  _aim(view) {
    const preset = VIEWS[view.name] ?? VIEWS.front;
    const az = preset.azimuth * D2R;
    const el = preset.elevation * D2R;
    const { camera } = view;
    camera.position.set(
      CAMERA_DISTANCE * Math.cos(el) * Math.sin(az),
      CAMERA_DISTANCE * Math.sin(el),
      CAMERA_DISTANCE * Math.cos(el) * Math.cos(az),
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
  }
}
