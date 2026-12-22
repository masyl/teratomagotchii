import * as THREE from 'three';
import { OUTLINE_LAYER, PALETTE } from '../config.js';
import { srgb } from './lighting.js';
import {
  COMPOSITE_FRAG,
  COVERAGE_FRAG,
  FAR,
  FULLSCREEN_VERT,
  GBUFFER_FRAG,
  GBUFFER_VERT,
  JFA_FRAG,
  SEED_FRAG,
} from './outlineShaders.js';
import { inkless } from './gloveTexture.js';

/** Occlusion lines: depth off the local surface plane, in u (never below 2 G-buffer texels). */
const DEPTH_THRESHOLD = 1.2;
/** Two digits touching: any depth break above this (u) draws their shared line. */
const DIGIT_DEPTH_THRESHOLD = 0.3;
/** Normal break (degrees) that counts as a crease: digit/digit, palm/digit, within one part. */
const CREASE_DIGIT = 18;
const CREASE_PALM = 55;
const CREASE_SAME = 72;
/** Closing radius, as a fraction of the stroke width: white slivers under twice this fill in. */
const CLOSE_RADIUS = 0.12;
/** A muppet glove (inkless) this much nearer (u) than an edge hides that edge's ink. */
const MUPPET_DEPTH = 1;
/** Stroke half-width (G-buffer texels) from which the flood runs on the 2×2-coarser grid. */
const FLOOD_COARSE_MIN = 5;

/**
 * Opaque stage objects that can hide outlined ones (the floor and backdrop) are enabled on this
 * layer too: the outline passes draw them depth-only first, so ink follows only what is visible.
 */
export const OCCLUDER_LAYER = 2;

const D2R = Math.PI / 180;
const _size = new THREE.Vector2();
const _css = new THREE.Vector2();
const _rect = new THREE.Vector4();
const _v = new THREE.Vector3();
/** G-buffer clear (normal 0, far depth, background id) as float bits, for the integer targets. */
const GBUFFER_CLEAR_BITS = new Int32Array(new Float32Array([0, 0, FAR, 0]).buffer);
/** Renderers already warned about integer targets (several outline renderers can share one). */
const warned = new WeakSet();

function fullscreenMaterial(fragmentShader, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...extra,
  });
}

function target(type, format, depthBuffer = false, samples = 0) {
  return new THREE.WebGLRenderTarget(1, 1, {
    type,
    format,
    depthBuffer,
    samples,
    stencilBuffer: false,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    generateMipmaps: false,
  });
}

/**
 * Draws the scene with one SVG-like ink stroke around the outlined objects (layer OUTLINE_LAYER):
 *
 *   1. G-buffer (outlined objects, behind the stage's occluders): view normal, linear depth, part id,
 *      contour distance.
 *   2. Edges → seeds: silhouettes, occlusion contours, part-id lines and sharp creases, each seed at
 *      the sub-texel point of its edge.
 *   3. Jump flood the seeds into a nearest-seed field.
 *   4. Colour pass straight to the canvas (stage + glove, with shadows), then ink blended on top with
 *      antialiased coverage from the exact distance to the nearest seed.
 *
 * The G-buffer and flood run at about one texel per CSS pixel (seeds keep exact device-pixel
 * positions), the composite at full device resolution. Stroke width is in world units, so it scales
 * with zoom like an SVG stroke.
 *
 * The G-buffer and flood targets are half float. Where float colour buffers cannot be rendered to
 * (neither EXT_color_buffer_float nor EXT_color_buffer_half_float), they are 32-bit integer targets
 * holding the same values as float bits (`packed`), and the drop shadow falls back from VSM (which
 * needs a half-float map) to PCF. If even those targets are not renderable, the frame is drawn
 * without ink and a warning is logged.
 *
 * It draws the whole canvas, or with setViewport() one rectangle of it (a small view): the targets
 * are sized to the rectangle, and the colour and composite passes are scissored to it.
 *
 * Options: `occluders` (default true) draws OCCLUDER_LAYER depth-only before the outlined objects;
 * off for a view without the stage (the hand cursor). `deviceGBuffer` runs the G-buffer at full
 * device resolution instead of about one texel per CSS pixel (small views, where it costs little).
 */
