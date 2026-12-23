import * as THREE from 'three';
import { HANDS_LAYER } from '../render/layers.js';
import { clamp, lerp } from '../util/math.js';

/**
 * A forearm: a tapered low-poly tube, rebuilt every frame along a curve that leaves the heel of the
 * hand in the hand's own direction and bends to the elbow. Its `solidity` attribute falls along
 * the arm and is 0 before the arm's axis reaches the screen edge or the near plane, unless that would
 * leave a hand without an arm: then the material's edge fade ends it. It falls along
 * the arm as seen on the screen, so the dissolve is a straight front whatever way the arm points.
 *
 * With `params.forearms` false there is no arm: only a short wrist, straight out of the heel, on which
 * the material ends the fade that starts on the hand itself. `front` tells the material where that fade
 * ends when the heel is turned to the eye.
 */

const RINGS = 22;
const SIDES = 14;

/** Cross-sections, cm: half width (across the palm) and half thickness. */
const HEEL = { width: 2.7, thick: 1.6 };
const WRIST = { width: 2.75, thick: 1.95 };
const MUSCLE = { width: 3.7, thick: 3.4 };
const ELBOW = { width: 3.3, thick: 3.3 };
/** The tube starts this far inside the palm, off the centre of the wrist like the heel is. */
const INSIDE = 1.3;
const HEEL_OFFSET = { x: -0.5, z: -0.35 };
/** The wrist never bends more than this from the line to the elbow. */
const MAX_BEND = (65 * Math.PI) / 180;

const smooth = (t) => t * t * (3 - 2 * t);

/** `u`: distance from the start over the length; `cm`: distance from the start. */
function section(cm, u, out) {
  const [from, to, t] =
    cm < 3.2 ? [HEEL, WRIST, cm / 3.2]
    : cm < 15 ? [WRIST, MUSCLE, (cm - 3.2) / 11.8]
    : [MUSCLE, ELBOW, clamp((u - 0.4) / 0.6)];
  out.width = lerp(from.width, to.width, smooth(t));
  out.thick = lerp(from.thick, to.thick, smooth(t));
  return out;
}

/**
 * @param {'left'|'right'} side
 * @param {{ material: THREE.Material, camera: THREE.Camera, params: object, front: object }} options
 *   front: the uniforms uWrist, uWristDown, uWristFront of this side, written here every update
 *   params: fadeStart, fadeEnd (cm along the arm), fadeShare (0..1), fadeLeast (cm), edgeInset (half screens), nearStart (cm);
 *   forearms (boolean), wristEnd (cm past the wrist: where the hand is gone without a forearm),
 *   heelEnd, frontLength (cm: the same end and the length of the fade when the heel faces the eye)
 */
