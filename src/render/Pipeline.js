import * as THREE from 'three';
import { clamp } from '../util/math.js';
import { assembleComposite, COMPOSITE_VERTEX } from './compositeShader.js';
import { HANDS_LAYER, WORLD_LAYER } from './layers.js';

const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace };

/** The world at sceneRes, the hands at handRes, one composite to the canvas (ARCHITECTURE §5). */
export class Pipeline {
  constructor({ canvas, world, camera, settings, events, time }) {
    Object.assign(this, { canvas, world, camera, settings, events, time });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false });
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.pixel = this._validPixel({ hand: settings.get('pixelHand'), sceneFactor: settings.get('pixelScene') });
    this.sizes = { css: [1, 1], hand: [1, 1], scene: [1, 1] };

    this.sceneTarget = new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.UnsignedByteType, depthTexture: new THREE.DepthTexture(1, 1) });
    this.handsTarget = new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.HalfFloatType });

    this._uniforms = {
      tScene: { value: this.sceneTarget.texture },
      tSceneDepth: { value: this.sceneTarget.depthTexture },
      tHands: { value: this.handsTarget.texture },
      uHandRes: { value: new THREE.Vector2() },
      uSceneRes: { value: new THREE.Vector2() },
      uSceneFactor: { value: 1 },
      uNear: { value: 1 },
      uFar: { value: 1 },
      uTime: { value: 0 },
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

  _validPixel({ hand, sceneFactor }) {
    return { hand: clamp(Math.round(hand) || 1, 1, 8), sceneFactor: clamp(Math.round(sceneFactor) || 1, 1, 6) };
  }

  /** Either number may be left out. Persists and emits 'pixel'. */
  setPixelScale(change) {
    const next = this._validPixel({ ...this.pixel, ...change });
    if (change.hand !== undefined) this.settings.set('pixelHand', next.hand);
    if (change.sceneFactor !== undefined) this.settings.set('pixelScene', next.sceneFactor);
    this.pixel = next;
    this.resize();
    this.events.emit('pixel', { ...next });
  }

  /** Fit the targets to the window. */
  resize() {
    const css = [Math.max(1, this.canvas.clientWidth), Math.max(1, this.canvas.clientHeight)];
    const hand = css.map((v) => Math.max(1, Math.floor(v / this.pixel.hand)));
    const scene = hand.map((v) => Math.ceil(v / this.pixel.sceneFactor));
    this.sizes = { css, hand, scene };
    this.renderer.setSize(hand[0], hand[1], false);
    this.handsTarget.setSize(hand[0], hand[1]);
    this.sceneTarget.setSize(scene[0], scene[1]);
    this._uniforms.uHandRes.value.set(...hand);
    this._uniforms.uSceneRes.value.set(...scene);
    this._uniforms.uSceneFactor.value = this.pixel.sceneFactor;
    this.camera.aspect = css[0] / css[1];
    this.camera.updateProjectionMatrix();
  }

  /** Cover the picture with `color` (display sRGB hex) by `amount` 0..1. */
  setFade(amount, color = '#000000') {
    this._uniforms.uFade.value = clamp(amount);
    this._uniforms.uFadeColor.value.set(color).convertLinearToSRGB(); // the composite works on display colour
  }

  render() {
    const { renderer, world, camera } = this;
    const { hand, scene } = this.sizes;
    const layers = camera.layers.mask;
    const background = world.background;

    // The scene target can stick out past the hands target (sceneRes is rounded up): widen the view
    // by the same amount, so a scene texel is always exactly sceneFactor hand pixels, from the bottom left.
    const w = scene[0] * this.pixel.sceneFactor;
    const h = scene[1] * this.pixel.sceneFactor;
    camera.setViewOffset(hand[0], hand[1], 0, hand[1] - h, w, h);
    camera.layers.set(WORLD_LAYER);
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(this.sceneTarget);
    renderer.render(world, camera);

    camera.clearViewOffset();
    camera.layers.set(HANDS_LAYER);
    world.background = null; // it would be drawn over the zeros that mean "no hand"
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.handsTarget);
    renderer.render(world, camera);

    world.background = background;
    camera.layers.mask = layers;
    this._uniforms.uNear.value = camera.near;
    this._uniforms.uFar.value = camera.far;
    this._uniforms.uTime.value = this.time.now;
    renderer.setRenderTarget(null);
    renderer.render(this._screen, this._screenCamera);
  }
}
