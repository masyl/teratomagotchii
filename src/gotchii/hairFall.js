import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { EYES } from './face.js';
import { RADIUS } from './shape.js';

/**
 * How a long lock falls (ARCHITECTURE §9.12): from its root up and over, then down along him, over what is in the way and never through him. The larger eye may
 * look out from behind a few locks, the smaller one always stays free. Everything is in his frame, cm.
 */

/** So many points after the root; the last is the tip. */
export const BENDS = 5;
/** How far over his skin it lies, cm, at the root and at the tip. */
const OVER = [0.35, 0.75];
/** The nearest a lock comes to the middle of each eye, as a share of that eye's radius plus cm: the first may be half covered. */
const KEEPS = [[0.5, 0], [1, 1.15]];
const DOWN = new THREE.Vector3(0, -1, 0);

/** `styleOf(lock)`: { style, set } of its patch; `sideOf(lock, target)`: which way a parting sends it. */
export function createFall(shape, { styleOf, sideOf }) {
  const eyes = shape.eyes ?? EYES;
  const way = new THREE.Vector3();
  const styled = new THREE.Vector3();
  const out = new THREE.Vector3();
  const at = new THREE.Vector3();
  const aside = new THREE.Vector3();

  /** Out of him, and off his eyes. */
  function clear(point, over) {
    if (shape.turning) return;
    at.copy(point);
    shape.relax(at);
    const far = at.length();
    if (far < 1e-3) return;
    at.divideScalar(far);
    // (His lumps: a little more than the ball he is.)
    const least = RADIUS * (1 - 0.05 * at.y) + over + 0.25 * Math.max(0, at.x) * Math.max(0, 0.6 - at.y);
    let moved = false;
    if (far < RADIUS + 3.5) {
      eyes.forEach(({ dir, radius }, i) => {
        const [share, more] = KEEPS[Math.min(i, 1)];
        const keeps = (radius * share + more) / RADIUS;
        const cos = at.dot(dir);
        if (cos <= Math.cos(keeps)) return;
        aside.copy(at).addScaledVector(dir, -cos);
        // Right over its middle: out to the side of him.
        if (aside.lengthSq() < 1e-4) aside.set(Math.sign(dir.x), 0, 0).addScaledVector(dir, -Math.abs(dir.x));
        aside.normalize();
        at.copy(dir).multiplyScalar(Math.cos(keeps)).addScaledVector(aside, Math.sin(keeps));
        moved = true;
      });
    }
    if (far >= least && !moved) return;
    point.copy(shape.deform(at.multiplyScalar(Math.max(far, least))));
  }

  /**
   * The points of a lock that is `reach` cm long now → `points`. `droop`: how much it hangs, 0..1; `wind`: 0..1 long; `sway`: how far the tips trail, cm.
   */
  return function fall(lock, reach, { droop, tangle, wind, blows, wet, sway, time }, points) {
    const { anchor, spread, jitter } = lock;
    const { position: root, normal } = anchor;
    const { style, set } = styleOf(lock);
    const share = style ? clamp(set) ** 0.7 : 0;
    const step = reach / BENDS;
    let from = root;
    out.copy(normal);
    for (let i = 0; i < BENDS; i++) {
      const t = (i + 1) / BENDS;
      // Up at first, then over, then down along him; over his forehead rather than behind his head.
      const heavy = clamp(lerp(0.12, 0.5, droop) + i * 0.42);
      way.copy(normal).multiplyScalar(1 - heavy).addScaledVector(spread, 1.1 * (1 - 0.75 * heavy)).addScaledVector(jitter, 0.45 + 0.9 * tangle);
      if (root.z > -1) way.z += 0.3 * heavy;
      way.addScaledVector(DOWN, heavy * 1.15);
      // Its own bend, not the same all the way down.
      way.x += 0.28 * Math.sin(i * 1.9 + jitter.y * 12);
      way.z += 0.2 * Math.sin(i * 2.3 + jitter.x * 12);
      if (share) {
        if (style === 'spike') styled.copy(normal).addScaledVector(jitter, 0.2).addScaledVector(DOWN, Math.max(0, i - 2) * 0.12);
        else {
          sideOf(lock, styled);
          styled.addScaledVector(normal, (i ? -0.05 : 0.25) - styled.dot(normal)).normalize().addScaledVector(DOWN, (style === 'part' ? 0.3 : 0.45) * i);
        }
        way.normalize().lerp(styled.normalize(), share);
      }
      if (blows > 0.02) {
        const flutter = 0.22 * Math.sin(time * 19 + jitter.x * 40 - i * 1.1);
        way.normalize().lerp(styled.copy(wind).divideScalar(blows).addScaledVector(jitter, 0.4).setY(styled.y + flutter), clamp(blows * (1 - 0.35 * wet) * (0.45 + 0.3 * i)));
      }
      // Never into him: along him instead.
      const inward = way.dot(out);
      if (inward < 0.02) way.addScaledVector(out, 0.02 - inward);
      if (way.lengthSq() < 1e-3) way.copy(spread);
      const point = points[i].copy(from).addScaledVector(way.normalize(), step);
      point.addScaledVector(sway, 0.55 * t);
      clear(point, lerp(...OVER, t));
      if (point.y < shape.floor + 0.25) point.y = shape.floor + 0.25;
      out.copy(point).setY(point.y - shape.offsetY).normalize();
      from = point;
    }
  };
}