export function createForearm(side, { material, camera, params, front }) {
  const sign = side === 'left' ? -1 : 1; // the grip frame's +X is the pinky side on the right hand only
  const count = RINGS * SIDES;
  const geometry = new THREE.BufferGeometry();
  const attribute = (name, size) => {
    const a = new THREE.BufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const position = attribute('position', 3);
  const normal = attribute('normal', 3);
  const solidity = attribute('solidity', 1);
  const along = attribute('along', 1); // cm from the wrist toward the elbow
  const index = [];
  for (let r = 0; r < RINGS - 1; r++) {
    for (let s = 0; s < SIDES; s++) {
      const a = r * SIDES + s;
      const b = r * SIDES + ((s + 1) % SIDES);
      index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
    }
  }
  geometry.setIndex(index);

  const object = new THREE.Mesh(geometry, material);
  object.name = `forearm-${side}`;
  object.frustumCulled = false;
  object.layers.set(HANDS_LAYER);

  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const back = new THREE.Vector3();
  const toElbow = new THREE.Vector3();
  const curve = new THREE.CubicBezierCurve3();
  const centers = Array.from({ length: RINGS }, () => new THREE.Vector3());
  const tangents = Array.from({ length: RINGS }, () => new THREE.Vector3());
  const across = new THREE.Vector3();
  const over = new THREE.Vector3();
  const point = new THREE.Vector3();
  const n = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const distances = new Float32Array(RINGS);
  const size = { width: 0, thick: 0 };
  const seenFrom = new THREE.Vector2();
  const seenAlong = new THREE.Vector2();
  const seen = new THREE.Vector2();

  /** Where a world point shows, in half screen heights; false when it is not in front of the camera. */
  function project(p, target) {
    const view = _view.copy(p).applyMatrix4(camera.matrixWorldInverse);
    const f = camera.projectionMatrix.elements[5] / Math.max(-view.z, 0.5);
    target.set(view.x * f, view.y * f);
    return -view.z > 0.5;
  }

  /** The point of the axis at `distance` along the arm. */
  function axisAt(distance, target) {
    let r = 1;
    while (r < RINGS - 1 && distances[r] < distance) r++;
    const t = (distance - distances[r - 1]) / (distances[r] - distances[r - 1] || 1);
    return target.lerpVectors(centers[r - 1], centers[r], t);
  }

  /** Distance along the arm at which its axis comes `params.edgeInset` from the edge (with its radius) or too near. */
  function reach() {
    const { elements: p } = camera.projectionMatrix;
    let before = 0;
    let marginBefore = 0;
    for (let r = 0; r < RINGS; r++) {
      point.copy(centers[r]).applyMatrix4(camera.matrixWorldInverse);
      const depth = -point.z;
      let margin = depth - params.nearStart; // > 0 while the axis is in the safe part of the view
      if (depth > 0.5) {
        const radius = section(distances[r], r / (RINGS - 1), size).width;
        margin = Math.min(
          margin,
          (1 - params.edgeInset - (Math.abs(point.x) * p[0]) / depth) * depth / p[0] - radius * 0.25,
          (1 - params.edgeInset - (Math.abs(point.y) * p[5]) / depth) * depth / p[5] - radius * 0.25,
        );
      }
      if (margin <= 0) return r === 0 ? 0 : lerp(before, distances[r], marginBefore / (marginBefore - margin));
      before = distances[r];
      marginBefore = margin;
    }
    return Infinity;
  }

  /** The wrist's fade as a front on the screen: which way, how far, and how much it counts. */
  function setFront(wrist, toElbow) {
    const ray = _view.setFromMatrixPosition(camera.matrixWorld).sub(wrist).negate().normalize();
    const facing = clamp(Y.dot(ray)); // 1: the hand points straight away from the eye
    const weight = smooth(clamp((facing - 0.1) / 0.5));
    const down = front.uWristDown.value.copy(Y).multiplyScalar(-1).addScaledVector(toElbow, 0.4 * facing);
    down.addScaledVector(ray, -down.dot(ray)).normalize();
    front.uWrist.value.copy(wrist);
    front.uWristFront.value.set(lerp(params.wristEnd, params.heelEnd, weight), params.frontLength, weight);
  }

  function update({ wrist, elbow, handQuaternion }) {
    X.set(sign, 0, 0).applyQuaternion(handQuaternion);
    Y.set(0, 1, 0).applyQuaternion(handQuaternion);
    Z.set(0, 0, 1).applyQuaternion(handQuaternion);

    // The curve: straight out of the heel (bent toward the elbow when the hand points away from it).
    const start = curve.v0.copy(wrist).addScaledVector(X, HEEL_OFFSET.x).addScaledVector(Z, HEEL_OFFSET.z);
    toElbow.subVectors(elbow, start);
    const length = toElbow.length() || 1;
    toElbow.divideScalar(length);
    setFront(wrist, toElbow);
    back.copy(Y).negate();
    const bend = back.angleTo(toElbow);
    if (bend > MAX_BEND) {
      turn.setFromUnitVectors(back, toElbow);
      turn.slerp(_identity, MAX_BEND / bend);
      back.applyQuaternion(turn);
    }
    start.addScaledVector(Y, INSIDE);
    if (params.forearms) {
      curve.v1.copy(start).addScaledVector(back, INSIDE + Math.min(6, length * 0.2));
      curve.v2.copy(elbow).addScaledVector(toElbow, -length * 0.6);
      curve.v3.copy(elbow);
    } else {
      const stub = INSIDE + params.wristEnd;
      curve.v1.copy(start).addScaledVector(Y, -stub / 3);
      curve.v2.copy(start).addScaledVector(Y, (-stub * 2) / 3);
      curve.v3.copy(start).addScaledVector(Y, -stub);
    }

    for (let r = 0; r < RINGS; r++) {
      const t = r / (RINGS - 1);
      const at = t * (0.45 + 0.55 * t); // more rings near the wrist, where it bends and shows
      curve.getPoint(at, centers[r]);
      curve.getTangent(at, tangents[r]);
      distances[r] = r ? distances[r - 1] + centers[r].distanceTo(centers[r - 1]) : 0;
    }

    const inView = reach();
    const end = Math.min(params.fadeEnd + INSIDE, Math.max(params.fadeLeast + INSIDE, inView));
    const from = Math.min(params.fadeStart + INSIDE, Math.min(end, inView) * params.fadeShare);
    project(axisAt(from, point), seenFrom);
    project(axisAt(end, point), seen);
    seenAlong.subVectors(seen, seenFrom);
    const span = seenAlong.lengthSq();
    // An arm seen from its end has no direction on the screen: there the fade goes ring by ring.
    const onScreen = clamp((Math.sqrt(span) - 0.05) / 0.1);

    // Rings: the hand's own axes at the heel, carried along the curve without twist.
    across.copy(X).addScaledVector(tangents[0], -X.dot(tangents[0])).normalize();
    for (let r = 0; r < RINGS; r++) {
      if (r) across.applyQuaternion(turn.setFromUnitVectors(tangents[r - 1], tangents[r]));
      across.addScaledVector(tangents[r], -across.dot(tangents[r])).normalize();
      over.crossVectors(tangents[r], across);
      const { width, thick } = section(distances[r], r / (RINGS - 1), size);
      const byRing = clamp((end - distances[r]) / Math.max(end - from, 1e-3));
      const tail = clamp((end + 5 - distances[r]) / 4);
      for (let s = 0; s < SIDES; s++) {
        const a = (s / SIDES) * Math.PI * 2;
        const c = Math.cos(a);
        const d = Math.sin(a);
        const i = r * SIDES + s;
        point.copy(centers[r]).addScaledVector(across, c * width).addScaledVector(over, d * thick);
        n.set(0, 0, 0).addScaledVector(across, c / width).addScaledVector(over, d / thick).normalize();
        position.setXYZ(i, point.x, point.y, point.z);
        normal.setXYZ(i, n.x, n.y, n.z);
        let solid = byRing;
        if (onScreen > 0) {
          const along = project(point, seen) ? 1 - seen.sub(seenFrom).dot(seenAlong) / span : 0;
          solid = lerp(byRing, clamp(along) * tail, onScreen);
        }
        solidity.setX(i, solid);
        along.setX(i, distances[r] - INSIDE);
      }
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
    solidity.needsUpdate = true;
    along.needsUpdate = true;
  }

  return { object, update };
}

const _identity = new THREE.Quaternion();
const _view = new THREE.Vector3();
