import * as THREE from 'three';
import { INKS } from '../util/inks.js';

/**
 * Marker on his skin (ARCHITECTURE §9.6): each of the skin's small triangles has PARTS² cells, each with one colour, and how much of it is left.
 * Amounts are told in whole triangles.
 */

/** Cells along the side of a triangle: one is about 2 mm wide. */
export const PARTS = 4;
export const CELLS = PARTS * PARTS;
/** The corners of each cell, in shares of the three corners of its triangle. */
export const CELL_CORNERS = [];
for (let row = 0; row < PARTS; row++) {
  const at = (i, j) => [(PARTS - i - j) / PARTS, i / PARTS, j / PARTS];
  for (let i = 0; i + row < PARTS; i++) {
    CELL_CORNERS.push([at(i, row), at(i + 1, row), at(i, row + 1)]);
    if (i + row + 1 < PARTS) CELL_CORNERS.push([at(i + 1, row), at(i + 1, row + 1), at(i, row + 1)]);
  }
}

/** Half the width of a line, rad: as drawn at arm's length, and from near (src/near). */
export const WIDTH = { wide: 0.075, fine: 0.02 };
/** No cell is farther from the middle of its triangle, rad. */
const TRIANGLE = 0.1;
/** How far around itself a sponge takes ink off, rad, and how much more easily than dirt. */
const SCRUB = 0.42;
const EASE = 6;
/** In a saved number: the cells it is about are over this; without them it is about the whole triangle. */
const SOME = 1e6;

const colours = INKS.map((hex) => new THREE.Color(hex));

/** `corners`: the three corners of each triangle, directions. */
export function createInk(corners) {
  const middles = corners.map(([a, b, c]) => new THREE.Vector3().add(a).add(b).add(c).normalize());
  const cells = corners.flatMap((of) => CELL_CORNERS.map((shares) => {
    const middle = new THREE.Vector3();
    for (const share of shares) share.forEach((k, i) => middle.addScaledVector(of[i], k));
    return middle.normalize();
  }));
  const colour = new Uint8Array(cells.length); // place in INKS + 1, 0: none
  const left = new Float32Array(cells.length);
  /** Per triangle: 0 no ink, 1 all of it alike, 2 in cells. */
  const kinds = new Uint8Array(corners.length);
  const at = new THREE.Vector3();
  let version = 0;
  let total = 0;
  const tenths = (n) => Math.max(1, Math.round(left[n] * 9));
  const count = () => {
    total = left.reduce((sum, v) => sum + v, 0) / CELLS;
    kinds.fill(0);
    corners.forEach((_, f) => {
      const first = f * CELLS;
      for (let n = first; n < first + CELLS; n++) {
        if (colour[n]) kinds[f] ||= 1;
        if (colour[n] !== colour[first] || left[n] !== left[first]) kinds[f] = 2;
      }
    });
    version++;
  };
  /** Calls `fn` with each cell within `reach` of `dir` → how many there are. */
  function around(dir, reach, fn) {
    const far = Math.cos(reach + TRIANGLE);
    const least = Math.cos(reach);
    let found = 0;
    middles.forEach((middle, f) => {
      if (middle.dot(dir) < far) return;
      for (let n = f * CELLS; n < (f + 1) * CELLS; n++) if (cells[n].dot(dir) > least) fn(n, found++);
    });
    return found;
  }
  function nearest(dir) {
    let best = -1;
    let found = 0;
    around(dir, TRIANGLE, (n) => {
      const near = cells[n].dot(dir);
      if (near > best) [best, found] = [near, n];
    });
    return found;
  }

  const ink = {
    /** Changes with every change. */
    get version() {
      return version;
    },
    /** How many triangles' worth there is. */
    get total() {
      return total;
    },
    /** A line from `a` (or a dot) to `b`, in colour `i`, `width` rad to each side → how many triangles' worth it newly covers. */
    draw(a, b, i, width = WIDTH.wide) {
      const steps = a ? Math.max(1, Math.ceil(a.angleTo(b) / (width * 0.66))) : 1;
      let fresh = 0;
      let changed = false;
      const put = (n) => {
        if (colour[n] === i + 1 && left[n] === 1) return;
        if (!colour[n]) fresh++;
        colour[n] = i + 1;
        left[n] = 1;
        changed = true;
      };
      for (let s = a ? 0 : 1; s <= steps; s++) {
        at.copy(a ?? b).lerp(b, s / steps).normalize();
        if (!around(at, width, put)) put(nearest(at));
      }
      if (changed) count();
      return fresh / CELLS;
    },
    /** Rubbed around `dir`: `amount` as given to `applyCare`. */
    wash(dir, amount) {
      if (!total) return;
      around(dir, SCRUB, (n) => {
        if (!colour[n]) return;
        left[n] -= amount * EASE;
        if (left[n] <= 0.05) left[n] = colour[n] = 0;
      });
      count();
    },
    clear() {
      colour.fill(0);
      left.fill(0);
      count();
    },
    /** Of one cell, by its number: how much covers the skin there, 0 … 1; and its colour, into `c`. */
    left: (n) => (colour[n] ? 0.92 * left[n] : 0),
    colour: (n, c) => c.copy(colours[colour[n] - 1]),
    /** Whether triangle `f` has ink in some of its cells only, or not the same in all. */
    parted: (f) => kinds[f] === 2,
    /** Lay it over the colour of triangle `f`, all of which is alike. */
    over(f, c) {
      if (kinds[f] === 1) ink.overCell(f, 0, c);
    },
    /** The same for one cell of it → whether there is any. */
    overCell(f, cell, c) {
      const n = f * CELLS + cell;
      if (!colour[n]) return false;
      c.lerp(colours[colour[n] - 1], 0.92 * left[n]);
      return true;
    },
    /**
     * Whole numbers: a triangle's number, a colour, and how much is left in tenths; and over that, unless it is the whole triangle, a bit for each
     * cell that is so.
     */
    save() {
      const out = [];
      kinds.forEach((kind, f) => {
        if (!kind) return;
        const some = new Map();
        for (let cell = 0; cell < CELLS; cell++) {
          const n = f * CELLS + cell;
          if (!colour[n]) continue;
          const key = f * 100 + (colour[n] - 1) * 10 + tenths(n);
          some.set(key, (some.get(key) ?? 0) + 2 ** cell);
        }
        for (const [key, bits] of some) out.push(bits === 2 ** CELLS - 1 ? key : bits * SOME + key);
      });
      return out;
    },
    load(list) {
      colour.fill(0);
      left.fill(0);
      for (const number of Array.isArray(list) ? list : []) {
        if (!Number.isSafeInteger(number) || number < 0) continue;
        const bits = Math.floor(number / SOME) || 2 ** CELLS - 1;
        const n = number % SOME;
        const [f, i, tenths] = [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
        if (f >= corners.length || i >= INKS.length || !tenths || bits >= 2 ** CELLS) continue;
        for (let cell = 0; cell < CELLS; cell++) {
          if (!(bits & (1 << cell))) continue;
          colour[f * CELLS + cell] = i + 1;
          left[f * CELLS + cell] = tenths / 9;
        }
      }
      count();
    },
  };
  return ink;
}
