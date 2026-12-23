import * as THREE from 'three';
import { INKS } from '../util/inks.js';

/** Marker on his skin (ARCHITECTURE §9.6): one colour for each of the skin's small triangles, and how much of it is left. */

/** Half the width of a line, and the farthest between two of its points, rad. */
const WIDTH = 0.075;
const STEP = 0.05;
/** How far around itself a sponge takes ink off, rad, and how much more easily than dirt. */
const SCRUB = 0.42;
const EASE = 6;

const colours = INKS.map((hex) => new THREE.Color(hex));

/** `faces`: the middle of each triangle, a direction. */
export function createInk(faces) {
  const colour = new Uint8Array(faces.length); // place in INKS + 1, 0: none
  const left = new Float32Array(faces.length);
  const at = new THREE.Vector3();
  let version = 0;
  let total = 0;
  const count = () => {
    total = left.reduce((sum, v) => sum + v, 0);
    version++;
  };
  const ink = {
    /** Changes with every change. */
    get version() {
      return version;
    },
    /** How many triangles' worth there is. */
    get total() {
      return total;
    },
    /** A line from `a` (or a dot) to `b`, in colour `i` → how many triangles it newly covers. */
    draw(a, b, i) {
      const steps = a ? Math.max(1, Math.ceil(a.angleTo(b) / STEP)) : 1;
      let fresh = 0;
      let changed = false;
      for (let s = a ? 0 : 1; s <= steps; s++) {
        at.copy(a ?? b).lerp(b, s / steps).normalize();
        let nearest = 0;
        let best = -1;
        const touched = [];
        faces.forEach((middle, f) => {
          const near = middle.dot(at);
          if (near > best) [best, nearest] = [near, f];
          if (near > Math.cos(WIDTH)) touched.push(f);
        });
        if (!touched.length) touched.push(nearest);
        for (const f of touched) {
          if (colour[f] === i + 1 && left[f] === 1) continue;
          if (!colour[f]) fresh++;
          colour[f] = i + 1;
          left[f] = 1;
          changed = true;
        }
      }
      if (changed) count();
      return fresh;
    },
    /** Rubbed around `dir`: `amount` as given to `applyCare`. */
    wash(dir, amount) {
      if (!total) return;
      faces.forEach((middle, f) => {
        if (!colour[f] || middle.dot(dir) < Math.cos(SCRUB)) return;
        left[f] -= amount * EASE;
        if (left[f] <= 0.05) left[f] = colour[f] = 0;
      });
      count();
    },
    clear() {
      colour.fill(0);
      left.fill(0);
      count();
    },
    /** Lay it over the colour of triangle `f`. */
    over(f, c) {
      if (colour[f]) c.lerp(colours[colour[f] - 1], 0.92 * left[f]);
    },
    /** One whole number for each inked triangle: its number, its colour, how much is left in tenths. */
    save: () => [...colour.keys()].filter((f) => colour[f]).map((f) => f * 100 + (colour[f] - 1) * 10 + Math.max(1, Math.round(left[f] * 9))),
    load(list) {
      colour.fill(0);
      left.fill(0);
      for (const n of Array.isArray(list) ? list : []) {
        const [f, i, tenths] = [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
        if (!Number.isInteger(n) || !(f >= 0 && f < faces.length) || i >= INKS.length) continue;
        colour[f] = i + 1;
        left[f] = tenths / 9;
      }
      count();
    },
  };
  return ink;
}
