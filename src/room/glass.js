import * as THREE from 'three';
import { assembleComposite, COMPOSITE_VERTEX, swap } from '../render/compositeShader.js';
import { HANDS_LAYER, WORLD_LAYER } from '../render/layers.js';
import { worldMaterial } from '../util/pixelTexture.js';

/**
 * A mirror (ARCHITECTURE §10.4). Before the world is drawn, what it shows is drawn as the eye sees it in the glass: the room, then
 * the hands in their own look, on the screen's own pixels, so that a pixel in the mirror is a pixel of the picture. The
 * glass then lies in the room like everything else and takes the look of the scene. It never shows Toma, nor anything with his shape: a bank of fog
 * from edge to edge lies over the height where his head would be.
 */

/** What the glass keeps of the light. */
const CLEAR = 0.93;
const FOG = '#c3ccd6';
/** How thick the bank is, 0..1; how far under Toma's eyes it is whole, and where it ends, cm at his distance. */
const BANK = { thick: 0.92, whole: 16, ends: 32 };
/** How far behind the glass it begins, and where it is whole, cm: Gotchii, the lid and the hands are before it. */
const BEHIND = [50, 74];
const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace };

/** The near plane of the picture lies in the glass, so the depths are not those of the pipeline (`uNear`, `uFar`). */
const DEPTH = /* glsl */ `uniform vec4 uMirrorPlane; // of the glass, in the view; positive on the side that is seen
uniform vec3 uMirrorRow; // half the width and the height that are seen at 1 cm; how the depth is scaled
float sceneDepthAt(vec2 px) {
  px = clamp(floor(px), vec2(0.0), uRes - 1.0);
  float d = texelFetch(tSceneDepth, ivec2(px), 0).r;
  vec2 at = ((px + 0.5) / uRes * 2.0 - 1.0) * uMirrorRow.xy;
  float t = uMirrorPlane.w / (2.0 * d / uMirrorRow.z - dot(uMirrorPlane.xyz, vec3(at, -1.0)));
  return t > 0.0 && t < uFar ? t : uFar;
}`;
/** Linear light, and in alpha how far away it is, cm. */
const MAIN = /* glsl */ `uniform float uMirrorHands;
uniform float uMirrorGain; // the look of the scene brightens the glass by this; the hands have it already
void main() {
  vec2 px = floor(gl_FragCoord.xy);
  float depth = sceneDepthAt(px);
  vec3 c = texelFetch(tScene, ivec2(px), 0).rgb;
  vec4 h = uMirrorHands > 0.5 ? handLook(px, depth) : vec4(0.0);
  if (h.a > 0.5) {
    h.rgb /= uMirrorGain;
    c = mix(h.rgb / 12.92, pow((h.rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, h.rgb));
    depth = min(depth, 60.0);
  }
  outColor = vec4(c, depth);
}`;

const GLASS_VERTEX = /* glsl */ `varying vec2 vGlass;
void main() {
  vGlass = position.xy;`;
const GLASS = /* glsl */ `varying vec2 vGlass;
uniform sampler2D tMirror;
uniform vec3 uViewer, uToma; // who looks, and Toma's eyes, in the frame of the glass
float glassHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
/** How far down the bank hangs at a place across the glass, cm more or less: slow waves that are not the same on both sides of the middle, and do not follow who looks. */
float edge(float x) { return 2.8 * sin(x * 0.17 + 0.3) + 1.6 * sin(x * 0.61 - 0.5) + 0.9 * sin(x * 1.37 + 3.0); }
/** x: how fogged the glass is there; y: a faint gleam. */
vec2 glass(float seen) {
  // How high the line through this point of the glass is at Toma's distance, and how far behind the glass it ends. Only the height counts, never the
  // side: so there is no shape in it, from wherever one looks.
  float high = uViewer.y + (vGlass.y - uViewer.y) * (uViewer.z + uToma.z) / uViewer.z - uToma.y;
  float behind = uViewer.z * (seen * gl_FragCoord.w - 1.0);
  high += edge(vGlass.x) + (glassHash(floor(vGlass / 1.6)) - 0.5) * 3.0;
  float fog = ${BANK.thick.toFixed(2)} * smoothstep(-${BANK.ends.toFixed(1)}, -${BANK.whole.toFixed(1)}, high) * smoothstep(${BEHIND[0].toFixed(1)}, ${BEHIND[1].toFixed(1)}, behind);
  float slant = vGlass.x + vGlass.y * 0.5;
  float gleam = step(abs(mod(slant + 9.0, 47.0) - 5.0), 1.7) + step(abs(mod(slant + 9.0, 47.0) - 10.0), 0.6);
  return vec2(fog, gleam * 0.018);
}`;