export class ToonOutlineRenderer {
  constructor(renderer, scene, camera, settings, { occluders = true, deviceGBuffer = false } = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.settings = settings;
    this.occluders = occluders;
    this.deviceGBuffer = deviceGBuffer;
    /** Sub-rectangle drawn into, CSS px from the canvas's top-left; null: the whole canvas. */
    this.viewport = null;

    const ext = renderer.extensions;
    const floatTargets = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float');
    /** True when the G-buffer and flood targets are integer textures (no float colour buffers). */
    this.packed = !floatTargets;
    /** False once the outline targets turned out not to be renderable here (no ink is drawn). */
    this.supported = true;
    this._checked = false;

    // Soft, noise-free shadows for the stage's drop shadow (PCFSoftShadowMap is gone in r180+). VSM
    // renders into a half-float map, so without float colour buffers it falls back to PCF.
    renderer.shadowMap.type = floatTargets ? THREE.VSMShadowMap : THREE.PCFShadowMap;
    if (this.packed && !warned.has(renderer)) {
      warned.add(renderer);
      console.warn(
        'ToonOutlineRenderer: no float colour buffers (EXT_color_buffer_float / EXT_color_buffer_half_float); ' +
          'using integer outline targets and PCF shadows.',
      );
    }

    const [type, rgba, rg] = this.packed
      ? [THREE.IntType, THREE.RGBAIntegerFormat, THREE.RGIntegerFormat]
      : [THREE.HalfFloatType, THREE.RGBAFormat, THREE.RGFormat];
    const defines = this.packed ? { PACKED: '' } : {};

    this.gbuffer = target(type, rgba, true);
    this.coverage = target(THREE.UnsignedByteType, THREE.RGBAFormat, true, 4);
    this.seeds = [target(type, rg), target(type, rg)];

    this.gbufferMaterial = new THREE.ShaderMaterial({
      name: 'OutlineGBuffer',
      glslVersion: THREE.GLSL3,
      vertexShader: GBUFFER_VERT,
      fragmentShader: GBUFFER_FRAG,
      uniforms: { uDepthBias: { value: 0 }, uMuppet: { value: 0 }, uLift: { value: 0 } },
      defines,
    });

    // Stage occluders, depth only: hand fragments behind them fail the depth test in both G-buffer
    // passes, so the stroke follows the visible hand and the occluder's edge reads as a silhouette.
    this.occluderMaterial = new THREE.MeshBasicMaterial({ name: 'OutlineOccluder', colorWrite: false });

    this.coverageMaterial = new THREE.ShaderMaterial({
      name: 'OutlineCoverage',
      glslVersion: THREE.GLSL3,
      vertexShader: GBUFFER_VERT,
      fragmentShader: COVERAGE_FRAG,
      uniforms: { uMuppet: { value: 0 }, uLift: { value: 0 } },
    });

    this.seedMaterial = fullscreenMaterial(
      SEED_FRAG,
      {
        tGBuffer: { value: this.gbuffer.texture },
        tCoverage: { value: this.coverage.texture },
        uSize: { value: new THREE.Vector2() },
        uScale: { value: 2 },
        uPerTexel: { value: 1 },
        uDevicePerTexel: { value: new THREE.Vector2(1, 1) },
        uTau: { value: DEPTH_THRESHOLD },
        uTauDigit: { value: DIGIT_DEPTH_THRESHOLD },
        uCosDigit: { value: Math.cos(CREASE_DIGIT * D2R) },
        uCosPalm: { value: Math.cos(CREASE_PALM * D2R) },
        uCosSame: { value: Math.cos(CREASE_SAME * D2R) },
      },
      { defines },
    );

    this.jfaMaterial = fullscreenMaterial(
      JFA_FRAG,
      {
        tSeeds: { value: null },
        uSize: { value: new THREE.Vector2() },
        uStep: { value: 1 },
        uDevicePerTexel: { value: new THREE.Vector2(1, 1) },
      },
      { defines },
    );

    this.compositeMaterial = fullscreenMaterial(
      COMPOSITE_FRAG,
      {
        tSeeds: { value: null },
        tGBuffer: { value: this.gbuffer.texture },
        tCoverage: { value: this.coverage.texture },
        uMuppetTau: { value: MUPPET_DEPTH },
        uCoveragePerDevice: { value: new THREE.Vector2(1, 1) },
        uOrigin: { value: new THREE.Vector2() },
        uSize: { value: new THREE.Vector2() },
        uTexelPerDevice: { value: new THREE.Vector2(1, 1) },
        uDevicePerTexel: { value: new THREE.Vector2(1, 1) },
        uHalfWidth: { value: 1 },
        uClose: { value: 0 },
        uInk: { value: srgb(PALETTE.ink) },
      },
      { transparent: true, blending: THREE.NormalBlending, defines },
    );

    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(tri, this.seedMaterial);
    this.quad.frustumCulled = false;
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._devicePerFlood = new THREE.Vector2(2, 2);

    this.deviceSize = new THREE.Vector2(1, 1);
    this.gbufferSize = new THREE.Vector2(1, 1);
    this.floodSize = new THREE.Vector2(1, 1);
    /** Closing radius as a fraction of the stroke width (0 turns it off). */
    this.closeRadius = CLOSE_RADIUS;
    /** Jump-flood passes used by the last frame (for profiling). */
    this.floodPasses = 0;
  }

