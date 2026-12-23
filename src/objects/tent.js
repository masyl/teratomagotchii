import * as THREE from 'three';
import { clamp } from '../util/math.js';

/**
 * The blanket over Gotchii as a screen (ARCHITECTURE §9.7), lit from within by the flashlight, with his round shadow on it. Nothing
 * casts shadows in this game: each triangle asks what is in the way. The shadow of a hand on it, lit from outside, is in figures.js.
 */

/** The light within: in front of him at the floor, on the flashlight's side, in the blanket's frame. */
const WITHIN = new THREE.Vector3(-3.6, 1.8, 6.2);
/** What is in the way in there: he, a ball. */
const HE = { at: new THREE.Vector3(0, 6.2, 0), radius: 6.6 };
/** The warm of a cloth with a light behind it. */
const GLOW = new THREE.Color(1.7, 0.62, 0.16);
/** Each triangle in four that lie in it: the same shape, a finer screen. With a colour each. */
export function screenGeometry(source) {
  const { position, uv } = source.toNonIndexed().attributes;
  const out = { position: [], uv: [] };
  for (const [name, attribute, size] of [['position', position, 3], ['uv', uv, 2]]) {
    const at = (i) => Array.from({ length: size }, (_, k) => attribute.array[i * size + k]);
    const half = (a, b) => a.map((v, k) => (v + b[k]) / 2);
    for (let i = 0; i < attribute.count; i += 3) {
      const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
      const [ab, bc, ca] = [half(a, b), half(b, c), half(c, a)];
      out[name].push(...a, ...ab, ...ca, ...ab, ...b, ...bc, ...ca, ...bc, ...c, ...ab, ...bc, ...ca);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(out.position.length).fill(1), 3).setUsage(THREE.DynamicDrawUsage));
  geometry.computeVertexNormals();
  return geometry;
}

const _d = new THREE.Vector3();
const _p = new THREE.Vector3();
const smooth = (t) => t * t * (3 - 2 * t);
/** How near the way from `from` to `to` passes `at`, cm. */
function passes(from, to, at) {
  _d.subVectors(to, from).normalize();
  _p.subVectors(at, from);
  return _p.addScaledVector(_d, -Math.max(0, _p.dot(_d))).length();
}

/** `mesh`: with a screenGeometry. → paint({ tent, dark }) */
export function createTent(mesh) {
  const { position, color } = mesh.geometry.attributes;
  const faces = Array.from({ length: position.count / 3 }, (_, f) => {
    const middle = new THREE.Vector3();
    for (let k = 0; k < 3; k++) middle.add(_p.fromBufferAttribute(position, f * 3 + k));
    middle.divideScalar(3);
    // How much of the light within gets to it: near is bright, and behind him there is only what the cloth throws around.
    const free = smooth(clamp((passes(WITHIN, middle, HE.at) - HE.radius + 1.6) / 2.4));
    return { within: (0.42 + 0.58 * free) * clamp(1.3 - middle.distanceTo(WITHIN) / 20, 0.4, 1) };
  });
  const c = new THREE.Color();
  let plain = true;
  return function paint({ tent = 0, dark = 0 } = {}) {
    if (tent < 0.01) {
      if (plain) return;
      plain = true;
    } else plain = false;
    faces.forEach(({ within }, f) => {
      c.setRGB(1, 1, 1);
      if (tent) c.lerp(GLOW, tent * (0.12 + 0.78 * dark)).multiplyScalar(1 + tent * within * (0.6 + 28 * dark * dark));
      for (let k = 0; k < 3; k++) c.toArray(color.array, (f * 3 + k) * 3);
    });
    color.needsUpdate = true;
  };
}
