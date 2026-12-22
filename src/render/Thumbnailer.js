import * as THREE from 'three';
import { DEFAULT_SETTINGS, INK_LAYER, OUTLINE_LAYER } from '../config.js';
import { HandRig } from '../rig/HandRig.js';
import { PoseController } from '../anim/PoseController.js';
import { MotionLayers } from '../anim/MotionLayers.js';
import { getPose } from '../poses/index.js';
import { createHandMaterial } from './materials.js';
import { KEY_DIRECTION } from './lighting.js';
import { ToonOutlineRenderer } from './ToonOutlineRenderer.js';
import { THUMB_SPEC, emoteThumbTime } from './thumbSpec.js';

const CAMERA_DISTANCE = 1000;
/** The hand is drawn on a canvas this many thumbnails wide, then the thumbnail is cut around its ink. */
const ROOM = 2;
/** Alpha (0–255) above which a pixel counts as drawn when finding the ink's box. */
const DRAWN = 3;

/**
 * Renders pose and emote thumbnails (`npm run thumbs`, in a browser page): the rig from the front on
 * a transparent background, the stage's white glove and ink outline, every thumbnail at the same
 * scale and stroke (THUMB_SPEC), each centred on its own ink. Emotes are the clip seeked to its
 * thumbnail moment over THUMB_SPEC.emoteBase, ink overlays included.
 *
 * Its own renderer, scene, rig, PoseController and MotionLayers: nothing is shared with a running app.
 *
 *   const thumbs = new Thumbnailer();
 *   const { dataURL, box, clipped } = thumbs.pose(pose);
 *   thumbs.emote(emoteDef);
 *   thumbs.dispose();
 */
export class Thumbnailer {
  /**
   * @param spec        THUMB_SPEC by default (size px, frame u, stroke u, emoteBase pose id)
   * @param supersample render this many times larger, then scale down (smoother thin lines)
   */
  constructor({ spec = THUMB_SPEC, supersample = 2 } = {}) {
    this.spec = spec;
    this.ss = supersample;
    this.settings = {
      ...DEFAULT_SETTINGS,
      strokeWidth: spec.stroke,
      outline: true,
      animate: true,
      ragdoll: false,
      castShadow: false,
      transition: 0,
    };

    const side = spec.size * ROOM * supersample;
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(side, side, false);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = false;

    this.scene = new THREE.Scene();
    // The stage's light set (its glove shading comes from KEY_DIRECTION in the material itself).
    const hemisphere = new THREE.HemisphereLight(0xffffff, 0xdde1ea, 2.2);
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.copy(KEY_DIRECTION).multiplyScalar(400);
    for (const light of [hemisphere, key]) {
      light.layers.enableAll();
      this.scene.add(light);
    }

    // Front view, ROOM thumbnails' worth of world units across.
    const half = (spec.frame * ROOM) / 2;
    this.camera = new THREE.OrthographicCamera(-half, half, half, -half, 1, CAMERA_DISTANCE * 4);
    this.camera.position.set(0, 0, CAMERA_DISTANCE);
    this.camera.lookAt(0, 0, 0);
    this.camera.layers.enable(OUTLINE_LAYER);
    this.camera.layers.enable(INK_LAYER);

    this.material = createHandMaterial(this.settings);
    this.rig = new HandRig({ material: this.material });
    this.scene.add(this.rig.object);
    this.poseController = new PoseController(this.rig, { settings: this.settings });
    this.motion = new MotionLayers(this.rig, this.poseController, { settings: this.settings, camera: this.camera, getPose });
    this.motion.emotes.timeScale = 0;

    this.outline = new ToonOutlineRenderer(this.renderer, this.scene, this.camera, this.settings, { occluders: false, deviceGBuffer: true });
    this.outline.setSize(side, side, 1);

    this._read = document.createElement('canvas');
    this._read.width = this._read.height = side;
    this._readContext = this._read.getContext('2d', { willReadFrequently: true });
  }

  /** Thumbnail of `pose` (a pose definition). */
  pose(pose) {
    this._base(pose);
    return this._capture();
  }

  /**
   * Thumbnail of `emote` (a clip definition) at `t` (default its thumbnail moment), played over
   * `base` (default THUMB_SPEC.emoteBase).
   */
  emote(emote, { t = emoteThumbTime(emote), base = getPose(this.spec.emoteBase) } = {}) {
    this._base(base);
    const emotes = this.motion.emotes;
    emotes.play(emote.id, { reduced: false, t });
    this.motion.update(0);
    try {
      return this._capture();
    } finally {
      emotes.clear();
      this.motion.update(0);
    }
  }

  dispose() {
    this.motion.dispose();
    this.outline.dispose();
    this.rig.dispose();
    this.material.dispose();
    this.renderer.dispose();
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  /** Show `pose` at once, with nothing drawn over it. */
  _base(pose) {
    this.motion.emotes.clear();
    this.poseController.setPose(pose, { animate: false });
    this.poseController.update(0);
    this.motion.update(0);
  }

  /**
   * Draw, find the ink's box, and cut a SIZE px square centred on it. Returns { dataURL, box
   * (the ink's width and height in thumbnail px), clipped (true if any ink falls outside) }.
   */
  _capture() {
    const { size } = this.spec;
    const ss = this.ss;
    this.outline.render();

    const side = this._read.width;
    const g = this._readContext;
    g.clearRect(0, 0, side, side);
    g.drawImage(this.renderer.domElement, 0, 0);
    const alpha = g.getImageData(0, 0, side, side).data;
    let x0 = side;
    let y0 = side;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        if (alpha[(y * side + x) * 4 + 3] <= DRAWN) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) throw new Error('Thumbnailer: nothing was drawn');

    // A square of the thumbnail's size (× supersample) centred on the ink, on whole output pixels.
    const crop = size * ss;
    const cx = Math.round(((x0 + x1 + 1) / 2 - crop / 2) / ss) * ss;
    const cy = Math.round(((y0 + y1 + 1) / 2 - crop / 2) / ss) * ss;
    const clipped = x0 < cx || y0 < cy || x1 >= cx + crop || y1 >= cy + crop || x0 === 0 || y0 === 0 || x1 === side - 1 || y1 === side - 1;

    const out = document.createElement('canvas');
    out.width = out.height = size;
    const o = out.getContext('2d');
    o.imageSmoothingEnabled = true;
    o.imageSmoothingQuality = 'high';
    o.drawImage(this.renderer.domElement, cx, cy, crop, crop, 0, 0, size, size);
    return { dataURL: out.toDataURL('image/png'), box: { width: (x1 - x0 + 1) / ss, height: (y1 - y0 + 1) / ss }, clipped };
  }
}
