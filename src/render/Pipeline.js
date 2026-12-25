import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { clamp } from '../util/math.js';
import { assembleComposite, COMPOSITE_VERTEX } from './compositeShader.js';
import { displayColor } from '../palette.js';
import { CLOSEUP_LAYER, HANDS_LAYER, WORLD_LAYER } from './layers.js';
import { Marks } from './Marks.js';

/** The engine that draws: three.js, or PlayCanvas with `engine=pc` in the address (a trial, src/pc/pixel). Only the one asked for is loaded. */
const ENGINES = { pc: () => import('../pc/pixel/index.js'), both: () => import('../pc/pixel/both.js') };
const { createRenderer } = await (ENGINES[new URLSearchParams(globalThis.location?.search).get('engine')] ?? (() => import('./threeRenderer.js')))();

const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace };

/** The world and the hands on one pixel grid, one composite to the canvas (ARCHITECTURE §5). */
export class Pipeline {
  constructor({ canvas, world, camera, settings, events, time }) {
    Object.assign(this, { canvas, world, camera, settings, events, time });
    this.renderer = createRenderer({ canvas, antialias: false, alpha: false, depth: false });
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.steps = CONFIG.pixel.steps;
    const wanted = Number(settings.get('density'));
    this.pixel = this._pixelAt(Number.isInteger(wanted) && this.steps[wanted] ? wanted : CONFIG.pixel.step);
    this.sizes = { css: [1, 1], hand: [1, 1], scene: [1, 1] };

    this.sceneTarget = new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.UnsignedByteType, depthTexture: new THREE.DepthTexture(1, 1) });
    this.handsTarget = new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.HalfFloatType });
    this.marks = new Marks(nearest);
    /** The objects of the world that get the outline now: two at most, one per hand. */
    this.marked = [];
    /** While a close-up is open: { camera, dim }, the view of the room behind it and how much of its light is gone, 0..1 (ARCHITECTURE §10.2). */
    this.backdrop = null;
    /** What shows the room from another side, drawn before it: { draw(camera, options) } (ARCHITECTURE §10.4). */
    this.mirrors = [];
    this.backTarget = new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.UnsignedByteType, depthTexture: new THREE.DepthTexture(1, 1) });

    this._uniforms = {
      tScene: { value: this.sceneTarget.texture },
      tSceneDepth: { value: this.sceneTarget.depthTexture },
      tHands: { value: this.handsTarget.texture },
      tMarks: { value: this.marks.target.texture },
      uMarkColor: { value: displayColor(CONFIG.outline.color) },
      uMarkStrength: { value: 0 },
      uRes: { value: new THREE.Vector2() },
      uNear: { value: 1 },
      uFar: { value: 1 },
      uTime: { value: 0 },
      tBack: { value: null },
      tBackDepth: { value: null },
      uBack: { value: 0 },
      uBackDim: { value: 0 },
      uFadeColor: { value: new THREE.Color(0, 0, 0) },
      uFade: { value: 0 },
    };
    // One triangle that covers the screen.
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this._quad = new THREE.Mesh(geometry);
    this._quad.frustumCulled = false;
    this._screen = new THREE.Scene();
    this._screen.add(this._quad);
    this._screenCamera = new THREE.Camera();
    this.compile();
    this.resize();
  }

  /** (Re)build the composite from the look chunks { scene, hand, vision }. */
  compile(chunks) {
    const { fragmentShader, uniforms } = assembleComposite(chunks);
    this._quad.material?.dispose();
    this._quad.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: COMPOSITE_VERTEX,
      fragmentShader,
      uniforms: { ...this._uniforms, ...uniforms },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  }

  /** { step, size }: the index into `steps` and its CSS px per pixel. */
  _pixelAt(step) {
    return { step, size: this.steps[step] };
  }

  /** Go to a step of `steps` (an unknown one is ignored). Persists and emits 'pixel'. */
  setDensity(step) {
    if (!Number.isInteger(step) || !this.steps[step] || step === this.pixel.step) return;
    this.pixel = this._pixelAt(step);
    this.settings.set('density', this.pixel.step);
    this.resize();
    this.events.emit('pixel', { ...this.pixel });
  }

  cycleDensity() {
    this.setDensity((this.pixel.step + 1) % this.steps.length);
  }

  /** Fit the targets to the window. */
  resize() {
    const css = [Math.max(1, this.canvas.clientWidth), Math.max(1, this.canvas.clientHeight)];
    const res = css.map((v) => Math.max(1, Math.floor(v / this.pixel.size)));
    this.sizes = { css, hand: res, scene: [...res] };
    this.renderer.setSize(...res, false);
    this.handsTarget.setSize(...res);
    this.sceneTarget.setSize(...res);
    this.backTarget.setSize(...res);
    this.marks.target.setSize(...res);
    this._uniforms.uRes.value.set(...res);
    this.camera.aspect = css[0] / css[1];
    this.camera.updateProjectionMatrix();
  }

  /** Cover the picture with `color` (display sRGB hex) by `amount` 0..1. */
  setFade(amount, color = '#000000') {
    this._uniforms.uFade.value = clamp(amount);
    this._uniforms.uFadeColor.value.set(color).convertLinearToSRGB(); // the composite works on display colour
  }

  /** What is seen in the mirrors, by the eye that is on the room now. Both renderers call it first, while everything is still in the world. */
  _drawMirrors() {
    for (const mirror of this.mirrors) mirror.draw(this.backdrop?.camera ?? this.camera);
  }

  /** The room, or with a close-up open: the room behind it into its own target, then the close-up. Lights obey the layers too. */
  _drawWorld() {
    const { renderer, world, camera, backdrop } = this;
    renderer.setClearColor(0x000000, 1);
    this._uniforms.uBack.value = backdrop ? 1 : 0;
    // Bound only when it is drawn: a depth texture that is read before its target is set up in a new size keeps the old one.
    this._uniforms.tBack.value = backdrop ? this.backTarget.texture : null;
    this._uniforms.tBackDepth.value = backdrop ? this.backTarget.depthTexture : null;
    if (backdrop) {
      this._uniforms.uBackDim.value = backdrop.dim;
      backdrop.camera.layers.set(WORLD_LAYER);
      renderer.setRenderTarget(this.backTarget);
      renderer.render(world, backdrop.camera);
    }
    const { background } = world;
    if (backdrop) world.background = null;
    camera.layers.set(backdrop ? CLOSEUP_LAYER : WORLD_LAYER);
    renderer.setRenderTarget(this.sceneTarget);
    renderer.render(world, camera);
    world.background = background;
  }

  render() {
    const { renderer, world, camera } = this;
    const layers = camera.layers.mask;
    const background = world.background;

    this._drawMirrors();
    this._drawWorld();

    camera.layers.set(HANDS_LAYER);
    world.background = null; // it would be drawn over the zeros that mean "no hand"
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.handsTarget);
    renderer.render(world, camera);

    if (this.marked.length) this.marks.render(renderer, world, camera, this.marked);
    this._uniforms.uMarkStrength.value = this.marked.length ? CONFIG.outline.strength : 0;

    world.background = background;
    camera.layers.mask = layers;
    this._uniforms.uNear.value = camera.near;
    this._uniforms.uFar.value = camera.far;
    this._uniforms.uTime.value = this.time.now;
    renderer.setRenderTarget(null);
    renderer.render(this._screen, this._screenCamera);
  }
}
