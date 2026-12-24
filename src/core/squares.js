/**
 * The squares on which things lie, one set of rules for the room in 3D (world/placement.js) and for the view from above (docs/VIEWS.md part 11.3): how
 * many a footprint takes, who has which, the nearest free ones. No picture, no page, no game. Lengths are in the unit of the grid: cm there, px here.
 *
 * grid: { cell, x, z, cols, rows }: the side of a square, where the first one begins. footprint: { half: [along x, along z], round }.
 * quarter: how many quarter turns a thing lies in.
 */

/** A footprint may be this much larger than its squares, in squares: 0.1 cm of 3.8. */
const SLACK = 0.1 / 3.8;
/** Turning a long thing the other way counts as this much farther away, in squares: 6 cm. */
export const TURN_COST = 6 / 3.8;

const across = (half, cell) => Math.max(1, Math.ceil((2 * half - 2 * SLACK * cell) / cell));

/** Squares a footprint takes, [along x, along z]. */
export function sizeOf({ half }, cell, quarter = 0) {
  const n = half.map((h) => across(h, cell));
  return quarter % 2 ? [n[1], n[0]] : n;
}

/** The part of `turn` (away from its quarter turn) that keeps the footprint inside its squares. */
export function lean({ half: [hx, hz] }, cell, turn) {
  const [w, d] = [hx, hz].map((h) => (across(h, cell) * cell) / 2);
  for (let a = Math.min(Math.abs(turn), 0.35); a > 0.01; a -= 0.02) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    if (c * hx + s * hz <= w && s * hx + c * hz <= d) return a * Math.sign(turn);
  }
  return 0;
}

/** The squares under a footprint whose middle is at a spot { x, z, quarter }: [first column, first row, columns, rows]. */
export function rectOf(footprint, { x, z, quarter = 0 }, grid) {
  const [w, d] = sizeOf(footprint, grid.cell, footprint.round ? 0 : Math.abs(quarter));
  return [Math.round((x - grid.x) / grid.cell - w / 2), Math.round((z - grid.z) / grid.cell - d / 2), w, d];
}

/** Who has each square: a list of ids by row and column, null where it is free. entries: [[c, r, w, d], id], a later one over an earlier one. */
export function takenBy(grid, entries) {
  const taken = new Array(grid.cols * grid.rows).fill(null);
  for (const [[c, r, w, d], id] of entries) {
    for (let j = Math.max(0, r); j < Math.min(grid.rows, r + d); j++) for (let i = Math.max(0, c); i < Math.min(grid.cols, c + w); i++) taken[j * grid.cols + i] = id;
  }
  return taken;
}

/** Whether all squares of a rectangle are free (and there). */
export function isFree(grid, taken, [c, r, w, d]) {
  if (c < 0 || r < 0 || c + w > grid.cols || r + d > grid.rows) return false;
  for (let j = r; j < r + d; j++) for (let i = c; i < c + w; i++) if (taken[j * grid.cols + i]) return false;
  return true;
}

/**
 * The free squares for a footprint nearest to an aim, outward from it, a turned one dearer than an unturned one.
 * → { c, r, x, z, quarter, turned }, or null when it fits nowhere. A place is { x, z, w, d, quarter, turned, far }: its middle, its squares.
 *   fits(place)       whether it may lie there at all: the bounds, the view
 *   clear(place)      whether it can be seen there; the exact place that is asked for needs no clear view
 *   reachable(place)  whether some part of it could be pointed at: the second choice
 *   reach             not just any: null when neither is so
 */
export function nearest({ grid, taken, footprint, aim, quarter: asked = 0, fits = () => true, clear = () => true, reachable = () => true, reach = false }) {
  const { cell, cols, rows } = grid;
  let best = null;
  const hidden = []; // those that are not in clear view
  for (const turned of footprint.round || footprint.half[0] === footprint.half[1] ? [0] : [0, 1]) {
    const quarter = footprint.round ? 0 : asked + turned;
    const [w, d] = sizeOf(footprint, cell, Math.abs(quarter));
    for (let r = 0; r + d <= rows; r++) {
      const z = grid.z + (r + d / 2) * cell;
      for (let c = 0; c + w <= cols; c++) {
        const x = grid.x + (c + w / 2) * cell;
        const far = Math.hypot(x - aim.x, z - aim.z) + turned * TURN_COST * cell;
        if (best && far >= best.far - 1e-6) continue;
        const place = { c, r, x, z, w, d, quarter, turned, far };
        if (!fits(place) || !isFree(grid, taken, [c, r, w, d])) continue;
        if (far < 0.01 || clear(place)) best = place;
        else hidden.push(place);
      }
    }
  }
  if (best) return best;
  hidden.sort((a, b) => a.far - b.far);
  return hidden.find(reachable) ?? (reach ? null : (hidden[0] ?? null));
}
