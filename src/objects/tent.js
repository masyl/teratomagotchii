import * as THREE from 'three';
import { clamp } from '../util/math.js';

/**
 * The blanket over Gotchii as a screen (ARCHITECTURE §9.7): lit from within by the flashlight, with his round shadow on it, or lit from
 * outside, with the shadow of the hand that is held in the beam. Nothing casts shadows in this game: each triangle asks what is in the way.
 */

/** The light within: in front of him at the floor, on the flashlight's side, in the blanket's frame. */
const WITHIN = new THREE.Vector3(-3.6, 1.8, 6.2);
/** What is in the way in there: he, a ball. */
const HE = { at: new THREE.Vector3(0, 6.2, 0), radius: 6.6 };
/** The warm of a cloth with a light behind it. */
const GLOW = new THREE.Color(1.7, 0.62, 0.16);
/** What a hand is made of for its shadow: marks of its rig, radius in cm. */
const PARTS = [
  ['palm_center', 2.8], ['thumb_knuckle', 1.1], ['thumb_tip', 0.8],
  ...['index', 'middle', 'ring', 'pinky'].flatMap((f) => [[`${f}_knuckle`, 1.2], [`${f}_pip_knuckle`, 0.9], [`${f}_tip`, 0.75]]),
];
/** Between two of them, so that a finger has no gaps. */
const LINKS = [['thumb_knuckle', 'thumb_tip'], ...['index', 'middle', 'ring', 'pinky'].flatMap((f) => [[`${f}_knuckle`, `${f}_pip_knuckle`], [`${f}_pip_knuckle`, `${f}_tip`]])];

/** The marks of `hand` now, world: [{ at, radius }]. */
export function shadowOf(hand) {
  const marks = new Map(PARTS.map(([name, radius]) => [name, { at: hand.markerWorld(name, new THREE.Vector3()), radius }]));
  return [...marks.values(), ...LINKS.map(([a, b]) => ({ at: marks.get(a).at.clone().lerp(marks.get(b).at, 0.5), radius: Math.min(marks.get(a).radius, marks.get(b).radius) }))];
}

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
/** Whether a ball at `at` is between `from` and `to`. */
function between(from, to, { at, radius }) {
  _d.subVectors(to, from);
  const length = _d.length();
  _d.divideScalar(length);
  const t = _p.subVectors(at, from).dot(_d);
  return t > 0 && t < length - 0.2 && _p.lengthSq() - t * t < radius * radius;
}

/** `mesh`: with a screenGeometry. → paint({ tent, dark, beam, hands }) */
export function createTent(mesh) {
  const { position, color } = mesh.geometry.attributes;
  const faces = Array.from({ length: position.count / 3 }, (_, f) => {
    const middle = new THREE.Vector3();
    for (let k = 0; k < 3; k++) middle.add(_p.fromBufferAttribute(position, f * 3 + k));
    middle.divideScalar(3);
    // How much of the light within gets to it: near is bright, and behind him there is only what the cloth throws around.
    const free = smooth(clamp((passes(WITHIN, middle, HE.at) - HE.radius + 1.6) / 2.4));
    return { middle, within: (0.42 + 0.58 * free) * clamp(1.3 - middle.distanceTo(WITHIN) / 20, 0.4, 1) };
  });
  const c = new THREE.Color();
  const back = new THREE.Matrix4();
  const from = new THREE.Vector3();
  let plain = true;
  return function paint({ tent = 0, dark = 0, beam = null, marks = null } = {}) {
    if (tent < 0.01 && !marks) {
      if (plain) return;
      plain = true;
    } else plain = false;
    let parts = [];
    if (marks) {
      mesh.updateWorldMatrix(true, false);
      back.copy(mesh.matrixWorld).invert();
      from.copy(beam.from).applyMatrix4(back);
      parts = marks.map(({ at, radius }) => ({ at: at.clone().applyMatrix4(back), radius }));
    }
    faces.forEach(({ middle, within }, f) => {
      c.setRGB(1, 1, 1);
      if (tent) c.lerp(GLOW, tent * (0.12 + 0.78 * dark)).multiplyScalar(1 + tent * within * (0.6 + 28 * dark * dark));
      if (parts.some((part) => between(from, middle, part))) c.multiplyScalar(0.75 - 0.59 * dark);
      for (let k = 0; k < 3; k++) c.toArray(color.array, (f * 3 + k) * 3);
    });
    color.needsUpdate = true;
  };
}