  /**
   * CSS size and pixel ratio of the canvas (main.js has already resized the renderer). The targets
   * fit the area drawn into: the canvas, or the viewport rectangle.
   */
  setSize(width, height, pixelRatio = this.renderer.getPixelRatio()) {
    const area = this._deviceRect(_rect);
    const w = Math.max(1, area.z);
    const h = Math.max(1, area.w);
    this.deviceSize.set(w, h);
    // About one G-buffer texel per CSS pixel: edges keep sub-texel positions, so a finer buffer
    // only costs time. Never coarser than the CSS grid.
    const scale = this.deviceGBuffer ? 1 : 1 / Math.max(1, Math.min(2, pixelRatio));
    const gw = Math.max(1, Math.round(w * scale));
    const gh = Math.max(1, Math.round(h * scale));
    this.gbufferSize.set(gw, gh);
    this.gbuffer.setSize(gw, gh);
    this.coverage.setSize(gw, gh);
    // Flood targets fit the finest flood grid; each frame draws into the part it needs.
    for (const t of this.seeds) t.setSize(gw, gh);
  }

  /**
   * Draw into `rect` = { x, y, width, height } (CSS px from the canvas's top-left) instead of the
   * whole canvas; null goes back to the whole canvas. The camera's frustum should match its aspect.
   */
  setViewport(rect) {
    this.viewport = rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null;
    this.setSize();
  }

  /** Device pixels per world unit at the current zoom (orthographic camera). */
  pixelsPerUnit() {
    const cam = this.camera;
    return (this.deviceSize.y * cam.zoom) / (cam.top - cam.bottom);
  }

  /**
   * After the WebGL context was lost and restored: new outline targets, the same size. The old ones
   * still hold GL objects of the lost context (three would warn deleting them on the next resize or
   * dispose), so they are dropped, not disposed.
   */
  restoreContext() {
    this.gbuffer = this.gbuffer.clone();
    this.coverage = this.coverage.clone();
    this.seeds = this.seeds.map((t) => t.clone());
    this.seedMaterial.uniforms.tGBuffer.value = this.gbuffer.texture;
    this.seedMaterial.uniforms.tCoverage.value = this.coverage.texture;
    this.compositeMaterial.uniforms.tCoverage.value = this.coverage.texture;
    this.compositeMaterial.uniforms.tGBuffer.value = this.gbuffer.texture;
    this._checked = false;
  }

  render() {
    const { renderer, scene, camera, settings } = this;
    const area = this._deviceRect(_rect);
    if (area.z !== this.deviceSize.x || area.w !== this.deviceSize.y) this.setSize();
    const clipped = this.viewport !== null;
    // Device px per u for whatever draws through this camera now (a furry glove sizes its fur by it).
    camera.userData.pixelsPerUnit = this.pixelsPerUnit();

    // Nothing to ink (only muppet gloves, which have none): no outline passes at all.
    const outline = settings.outline !== false && settings.strokeWidth > 0 && this._inks() && this._targetsRenderable();
    if (outline) this._renderOutlineField();

    renderer.setRenderTarget(null);
    if (clipped) this._clip(area);
    renderer.render(scene, camera);

    if (outline) {
      const u = this.compositeMaterial.uniforms;
      u.tSeeds.value = this._field.texture;
      u.uSize.value.copy(this.floodSize);
      u.uDevicePerTexel.value.copy(this._devicePerFlood);
      u.uTexelPerDevice.value.set(1 / this._devicePerFlood.x, 1 / this._devicePerFlood.y);
      u.uCoveragePerDevice.value.set(this.gbufferSize.x, this.gbufferSize.y).divide(this.deviceSize);
      u.uOrigin.value.set(area.x, area.y);
      u.uHalfWidth.value = (settings.strokeWidth / 2) * this.pixelsPerUnit();
      u.uClose.value = this.closeRadius * settings.strokeWidth * this.pixelsPerUnit();
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      this._pass(this.compositeMaterial, null);
      renderer.autoClear = autoClear;
    }
    if (clipped) this._unclip();
  }

