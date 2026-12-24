/**
 * The room from above, 20 × 15 tiles of 16 (docs/VIEWS.md part 11): what stands in the way, where Toma stands at each place, and where a mark is. After
 * src/room/plan.js, in its order and not in its measures: that room is higher than wide, and a wardrobe seen from above would show its back.
 */
export const TILE = 16;
export const COLUMNS = 20;
export const ROWS = 15;

/** What stands on the floor, in tiles: [x, y, wide, high]. */
export const SOLID = {
  desk: [4, 3, 10, 3],
  bin: [14, 4, 1, 1],
  wardrobe: [15, 3, 4, 2],
  trunk: [15, 5, 4, 1],
  sill: [1, 3, 1, 7],
  bed: [1, 8, 5, 6],
  nightstand: [6, 12, 2, 2],
  telly: [18, 11, 1, 2],
  basket: [14, 13, 2, 1],
};
const rug = { x: 13, y: 8, wide: 5, high: 4 };
/** Which way he looks at a place from its standing tiles, and those tiles. */
const row = (x, y, length) => Array.from({ length }, (_, i) => [x + i, y]);
const column = (x, y, length) => Array.from({ length }, (_, i) => [x, y + i]);
export const STANDS = {
  Desk: { way: 'up', tiles: row(4, 6, 10), first: [8, 6] },
  Mirror: { way: 'up', tiles: row(15, 6, 4), first: [15, 6] },
  Window: { way: 'left', tiles: column(2, 3, 5), first: [2, 5] },
  Bed: { way: 'left', tiles: column(6, 8, 4), first: [6, 9] },
  // The rug itself, around what is on its middle.
  Floor: { way: 'down', tiles: row(rug.x, rug.y, rug.wide).concat(row(rug.x, rug.y + 1, rug.wide), row(rug.x, rug.y + 2, rug.wide), row(rug.x, rug.y + 3, rug.wide)), first: [15, 8] },
};

/** mark → where the foot of what lies there is, px, and the tile that Toma faces to reach it. */
export const MARKS = {
  'Desk Far Left': { at: [73, 72], tile: [4, 5] },
  'Desk Back Left': { at: [91, 71], tile: [5, 5] },
  'Desk Left': { at: [107, 77], tile: [6, 5] },
  'Desk Front Left': { at: [121, 78], tile: [7, 5] },
  'Desk Middle': { at: [144, 77], tile: [8, 5], also: [[9, 5]] },
  'Desk Front Right': { at: [168, 78], tile: [10, 5] },
  'Desk Right': { at: [184, 78], tile: [11, 5] },
  'Desk Back Right': { at: [200, 69], tile: [12, 5] },
  'Desk Far Right': { at: [215, 74], tile: [13, 5] },
  'Desk Spare One': { at: [119, 64], tile: [7, 5] },
  'Desk Spare Two': { at: [168, 62], tile: [10, 5] },
  'Desk Spare Three': { at: [184, 62], tile: [11, 5] },
  'Desk Wall': { at: [148, 32], tile: [10, 5] },
  'Bed Middle': { at: [62, 180], tile: [5, 10], also: [[5, 9]] },
  'Bed Spare One': { at: [84, 150], tile: [5, 8] },
  'Bed Spare Two': { at: [84, 186], tile: [5, 11] },
  'Bed Spare Three': { at: [40, 150], tile: [5, 8] },
  'Window Middle': { at: [25, 92], tile: [1, 5] },
  'Window Spare One': { at: [27, 72], tile: [1, 4] },
  'Window Spare Two': { at: [27, 110], tile: [1, 6] },
  'Window Spare Three': { at: [27, 126], tile: [1, 7] },
  'Mirror Middle': { at: [257, 88], tile: [15, 5], also: [[16, 5]] },
  'Mirror Spare One': { at: [279, 86], tile: [17, 5] },
  'Mirror Spare Two': { at: [295, 86], tile: [18, 5] },
  'Mirror Spare Three': { at: [287, 80], tile: [18, 5] },
  'Floor Middle': { at: [248, 172], tile: [15, 10] },
  'Floor Spare One': { at: [223, 160], tile: [13, 9] },
  'Floor Spare Two': { at: [273, 160], tile: [17, 9] },
  'Floor Spare Three': { at: [223, 186], tile: [13, 11] },
};
/** What each place itself is: the tiles that answer for it when nothing lies there. */
export const PLACE_TILES = { Desk: 'desk', Mirror: 'wardrobe', Window: 'sill', Bed: 'bed' };