/** `size`: [w, h] cm. → a mesh that faces +Z, and `draw`, for `pipeline.mirrors` (ARCHITECTURE §5). */
export function createGlass(game, [width, height]) {
  const { pipeline, world } = game;
  const uniforms = { tMirror: { value: null }, uViewer: { value: new THREE.Vector3(0, 0, 1) }, uToma: { value: new THREE.Vector3(0, 0, 1) } };
  const material = worldMaterial({ color: FOG });
  // The fog is lit by the room like any surface; what is seen in the glass is light already.
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('void main() {', GLASS_VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${GLASS}\nvoid main() {\n  vec4 seen = texelFetch(tMirror, ivec2(textureSize(tMirror, 0).x - 1 - int(gl_FragCoord.x), int(gl_FragCoord.y)), 0);\n  vec2 film = glass(seen.a);`)
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= film.x;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += seen.rgb * ${CLEAR.toFixed(2)} * (1.0 - film.x) + film.y;`);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.name = 'glass';

  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = camera.matrixWorldAutoUpdate = false;
  const flip = new THREE.Matrix4();
  const across = new THREE.Matrix4().makeScale(1, 1, -1);
  const sideways = new THREE.Matrix4().makeScale(-1, 1, 1);
  const inverse = new THREE.Matrix4();
  const plane = new THREE.Plane();
  const view = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const color = new THREE.Color();

  let quad = null;
  let screen = null;
  /** The pictures: the one for the screen, and a small one for a photo. */
  const pictures = {};
  function pictureFor(name, [w, h]) {
    const p = (pictures[name] ??= {
      scene: new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1) }),
      hands: new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.HalfFloatType }),
      out: new THREE.WebGLRenderTarget(1, 1, { ...nearest, type: THREE.HalfFloatType, depthBuffer: false }),
    });
    if (p.out.width !== w || p.out.height !== h) {
      for (const target of Object.values(p)) {
        target.setSize(w, h);
        target.scissorTest = true;
        game.pipeline.renderer.initRenderTarget(target); // a depth texture that is read before its target is drawn would keep the old size
      }
    }
    return p;
  }

  function prepare() {
    const { fragmentShader, uniforms: own } = assembleComposite({ hand: game.handLook.chunk });
    const value = (value) => ({ value });
    const source = swap(swap(fragmentShader, 'float sceneDepthAt(vec2 px) {', DEPTH), 'void main() {', MAIN);
    quad = new THREE.Mesh(
      pipeline._quad.geometry,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: COMPOSITE_VERTEX,
        fragmentShader: source,
        uniforms: {
          ...own, tScene: value(null), tSceneDepth: value(null), tHands: value(null), uRes: value(new THREE.Vector2()), uFar: value(1), uTime: value(0),
          uMirrorPlane: value(new THREE.Vector4()), uMirrorRow: value(new THREE.Vector3()), uMirrorHands: value(1), uMirrorGain: value(1),
        },
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    quad.frustumCulled = false;
    screen = new THREE.Scene().add(quad);
  }

  /** The part of the screen the glass is in: [x, y, w, h] in pixels, or null when it is not seen. */
  function shownBy(eye, [w, h]) {
    if (mesh.worldToLocal(v.setFromMatrixPosition(eye.matrixWorld)).z < 0.5) return null;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    let behind = 0;
    const out = [0, 0, 0, 0]; // how many corners are over each edge of the picture; it holds beside us and at our back too
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      v.set((x * width) / 2, (y * height) / 2, 0).applyMatrix4(mesh.matrixWorld).applyMatrix4(eye.matrixWorldInverse);
      const e = eye.projectionMatrix.elements;
      const [px, py] = [e[0] * v.x + e[8] * v.z, e[5] * v.y + e[9] * v.z];
      [px > -v.z, px < v.z, py > -v.z, py < v.z].forEach((over, i) => (out[i] += over));
      if (v.z > -eye.near && ++behind) continue;
      v.applyMatrix4(eye.projectionMatrix);
      [x0, y0, x1, y1] = [Math.min(x0, v.x), Math.min(y0, v.y), Math.max(x1, v.x), Math.max(y1, v.y)];
    }
    if (out.includes(4)) return null;
    if (behind) return behind < 4 ? [0, 0, w, h] : null; // beside us, or at our back
    if (x0 > 1 || y0 > 1 || x1 < -1 || y1 < -1) return null;
    const from = [x0, y0].map((n, i) => Math.max(0, Math.floor(((n + 1) / 2) * [w, h][i]) - 2));
    const to = [x1, y1].map((n, i) => Math.min([w, h][i], Math.ceil(((n + 1) / 2) * [w, h][i]) + 2));
    return to[0] > from[0] && to[1] > from[1] ? [...from, to[0] - from[0], to[1] - from[1]] : null;
  }

  /** Behind the glass, seeing it from there as `eye` sees it from before it; the picture comes out turned left to right. */
  function look(eye) {
    inverse.copy(mesh.matrixWorld).invert();
    flip.copy(mesh.matrixWorld).multiply(across).multiply(inverse);
    camera.matrixWorld.copy(flip).multiply(eye.matrixWorld).multiply(sideways);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.far = eye.far;
    camera.projectionMatrix.copy(eye.projectionMatrix);
    // Nothing between there and the glass is drawn: the near plane is the glass, and the far one is out of the way.
    plane.normal.set(0, 0, 1);
    plane.constant = 0;
    plane.applyMatrix4(view.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld));
    const { normal: n, constant } = plane;
    const e = camera.projectionMatrix.elements;
    const [sx, sy] = [1 / e[0], 1 / e[5]];
    const scale = 2 / (Math.abs(n.x) * sx + Math.abs(n.y) * sy - n.z);
    [e[2], e[6], e[10], e[14]] = [scale * n.x, scale * n.y, scale * n.z + 1, scale * constant];
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const u = quad.material.uniforms;
    u.uMirrorPlane.value.set(n.x, n.y, n.z, constant);
    u.uMirrorRow.value.set(sx, sy, scale);
  }

  return {
    mesh,
    /** Whether what it shows is drawn at all: off, the glass is dark (for measuring what it costs). */
    on: true,
    /** Draws what `eye`, a camera, sees in the glass. `toma`: where his eyes are; `picture`: a photo is taken, without the hands. */
    draw(eye, { size = pipeline.sizes.scene, toma = eye.position, picture = false } = {}) {
      const rect = this.on && mesh.visible ? shownBy(eye, size) : null;
      if (!rect) return false;
      if (!quad) prepare();
      const { renderer } = pipeline;
      const p = pictureFor(picture ? 'photo' : 'screen', size);
      look(eye);
      const [w] = size;
      for (const target of Object.values(p)) target.scissor.set(w - rect[0] - rect[2], rect[1], rect[2], rect[3]);
      const u = quad.material.uniforms;
      u.tScene.value = p.scene.texture;
      u.tSceneDepth.value = p.scene.depthTexture;
      u.tHands.value = p.hands.texture;
      u.uRes.value.set(...size);
      u.uFar.value = eye.far;
      u.uMirrorHands.value = picture ? 0 : 1;
      u.uMirrorGain.value = game.scenes?.params?.gain ?? 1;

      const target = renderer.getRenderTarget();
      const alpha = renderer.getClearAlpha();
      renderer.getClearColor(color);
      const { background } = world;
      mesh.visible = false; // it would show in the picture that it shows
      try {
        renderer.setClearColor(0x000000, 1);
        camera.layers.set(WORLD_LAYER);
        renderer.setRenderTarget(p.scene);
        renderer.render(world, camera);
        if (!picture) {
          world.background = null;
          renderer.setClearColor(0x000000, 0);
          camera.layers.set(HANDS_LAYER);
          renderer.setRenderTarget(p.hands);
          renderer.render(world, camera);
        }
        renderer.setRenderTarget(p.out);
        renderer.render(screen, pipeline._screenCamera);
      } finally {
        mesh.visible = true;
        world.background = background;
        renderer.setRenderTarget(target);
        renderer.setClearColor(color, alpha);
      }

      uniforms.tMirror.value = p.out.texture;
      mesh.worldToLocal(uniforms.uViewer.value.setFromMatrixPosition(eye.matrixWorld));
      mesh.worldToLocal(uniforms.uToma.value.copy(toma));
      return true;
    },
  };
}