  /** The area drawn into, in device px from the canvas's bottom-left (GL): Vector4 x, y, z = w, w = h. */
  _deviceRect(target) {
    this.renderer.getDrawingBufferSize(_size);
    const r = this.viewport;
    if (!r) return target.set(0, 0, _size.x, _size.y);
    const ratio = this.renderer.getPixelRatio();
    const x0 = Math.round(r.x * ratio);
    const x1 = Math.round((r.x + r.width) * ratio);
    const y0 = Math.round(r.y * ratio);
    const y1 = Math.round((r.y + r.height) * ratio);
    return target.set(x0, _size.y - y1, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
  }

  /**
   * Canvas viewport and scissor to `area` (device px). three takes CSS px and multiplies them by the
   * ratio, rounding in setViewport but flooring when a pass rebinds the canvas (setRenderTarget(null)):
   * a quarter pixel of slack lands both on the same whole device pixel at any ratio (1.5, 1.75…).
   */
  _clip(area) {
    const { renderer } = this;
    const k = 1 / renderer.getPixelRatio();
    const x = (area.x + 0.25) * k;
    const y = (area.y + 0.25) * k;
    const w = (area.z + 0.25) * k;
    const h = (area.w + 0.25) * k;
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.setScissorTest(true);
  }

  _unclip() {
    const { renderer } = this;
    renderer.getSize(_css);
    renderer.setViewport(0, 0, _css.x, _css.y);
    renderer.setScissor(0, 0, _css.x, _css.y);
    renderer.setScissorTest(false);
  }

  _pass(material, renderTarget) {
    this.quad.material = material;
    this.renderer.setRenderTarget(renderTarget);
    this.renderer.render(this.quad, this.quadCamera);
  }

  /** Checked once: can this device render into the G-buffer and flood targets? */
  _targetsRenderable() {
    if (this._checked) return this.supported;
    this._checked = true;
    const { renderer } = this;
    const gl = renderer.getContext();
    const current = renderer.getRenderTarget();
    for (const t of [this.gbuffer, this.coverage, this.seeds[0]]) {
      renderer.setRenderTarget(t);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.supported = false;
    }
    renderer.setRenderTarget(current);
    if (!this.supported) {
      console.warn('ToonOutlineRenderer: the outline targets are not renderable here; drawing without ink.');
    }
    return this.supported;
  }

  /** Clear a G-buffer-format target to background (float or integer bits) and its depth. */
  _clearGBuffer(gl) {
    if (this.packed) gl.clearBufferiv(gl.COLOR, 0, GBUFFER_CLEAR_BITS);
    else gl.clearBufferfv(gl.COLOR, 0, [0, 0, FAR, 0]);
    this.renderer.clear(false, true, false);
  }

  /** Depth of the stage occluders, then the outlined objects with `material`, into the bound target. */
  _renderOutlined(material) {
    const { renderer, scene, camera } = this;
    if (this.occluders) {
      scene.overrideMaterial = this.occluderMaterial;
      camera.layers.set(OCCLUDER_LAYER);
      renderer.render(scene, camera);
    }
    scene.overrideMaterial = material;
    camera.layers.set(OUTLINE_LAYER);
    renderer.render(scene, camera);
  }

  /** True if any visible outlined object draws ink (muppet gloves do not: src/render/gloveTexture.js). */
  _inks() {
    const camera = this.camera;
    let found = false;
    this.scene.traverseVisible((o) => {
      if (!found && o.isMesh && o.layers.isEnabled(OUTLINE_LAYER) && o.layers.test(camera.layers) && !inkless(o)) found = true;
    });
    return found;
  }

  /** Average world position of the outlined meshes' origins (keeps G-buffer depth small). */
  _depthBias() {
    const cam = this.camera;
    cam.updateMatrixWorld();
    let n = 0;
    let sum = 0;
    this.scene.traverseVisible((o) => {
      if (!o.isMesh || !o.layers.isEnabled(OUTLINE_LAYER)) return;
      _v.setFromMatrixPosition(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
      sum += -_v.z;
      n++;
    });
    return n ? sum / n : -_v.set(0, 0, 0).applyMatrix4(cam.matrixWorldInverse).z;
  }

  _renderOutlineField() {
    const { renderer, scene, camera } = this;
    const gl = renderer.getContext();
    const state = {
      autoClear: renderer.autoClear,
      shadows: renderer.shadowMap.autoUpdate,
      background: scene.background,
      override: scene.overrideMaterial,
      layers: camera.layers.mask,
    };

    // 1. G-buffer. The occluders write depth only, so where they hide the hand the G-buffer keeps
    // background (id −1): that part gets no ink and the occluder's edge becomes a silhouette. The
    // stage's lights reach these passes too (same light set as the colour pass, no program
    // re-checks), but the shadow map is left to the colour pass.
    this.gbufferMaterial.uniforms.uDepthBias.value = this._depthBias();
    renderer.autoClear = false;
    renderer.shadowMap.autoUpdate = false;
    scene.background = null;
    renderer.setRenderTarget(this.gbuffer);
    renderer.state.buffers.color.setMask(true);
    this._clearGBuffer(gl);
    this._renderOutlined(this.gbufferMaterial);

    // 1b. Coverage of the same objects, multisampled.
    renderer.setRenderTarget(this.coverage);
    renderer.state.buffers.color.setMask(true);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    renderer.clear(false, true, false);
    this._renderOutlined(this.coverageMaterial);
    camera.layers.mask = state.layers;
    scene.overrideMaterial = state.override;
    scene.background = state.background;
    renderer.shadowMap.autoUpdate = state.shadows;

    // 2. Seeds, straight onto the flood grid.
    const gw = this.gbufferSize.x;
    const gh = this.gbufferSize.y;
    const perTexel = (camera.top - camera.bottom) / camera.zoom / gh;
    const su = this.seedMaterial.uniforms;
    su.uSize.value.set(gw, gh);
    su.uPerTexel.value = perTexel;
    su.uDevicePerTexel.value.set(this.deviceSize.x / gw, this.deviceSize.y / gh);
    su.uTau.value = Math.max(DEPTH_THRESHOLD, 2 * perTexel);
    // The flood runs on a 2×2-coarser grid unless the stroke is thin: seeds keep exact positions, so
    // only their spacing (2 texels along a line) changes, invisible once the stroke is a few texels.
    const halfWidth = (this.settings.strokeWidth / 2) * this.pixelsPerUnit();
    const scale = halfWidth >= FLOOD_COARSE_MIN * su.uDevicePerTexel.value.y ? 2 : 1;
    su.uScale.value = scale;
    this._devicePerFlood.copy(su.uDevicePerTexel.value).multiplyScalar(scale);
    this.floodSize.set(Math.ceil(gw / scale), Math.ceil(gh / scale));
    for (const t of this.seeds) t.viewport.set(0, 0, this.floodSize.x, this.floodSize.y);
    this._pass(this.seedMaterial, this.seeds[0]);

    // 3. Jump flood, from the first power of two ≥ the reach of the ink (stroke radius plus the
    // closing, in flood texels) down to 1, plus one more step of 1.
    const inkReach = this.settings.strokeWidth * (0.5 + 2 * this.closeRadius) * this.pixelsPerUnit();
    const reach = inkReach / this._devicePerFlood.y + 2;
    const steps = [];
    for (let s = 2 ** Math.ceil(Math.log2(Math.max(1, reach))); s >= 1; s /= 2) steps.push(s);
    steps.push(1);
    const ju = this.jfaMaterial.uniforms;
    ju.uSize.value.copy(this.floodSize);
    ju.uDevicePerTexel.value.copy(this._devicePerFlood);
    let src = 0;
    for (const step of steps) {
      ju.tSeeds.value = this.seeds[src].texture;
      ju.uStep.value = step;
      this._pass(this.jfaMaterial, this.seeds[1 - src]);
      src = 1 - src;
    }
    this.floodPasses = steps.length;
    this._field = this.seeds[src];

    renderer.autoClear = state.autoClear;
  }

  dispose() {
    this.gbuffer.dispose();
    this.coverage.dispose();
    this.coverageMaterial.dispose();
    for (const t of this.seeds) t.dispose();
    this.gbufferMaterial.dispose();
    this.occluderMaterial.dispose();
    this.seedMaterial.dispose();
    this.jfaMaterial.dispose();
    this.compositeMaterial.dispose();
    this.quad.geometry.dispose();
  }
}
