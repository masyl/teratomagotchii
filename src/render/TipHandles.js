import * as THREE from 'three';
import { PALETTE } from '../config.js';
import { DIGITS } from '../rig/spec.js';
import { SyncedGroup } from './BoneDisplay.js';

/**
 * Handle sizes in CSS px (any zoom): the fill's radius, the ink ring, a glove-white halo that keeps
 * the ring clear of the hand's own ink. Hot (hovered, focused) and active (dragged) ones grow.
 */
const SIZES = {
  idle: { fill: 4.5, ink: 2, halo: 1.5 },
  hot: { fill: 6, ink: 2, halo: 1.5 },
  active: { fill: 6.5, ink: 2.25, halo: 1.5 },
};
const FILLS = { idle: PALETTE.glove, hot: PALETTE.polish, active: PALETTE.polish };
/** A handle is under the pointer within this many CSS px of its centre. */
const PICK_PX = 13;

/** A camera-facing disc of `radius` world units at the object's origin: fill, ink ring, halo. */
const VERTEX = /* glsl */ `
uniform float radius;
varying vec2 vUv;
void main() {
  vUv = position.xy;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * radius;
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 fill;
uniform vec3 ink;
uniform vec3 halo;
uniform float inkFrom;
uniform float haloFrom;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  float aa = max(fwidth(r), 1e-4);
  vec3 color = mix(fill, ink, smoothstep(inkFrom - aa, inkFrom, r));
  color = mix(color, halo, smoothstep(haloFrom - aa, haloFrom, r));
  float alpha = 1.0 - smoothstep(1.0 - aa, 1.0, r);
  if (alpha <= 0.0) discard;
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}`;

const _world = new THREE.Vector3();
const _ndc = new THREE.Vector3();

/**
 * Draggable fingertip handles over the main view (the Tips control method): a white disc with an
 * ink ring on each of the five `<digit>_tip` markers (skinned: on the glove's tip), polish when
 * hot or dragged, a constant size on screen, drawn over everything in app.overlayScene (the
 * hovered or dragged one last). They follow the rig wherever it is each time the overlay is drawn.
 *
 *   const handles = new TipHandles(app);  app.overlayScene.add(handles.object);
 *   handles.setState({ hot: 'index', active: null });
 *   handles.pick(x, y)    // digit under the canvas point (CSS px), or null
 *   handles.screen('index', target)   // its canvas point { x, y } (CSS px)
 */
export class TipHandles {
  constructor(app) {
    this.app = app;
    this.object = new SyncedGroup(() => this.sync());
    this.object.name = 'tipHandles';
    this.state = { hot: null, active: null };
    const geometry = new THREE.PlaneGeometry(2, 2);
    this._geometry = geometry;
    /** One per digit: { digit, mesh, uniforms }. */
    this.items = DIGITS.map((digit) => {
      const uniforms = {
        radius: { value: 1 },
        fill: { value: new THREE.Color(PALETTE.glove) },
        ink: { value: new THREE.Color(PALETTE.ink) },
        halo: { value: new THREE.Color(PALETTE.glove) },
        inkFrom: { value: 0.5 },
        haloFrom: { value: 0.8 },
      };
      const material = new THREE.ShaderMaterial({
        name: 'tipHandle',
        uniforms,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `tipHandle:${digit}`;
      mesh.frustumCulled = false;
      mesh.userData.digit = digit;
      this.object.add(mesh);
      return { digit, mesh, uniforms };
    });
    this._paint();
  }

  /** Which handle is hot (hovered or focused) and which is dragged (null: none). */
  setState({ hot = this.state.hot, active = this.state.active } = {}) {
    if (hot === this.state.hot && active === this.state.active) return false;
    this.state = { hot, active };
    this._paint();
    this.app.requestRender();
    return true;
  }

  /** World units per CSS px of the main view right now. */
  get unitsPerPixel() {
    const camera = this.app.camera;
    const height = this.app.views[0].rect.height || 1;
    return (camera.top - camera.bottom) / (camera.zoom * height);
  }

  /** Place every handle on its tip and size it (run by the overlay draw). */
  sync() {
    const perPx = this.unitsPerPixel;
    for (const item of this.items) {
      this.app.rig.getMarkerWorld(`${item.digit}_tip`, item.mesh.position);
      const size = SIZES[this._kind(item.digit)];
      const outer = size.fill + size.ink + size.halo;
      item.uniforms.radius.value = outer * perPx;
      item.uniforms.inkFrom.value = size.fill / outer;
      item.uniforms.haloFrom.value = (size.fill + size.ink) / outer;
    }
  }

  /** Canvas point (CSS px, main view) of `digit`'s handle, into target { x, y, z (ndc depth) }. */
  screen(digit, target = {}) {
    this.app.rig.getMarkerWorld(`${digit}_tip`, _world);
    _ndc.copy(_world).project(this.app.camera);
    const { width, height } = this.app.views[0].rect;
    target.x = ((_ndc.x + 1) / 2) * width;
    target.y = ((1 - _ndc.y) / 2) * height;
    target.z = _ndc.z;
    return target;
  }

  /** The digit whose handle is under canvas point (x, y) (CSS px), the nearest one; or null. */
  pick(x, y) {
    let best = null;
    let bestD = PICK_PX;
    let bestZ = Infinity;
    const p = {};
    for (const { digit } of this.items) {
      this.screen(digit, p);
      const d = Math.hypot(p.x - x, p.y - y);
      // Near ties (a fist's tips seen from behind): the one nearer the camera.
      const tie = best && Math.abs(d - bestD) <= 0.5;
      if ((tie && p.z < bestZ) || (!tie && d < bestD)) {
        best = digit;
        bestD = d;
        bestZ = p.z;
      }
    }
    return best;
  }

  dispose() {
    this.object.removeFromParent();
    this._geometry.dispose();
    for (const item of this.items) item.mesh.material.dispose();
  }

  _kind(digit) {
    if (digit === this.state.active) return 'active';
    if (digit === this.state.hot) return 'hot';
    return 'idle';
  }

  _paint() {
    for (const item of this.items) {
      const kind = this._kind(item.digit);
      item.uniforms.fill.value.set(FILLS[kind]);
      // The hot and dragged handles draw last, over the others.
      item.mesh.renderOrder = kind === 'idle' ? 10 : kind === 'hot' ? 11 : 12;
    }
  }
}
