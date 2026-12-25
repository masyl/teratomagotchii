/**
 * The fine cells of Gotchii's globe (docs/BODY.md part 2, docs/VIEWS.md part 6.5): what covers his skin in lines and blots, as marker does, is kept by them, whatever
 * he is drawn from. The twenty faces of an icosahedron are cut into SIDE² triangles each, and each of those into CELLS cells, about 2 mm wide on him. Their numbers are
 * in saved games: they never change. Pure: no three.js, no DOM.
 */
import { placeOf, unit } from './globe.js';

const SIDE = 9;
export const TRIANGLES = 20 * SIDE * SIDE;
/** Cells along the side of a triangle. */
export const PARTS = 4;
export const CELLS = PARTS * PARTS;

const T = (1 + Math.sqrt(5)) / 2;
const CORNERS = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]];
const FACES = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** The corners of each cell of a triangle, in shares of the three corners of that. */
export const CELL_CORNERS = [];
for (let row = 0; row < PARTS; row++) {
  const at = (i, j) => [(PARTS - i - j) / PARTS, i / PARTS, j / PARTS];
  for (let i = 0; i + row < PARTS; i++) {
    CELL_CORNERS.push([at(i, row), at(i + 1, row), at(i, row + 1)]);
    if (i + row + 1 < PARTS) CELL_CORNERS.push([at(i + 1, row), at(i + 1, row + 1), at(i, row + 1)]);
  }
}

let triangles = null;
/** The three corners of each triangle, unit vectors, by its number. */
export function trianglesOf() {
  triangles ??= FACES.flatMap((face) => {
    const [a, b, c] = face.map((n) => CORNERS[n]);
    const rows = Array.from({ length: SIDE + 1 }, (_, i) => {
      const [from, to] = [mix(a, c, i / SIDE), mix(b, c, i / SIDE)];
      return Array.from({ length: SIDE - i + 1 }, (__, j) => (i === SIDE ? from : mix(from, to, j / (SIDE - i))));
    });
    const all = [];
    for (let i = 0; i < SIDE; i++) {
      for (let j = 0; j < 2 * (SIDE - i) - 1; j++) {
        const k = j >> 1;
        all.push((j % 2 ? [rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]] : [rows[i][k + 1], rows[i + 1][k], rows[i][k]]).map(unit));
      }
    }
    return all;
  });
  return triangles;
}

/** The middle of a cell, a unit vector. */
export function middleOf(triangle, cell) {
  const of = trianglesOf()[triangle];
  return unit([0, 1, 2].map((k) => CELL_CORNERS[cell].reduce((sum, shares) => sum + shares.reduce((part, share, i) => part + share * of[i][k], 0), 0)));
}
/** The same as a place of the globe, [azimuth, elevation]. */
export const cellAt = (triangle, cell) => placeOf(middleOf(triangle, cell));
