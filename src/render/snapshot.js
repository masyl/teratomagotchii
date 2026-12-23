import * as THREE from 'three';
import { assembleComposite, COMPOSITE_VERTEX } from './compositeShader.js';
import { WORLD_LAYER } from './layers.js';

/**
 * A small picture of the world from any place in it, in the game's own look (ARCHITECTURE §5.1): the scene pass and `sceneLook` of the
 * pipeline, at a few pixels, without the hands, the outline and the vision (whoever shows the picture is seen through that).
 */

/** Steps of a channel in the text of a picture: `sceneLook` gives 14, so nothing is lost. */
const LEVELS = 14;
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace };

let studio = null;
/** Targets and the composite, made for the first picture. */
function studioFor(game, size) {
  const { chunk } = game.scenes;
  if (studio?.size === size && studio.chunk === chunk) return studio;
  const scene = new THREE.WebGLRenderTarget(size, size, { ...nearest, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(size, size) });
  const print = new THREE.WebGLRenderTarget(size, size, { ...nearest, type: THREE.UnsignedByteType, depthBuffer: false });
  const { fragmentShader, uniforms } = assembleComposite({ scene: chunk });
  const value = (value) => ({ value });
  const quad = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)),
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: COMPOSITE_VERTEX,
      fragmentShader,
      // The look's own numbers, live. No hands, no outline, no fade.
      uniforms: {
        ...uniforms,
        tScene: value(scene.texture), tSceneDepth: value(scene.depthTexture), tHands: value(null), tMarks: value(null),
        uRes: value(new THREE.Vector2(size, size)), uNear: value(1), uFar: value(400), uTime: value(0),
        uMarkColor: value(new THREE.Color()), uMarkStrength: value(0), uFadeColor: value(new THREE.Color()), uFade: value(0),
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  quad.frustumCulled = false;
  const camera = new THREE.PerspectiveCamera(45, 1, 1, 400);
  camera.layers.set(WORLD_LAYER);
  studio = { size, chunk, scene, print, quad, screen: new THREE.Scene().add(quad), camera, eye: new THREE.Camera(), bytes: new Uint8Array(size * size * 4) };
  return studio;
}

/**
 * The picture that a lens sees: `matrix`, its place in the world (it looks along its own −Z); `fov`, degrees; `size`, pixels each way;
 * `hide`, objects that are not in it. → text, two characters for each pixel, row by row from the top left.
 */
export function takePicture(game, { matrix, fov, size, hide = [] }) {
  const { renderer } = game.pipeline;
  const s = studioFor(game, size);
  matrix.decompose(s.camera.position, s.camera.quaternion, s.camera.scale);
  s.camera.scale.setScalar(1);
  s.camera.fov = fov;
  s.camera.updateProjectionMatrix();
  s.camera.updateMatrixWorld();
  const shown = hide.filter((object) => object.visible);
  const target = renderer.getRenderTarget();
  const clear = [renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha()];
  try {
    for (const object of shown) object.visible = false;
    renderer.setClearColor(0x000000, 1);
    for (const mirror of game.pipeline.mirrors) mirror.draw(s.camera, { size: [size, size], toma: game.camera.position, picture: true });
    renderer.setRenderTarget(s.scene);
    renderer.render(game.world, s.camera);
    renderer.setRenderTarget(s.print);
    renderer.render(s.screen, s.eye);
    renderer.readRenderTargetPixels(s.print, 0, 0, size, size, s.bytes);
  } finally {
    for (const object of shown) object.visible = true;
    renderer.setRenderTarget(target);
    renderer.setClearColor(...clear);
  }
  let text = '';
  for (let y = size - 1; y >= 0; y--) {
    for (let x = 0; x < size; x++) {
      const [r, g, b] = [0, 1, 2].map((c) => Math.round((s.bytes[(y * size + x) * 4 + c] / 255) * (LEVELS - 1)));
      const all = (r << 8) | (g << 4) | b;
      text += DIGITS[all >> 6] + DIGITS[all & 63];
    }
  }
  return text;
}

export const isPicture = (text, size) => typeof text === 'string' && text.length === size * size * 2 && /^[\w-]*$/.test(text);

/** The pixels of such a text: [r, g, b] for each, 0..255. */
export function pixelsOf(text) {
  const out = [];
  for (let i = 0; i < text.length; i += 2) {
    const all = (DIGITS.indexOf(text[i]) << 6) | DIGITS.indexOf(text[i + 1]);
    out.push([all >> 8, (all >> 4) & 15, all & 15].map((v) => Math.min(255, Math.round((v / (LEVELS - 1)) * 255))));
  }
  return out;
}