/** The tiles that answer for a place. */
export const tilesOf = (place) => {
  const [x, y, wide, high] = place === 'Mirror' ? SOLID.trunk : (SOLID[PLACE_TILES[place]] ?? [0, 0, 0, 0]);
  return Array.from({ length: wide * high }, (_, i) => [x + (i % wide), y + Math.floor(i / wide)]);
};

/** Where the sign hangs that says a story wants him there, px: its point. */
export const ASKS = { Desk: [144, 50], Mirror: [257, 66], Window: [26, 74], Bed: [62, 156], Floor: [248, 150] };

export const keyOf = (x, y) => `${x},${y}`;
const isIn = ([x, y, wide, high], [tx, ty]) => tx >= x && ty >= y && tx < x + wide && ty < y + high;
const blocked = new Set();
for (let y = 0; y < ROWS; y++) {
  for (let x = 0; x < COLUMNS; x++) if (x < 1 || x > COLUMNS - 2 || y < 3 || y > ROWS - 2 || Object.values(SOLID).some((area) => isIn(area, [x, y]))) blocked.add(keyOf(x, y));
}
/** taken: tiles that something on the floor lies on, as 'x,y'. */
export const isFree = ([x, y], taken) => !blocked.has(keyOf(x, y)) && !taken?.has(keyOf(x, y));
export const sameTile = (a, b) => a[0] === b[0] && a[1] === b[1];

export const WAYS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const next = ([x, y], way) => [x + WAYS[way][0], y + WAYS[way][1]];
/** The place whose furniture this tile is, or null. */
export const placeOf = (tile) => Object.keys(PLACE_TILES).find((place) => isIn(SOLID[PLACE_TILES[place]], tile)) ?? (isIn(SOLID.trunk, tile) ? 'Mirror' : null);
/** The place on whose standing tiles this one is, or null: the floor between belongs to no place. */
export const standsAt = (tile) => Object.keys(STANDS).find((place) => STANDS[place].tiles.some((one) => sameTile(one, tile))) ?? null;

/** The place that a tile is a part of, furniture or not: the rug is floor that he walks on. */
export const groundOf = (tile) => placeOf(tile) ?? (STANDS.Floor.tiles.some((one) => sameTile(one, tile)) ? 'Floor' : null);

/** The shortest way over free tiles, as ways to go; null when there is none. to(tile) → whether it is there. */
export function pathTo(from, to, taken) {
  const seen = new Map([[keyOf(...from), null]]);
  const waiting = [from];
  while (waiting.length) {
    const tile = waiting.shift();
    if (to(tile)) {
      const path = [];
      for (let step = seen.get(keyOf(...tile)), at = tile; step; step = seen.get(keyOf(...at))) {
        path.unshift(step.way);
        at = step.from;
      }
      return path;
    }
    for (const way of Object.keys(WAYS)) {
      const on = next(tile, way);
      if (seen.has(keyOf(...on)) || !isFree(on, taken)) continue;
      seen.set(keyOf(...on), { from: tile, way });
      waiting.push(on);
    }
  }
  return null;
}

/** Where he stands to reach a tile, and which way he looks: from its place's side first. → [{ tile, way }] */
export function reaching(tile, place) {
  const first = STANDS[place]?.way ?? 'up';
  return [first, ...Object.keys(WAYS).filter((way) => way !== first)].map((way) => ({ way, tile: [tile[0] - WAYS[way][0], tile[1] - WAYS[way][1]] })).filter((one) => isFree(one.tile));
}
