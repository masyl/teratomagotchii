/**
 * Where everything is in the view from above (docs/VIEWS.md parts 11.1 and 11.3): how the page is divided, the squares, what each thing takes of them, the
 * slots, and where on a place each thing lies. Pure: no page, no picture; the rules of the squares are those of the 3D (core/squares.js).
 *
 * All lengths are in the view's own pixels. A spot is { c, r, quarter }: the upper left square of a thing and how it lies; or { slot: 'basin.water' }: it is
 * in another thing; or { c, r, quarter, slot: 'gotchii.side' }: beside him, on squares of its own; or { band: x }: along the wall, when nothing else is free.
 */
import { is, markOf, thingsAt } from '../../game/read.js';
import { isFree, nearest, sizeOf, takenBy } from '../../core/squares.js';

export const SQUARE = 16;
/** The band along the wall behind the first row of squares, and what is seen before the last one. */
export const BACK = 20;
export const EDGE = 10;
const MOST_WALL = 96;
export const FORMS = {
  wide: { cols: 24, rows: 9, least: [384, 266], scene: 226 },
  upright: { cols: 12, rows: 14, least: [192, 400], scene: 300 },
};

// ─── What a thing takes ───

/** Squares, across and down. What is not in the table is a parcel. */
const SIZES = {
  Gotchii: [4, 4], Basin: [5, 5], Bowl: [4, 4], Sponge: [3, 2], Towel: [3, 3], Brush: [5, 2], Spoon: [5, 2],
  Blanket: [3, 2], Pillow: [4, 4], Bottle: [3, 2], Rabbit: [2, 2], Musicbox: [3, 2], Flashlight: [2, 2], Jar: [2, 2], Hat: [3, 3], Sock: [3, 2],
  Mister: [2, 2], Handfan: [2, 2], Magnifier: [4, 2], Globe: [2, 2], Comb: [3, 2], Scissors: [3, 2], Camera: [3, 2],
  Ball: [2, 2], Markers: [3, 2], Paper: [3, 3], Controller: [3, 2], Controllertwo: [3, 2], Photo: [2, 2],
  Razor: [2, 2], Cream: [2, 2], Remover: [2, 2], Watertattoo: [2, 2],
};
const PARCEL = [2, 2];
/** Who stays where he sits, and what is on the wall or along it and takes no squares. */
const STAYS = ['Gotchii'];
/** Where they were they are laid out before the others, that go into them; and where nobody knows, before the others too, since they need the most room. */
const FIRST = ['Basin', 'Bowl', 'Pillow', 'Jar'];
/** What is laid beside him, and the game says so. */
export const COMPANY = ['Bottle', 'Rabbit'];
export const WALL = ['Lamp', 'Radio', 'Calendar', 'Bulb', 'Nightstand Lamp', 'Geranium', 'Television', 'Pane'];

/** The name in the tables of a thing of the game: `Music Box` → `Musicbox`. */
const kinds = new Map(Object.keys(SIZES).map((name) => [name.toLowerCase(), name]));
export const kindOf = (thing) => kinds.get(thing.replace(/^Photo .+/, 'Photo').replaceAll(' ', '').toLowerCase()) ?? null;
export const squaresOf = (thing, quarter = 0) => (([w, d]) => (quarter % 2 ? [d, w] : [w, d]))(SIZES[kindOf(thing)] ?? PARCEL);
const footprintOf = (thing) => ({ half: squaresOf(thing).map((n) => (n * SQUARE) / 2), round: ['Gotchii', 'Basin', 'Bowl'].includes(kindOf(thing)) });

/** The slot on Gotchii that a thing is in as the game has it, or null: the blanket around him, or what he wears. */
export function slotOn(state, thing) {
  if (!is(state, `${thing} is on Gotchii`)) return null;
  const isBall = is(state, 'Gotchii is Inside Out');
  return { Blanket: 'gotchii.cover', Hat: is(state, 'Hat is Pulled Down') ? 'gotchii.eyes' : 'gotchii.hat', Sock: isBall ? 'gotchii.bag' : 'gotchii.sock' }[kindOf(thing)] ?? null;
}
/** What is around him, or null: the blanket. */
export const covers = (state) => lying(state).find((thing) => slotOn(state, thing) === 'gotchii.cover') ?? null;
/** The pillow too, stood up on its edge: then it is a wall. */
export const keepsCompany = (state, thing) => COMPANY.includes(kindOf(thing)) || (kindOf(thing) === 'Pillow' && is(state, 'Pillow is Standing'));
const isCompany = (state, thing) => keepsCompany(state, thing) && is(state, `${thing} is at Gotchii`);

/**
 * What can go into what, the first one wins. host: the thing that has the slot; at: the point of it that is aimed at, px from the upper left of the host's
 * squares; beside: it stands on squares of its own at the host's side; open(state): whether it takes anything now; isSaid: the game says that it is there.
 */
export const SLOTS = {
  'basin.water': { host: 'Basin', at: [40, 28] },
  'basin.rim': { host: 'Basin', at: [66, 54] },
  'basin.edge': { host: 'Basin', at: [18, 56] },
  'bowl.mush': { host: 'Bowl', at: [32, 26] },
  // What the game says is on him: no hand of this view chooses it as a place, and the record never has it.
  'gotchii.cover': { host: 'Gotchii', at: [32, 24], isSaid: true },
  'gotchii.sock': { host: 'Gotchii', at: [32, 44], isSaid: true },
  'gotchii.bag': { host: 'Gotchii', at: [32, 44], isSaid: true },
  'gotchii.hat': { host: 'Gotchii', at: [32, 4], isSaid: true },
  'gotchii.eyes': { host: 'Gotchii', at: [32, 24], isSaid: true },
  'gotchii.top': { host: 'Gotchii', at: [32, 6], open: (state) => !is(state, 'Gotchii is Inside Out') && !lying(state).some((thing) => slotOn(state, thing)) },
  'gotchii.side': { host: 'Gotchii', beside: true },
  // He himself, on squares that are the pillow's.
  'pillow.seat': { host: 'Pillow', isSaid: true },
};
export const FITS = {
  Sponge: ['basin.water', 'basin.rim'],
  Towel: ['basin.edge', 'gotchii.top'],
  Brush: ['gotchii.side'],
  Spoon: ['bowl.mush'],
};
/** So near has the aim to be. */
export const NEAR = 20;

// ─── Where things are at home ───

/** The upper left square of each thing, by place and form. What a place has not in here goes to a spare mark. */
export const HOMES = {
  wide: {
    Desk: { Gotchii: [10, 3], Basin: [2, 0], Bowl: [18, 0], Sponge: [2, 6], Towel: [6, 6], Brush: [17, 7], Spoon: [17, 5], Jar: [11, 0] },
    Bed: { Gotchii: [10, 3], Pillow: [16, 0], Rabbit: [7, 2], Musicbox: [2, 3], Flashlight: [21, 6], Bottle: [4, 6], Blanket: [16, 6] },
    Window: { Gotchii: [10, 3], Mister: [18, 2], Handfan: [5, 0], Magnifier: [3, 4], Globe: [16, 6] },
    Mirror: { Gotchii: [10, 3], Hat: [17, 2], Sock: [16, 6], Camera: [4, 1], Comb: [5, 4], Scissors: [6, 7] },
    Floor: { Gotchii: [10, 3], Ball: [17, 6], Markers: [5, 7], Paper: [4, 3], Controller: [18, 2], Controllertwo: [6, 0] },
  },
  upright: {
    Desk: { Gotchii: [4, 5], Basin: [0, 0], Bowl: [8, 0], Sponge: [0, 5], Towel: [0, 8], Brush: [6, 12], Spoon: [7, 10], Jar: [5, 0] },
    Bed: { Gotchii: [4, 5], Pillow: [1, 0], Rabbit: [10, 3], Musicbox: [8, 0], Flashlight: [0, 8], Bottle: [0, 5], Blanket: [7, 10] },
    Window: { Gotchii: [4, 5], Mister: [9, 4], Handfan: [1, 2], Magnifier: [0, 6], Globe: [8, 10] },
    Mirror: { Gotchii: [4, 5], Hat: [9, 3], Sock: [8, 10], Camera: [0, 2], Comb: [0, 6], Scissors: [1, 10] },
    Floor: { Gotchii: [4, 5], Ball: [8, 10], Markers: [1, 11], Paper: [0, 6], Controller: [9, 3], Controllertwo: [0, 2] },
  },
};
const HIS = { wide: [10, 3], upright: [4, 5] };
const SPARE = { wide: { one: [8, 1], two: [15, 1], three: [17, 6] }, upright: { one: [6, 2], two: [10, 7], three: [3, 12] } };

export const homeOf = (form, place, thing) => (kindOf(thing) === 'Gotchii' ? HIS[form] : (HOMES[form][place]?.[kindOf(thing)] ?? null));
/** The middle of where a thing belongs at a place, px from where the squares begin. */
export function aimOf(state, form, thing) {
  const home = homeOf(form, state.here, thing);
  if (home) return (([w, d]) => [(home[0] + w / 2) * SQUARE, (home[1] + d / 2) * SQUARE])(squaresOf(thing));
  const spare = /Spare (\w+)$/.exec(markOf(state, thing) ?? '')?.[1].toLowerCase();
  const [c, r] = SPARE[form][spare] ?? HIS[form];
  return [(c + 0.5) * SQUARE, (r + 0.5) * SQUARE];
}

export const gridOf = (form) => ({ cell: SQUARE, x: 0, z: 0, cols: FORMS[form].cols, rows: FORMS[form].rows });
const rect = (thing, { c, r, quarter }) => [c, r, ...squaresOf(thing, quarter)];
/** Who has each square. spots: { thing: spot }. */
export const squares = (form, spots, but = null) =>
  takenBy(gridOf(form), Object.entries(spots).flatMap(([thing, spot]) => (thing === but || spot.c === undefined ? [] : [[rect(thing, spot), thing]])));

/** The two ways to lie beside him: [c, r, quarter] of the places next to his squares, the right one first. One square away while the ends of a blanket hang there. */
function besides(form, spots, thing) {
  const his = spots.Gotchii;
  if (!his) return [];
  const [across, down] = squaresOf(thing);
  const quarter = Number(across !== down);
  const [w, d] = squaresOf(thing, quarter);
  const { rows } = gridOf(form);
  // Its near edge where his is.
  const r = Math.max(0, Math.min(rows - d, his.r + Math.max(0, squaresOf('Gotchii')[1] - d)));
  const away = Number(Object.values(spots).some(({ slot }) => slot === 'gotchii.cover'));
  return [{ c: his.c + squaresOf('Gotchii')[0] + away, r, quarter }, { c: his.c - w - away, r, quarter }];
}
/** The free side of him for what keeps him company, → a spot or null. x: the side that is nearer to it wins, px from where the squares begin. */
export function sideOf(form, spots, thing, x = Infinity) {
  const taken = squares(form, spots, thing);
  const free = besides(form, spots, thing).filter((spot) => isFree(gridOf(form), taken, rect(thing, spot)));
  const isLeft = spots.Gotchii && x < (spots.Gotchii.c + 2) * SQUARE;
  const spot = free.find(({ c }) => c < spots.Gotchii.c === isLeft) ?? free[0];
  return spot ? { ...spot, slot: 'gotchii.side' } : null;
}
/** Whether a point is beside him, where such a thing would lie. */
export const isBeside = (form, spots, thing, [x, y]) => besides(form, spots, thing).some(({ c, r, quarter }) => (([w, d]) => x >= c * SQUARE && x < (c + w) * SQUARE && y >= spots.Gotchii.r * SQUARE && y < (r + d) * SQUARE)(squaresOf(thing, quarter)));

/**
 * The slot that would take a thing that is aimed at a point (px from where the squares begin), → { slot, spot, at: its point } or null.
 */
export function slotAt(state, form, spots, thing, [x, y]) {
  for (const slot of FITS[kindOf(thing)] ?? []) {
    const { host, at, beside, open } = SLOTS[slot];
    const there = spots[host];
    if (!there || there.c === undefined || (open && !open(state))) continue;
    if (beside) {
      const taken = squares(form, spots, thing);
      for (const spot of besides(form, spots, thing)) {
        const [c, r, w, d] = rect(thing, spot);
        const isNear = x >= c * SQUARE && x < (c + w) * SQUARE && y >= there.r * SQUARE && y < (r + d) * SQUARE;
        if (isNear && isFree(gridOf(form), taken, [c, r, w, d])) return { slot, spot: { ...spot, slot }, at: [(c + w / 2) * SQUARE, (r + d / 2) * SQUARE] };
      }
      continue;
    }
    if (Object.entries(spots).some(([other, spot]) => other !== thing && spot.slot === slot)) continue;
    const point = [there.c * SQUARE + at[0], there.r * SQUARE + at[1]];
    if (Math.hypot(x - point[0], y - point[1]) <= NEAR) return { slot, spot: { slot }, at: point };
  }
  return null;
}

/** The free squares nearest to where the middle of a thing is, → a spot, or null when there is no room. */
export function freeAt(form, spots, thing, [x, y]) {
  const place = nearest({ grid: gridOf(form), taken: squares(form, spots, thing), footprint: footprintOf(thing), aim: { x, z: y } });
  return place && { c: place.c, r: place.r, quarter: place.quarter };
}

/** Whether a spot of the record still holds, among those that are there. */
function holds(state, form, spots, thing, spot) {
  if (!spot || typeof spot !== 'object') return false;
  const { slot } = spot;
  if (slot !== undefined) {
    if (!(FITS[kindOf(thing)] ?? []).includes(slot)) return false;
    const { host, open, beside } = SLOTS[slot];
    if (!spots[host] || (open && !open(state))) return false;
    if (!beside) return !Object.values(spots).some((other) => other.slot === slot);
    if (!besides(form, spots, thing).some(({ c, r, quarter }) => c === spot.c && r === spot.r && quarter === spot.quarter)) return false;
  }
  const { c, r, quarter } = spot;
  return [c, r, quarter].every(Number.isInteger) && [0, 1].includes(quarter) && isFree(gridOf(form), squares(form, spots), rect(thing, spot));
}

/** What lies at the place he is at, but for what is on the wall and what stands along it. */
export const lying = (state) => [
  ...thingsAt(state, state.here).filter((thing) => !WALL.includes(thing)),
  // In a hand he is held up over his place, and that stays his.
  ...(Object.values(state.hands).includes('Gotchii') && !thingsAt(state, state.here).includes('Gotchii') ? ['Gotchii'] : []),
];

// ─── Where the game has them ───

/** A square, and what a point of the squares is on the table of the 3D (src/scene/defs/), cm from its middle: he sits at x 0, and at this z, on a wide screen and on a tall one. */
const CM = 3.8;
const HIS_Z = { wide: { Desk: -2, Bed: -2, Window: 0, Mirror: -5.8, Floor: -2 }, upright: { Desk: -5.8, Bed: -5.8, Window: -7.6, Mirror: -5.8, Floor: -5.8 } };
const origin = (form, place) => [FORMS[form].cols / 2, HIS[form][1] + 2 - (HIS_Z[form][place] ?? 0) / CM];
const toCm = (form, place, [x, y]) => (([c, r]) => [(x / SQUARE - c) * CM, (y / SQUARE - r) * CM])(origin(form, place));
const toPixels = (form, place, [x, z]) => (([c, r]) => [(x / CM + c) * SQUARE, (z / CM + r) * SQUARE])(origin(form, place));

/** What the game is told of a spot (src/game/lies.js). spots: those of the others, for what is in one of them. */
export function lieOf(form, place, spots, thing, spot) {
  const { c, r, quarter = 0, slot } = spot.c === undefined ? (spots[SLOTS[spot.slot]?.host] ?? {}) : spot;
  if (c === undefined) return null;
  const isIn = spot.c === undefined;
  const [w, d] = isIn ? squaresOf(SLOTS[spot.slot].host, quarter) : squaresOf(thing, quarter);
  return { at: [...toCm(form, place, [(c + w / 2) * SQUARE, (r + d / 2) * SQUARE]), isIn ? 0 : quarter * 90], ...(isIn && { slot: spot.slot }) };
}

/** Where that is on the squares of this view: { near: the point, c, r, quarter } when it is on squares of its own; { near, slot } in another thing. */
function spotOf(form, place, thing, { at: [x, z, turn], slot }) {
  const near = toPixels(form, place, [x, z]);
  if (slot && FITS[kindOf(thing)]?.includes(slot)) return { near, slot };
  const quarter = Math.abs(Math.round(turn / 90)) % 2;
  const [w, d] = squaresOf(thing, quarter);
  const [c, r] = [near[0] / SQUARE - w / 2, near[1] / SQUARE - d / 2].map((n) => (Math.abs(n - Math.round(n)) < 0.02 ? Math.round(n) + 0 : n));
  return { near, c, r, quarter };
}

/** What this view had to itself before the game had one list: { thing: entry }, for createCore. record: what is kept as `ttg:top`; form: that of the page now, which wins. */
export function liesBefore(record, form) {
  if (record?.format !== 1) return {};
  const found = {};
  for (const each of [...Object.keys(FORMS).filter((other) => other !== form), form]) {
    for (const [place, all] of Object.entries(Object(record[each]))) {
      if (!HOMES[each][place] || !all) continue;
      for (const [thing, spot] of Object.entries(all)) {
        const home = homeOf(each, place, thing);
        if (!spot || (spot.c === undefined ? !FITS[kindOf(thing)]?.includes(spot.slot) : ![spot.c, spot.r].every(Number.isInteger))) continue;
        if (home && spot.c === home[0] && spot.r === home[1] && !spot.quarter) continue;
        const spots = Object.fromEntries(FIRST.flatMap((host) => (HOMES[each][place][host] ? [[host, all[host] ?? { c: HOMES[each][place][host][0], r: HOMES[each][place][host][1] }]] : [])));
        const his = homeOf(each, place, 'Gotchii');
        const lie = lieOf(each, place, { ...spots, Gotchii: { c: his[0], r: his[1] } }, thing, spot);
        if (lie) found[thing] = { on: place, ...lie };
      }
    }
  }
  return found;
}

/**
 * Where everything at the place lies → { thing: spot }. No two things share a square. kept: { thing: spot }, where the game has them, or they lay until now, those that count most first; what has
 * none, or one that does not hold any more, goes to the nearest free squares to `near`, its point in there, or to where it belongs.
 */
export function layOut(state, form, kept = {}) {
  const spots = {};
  const things = lying(state);
  const isFixed = (thing) => STAYS.includes(kindOf(thing));
  const aimed = (thing) => kept[thing]?.near ?? aimOf(state, form, thing);
  // What stays, then what has a place, then the others by name.
  for (const thing of things.filter(isFixed)) {
    const home = homeOf(form, state.here, thing);
    const at = home && { c: home[0], r: home[1], quarter: 0 };
    spots[thing] = at && isFree(gridOf(form), squares(form, spots), rect(thing, at)) ? at : (freeAt(form, spots, thing, aimOf(state, form, thing)) ?? { band: 0 });
  }
  for (const thing of FIRST.flatMap((kind) => things.filter((one) => kindOf(one) === kind && !(spots.Gotchii && isCompany(state, one))))) {
    if (holds(state, form, spots, thing, kept[thing])) spots[thing] = tidy(kept[thing]);
    // Something lies in it, or it was put somewhere else.
    else if (kept[thing]?.near || Object.values(kept).some((spot) => spot?.slot && SLOTS[spot.slot]?.host === thing)) spots[thing] = freeAt(form, spots, thing, aimed(thing)) ?? { band: aimed(thing)[0] };
    // He sits on it.
    else if (kindOf(thing) === 'Pillow' && is(state, 'Gotchii is on Pillow')) spots[thing] = freeAt(form, spots, thing, aimOf(state, form, thing)) ?? { band: aimOf(state, form, thing)[0] };
  }
  if (spots.Gotchii && spots.Pillow?.c !== undefined && is(state, 'Gotchii is on Pillow')) spots.Gotchii = { ...spots.Pillow, slot: 'pillow.seat' };
  for (const thing of things) if (spots.Gotchii && slotOn(state, thing)) spots[thing] = { slot: slotOn(state, thing) };
  // Beside him, at the side where it was; where both are taken, as near as there is room.
  for (const thing of things.filter((one) => spots.Gotchii && isCompany(state, one))) {
    const was = kept[thing]?.near?.[0] ?? (kept[thing]?.slot === 'gotchii.side' && kept[thing].c < spots.Gotchii.c ? -Infinity : Infinity);
    spots[thing] = sideOf(form, spots, thing, was) ?? freeAt(form, spots, thing, [(spots.Gotchii.c + 2) * SQUARE, (spots.Gotchii.r + 3) * SQUARE]) ?? { band: 0 };
  }
  for (const thing of [...Object.keys(kept).filter((one) => things.includes(one)), ...things].filter((one) => !isFixed(one))) if (!spots[thing] && holds(state, form, spots, thing, kept[thing])) spots[thing] = tidy(kept[thing]);
  const rest = [...Object.keys(kept).filter((one) => kept[one]?.near), ...things].filter((one, i, all) => things.includes(one) && !spots[one] && all.indexOf(one) === i);
  for (const thing of [...FIRST.flatMap((kind) => rest.filter((one) => kindOf(one) === kind)), ...rest.filter((one) => !FIRST.includes(kindOf(one)))]) spots[thing] = freeAt(form, spots, thing, aimed(thing)) ?? { band: aimed(thing)[0] };
  return spots;
}
const tidy = ({ c, r, quarter, slot }) => (c === undefined ? { slot } : slot ? { c, r, quarter, slot } : { c, r, quarter });

// ─── The record ───

export const RECORD = 'ttg:top';
/** 1 had where things lie too: now the game has that (`liesBefore`). */
const FORMAT = 2;
export const MODES = ['left', 'right', 'both'];

/**
 * Where things lie, as the game has it (`state.lies`), and which hand works, kept in the browser: createSpots(storage) → { of(state, form) → { thing: spot }, clear(), mode, use(mode) }.
 * What nobody has put anywhere stays where this view laid it first, as long as it is open.
 */
export function createSpots(storage) {
  let mode = 'right';
  try {
    const found = JSON.parse(storage?.getItem(RECORD) ?? 'null');
    if (MODES.includes(found?.mode)) mode = found.mode;
  } catch {
    // One that cannot be read is as none.
  }
  /** By form and place: { thing: { spot, lie: the entry it was laid out by } }. */
  let last = {};
  return {
    of(state, form) {
      const key = `${form} ${state.here}`;
      const was = last[key] ?? {};
      const kept = {};
      // The one that was put down last has its squares first.
      for (const [thing, lie] of Object.entries(state.lies ?? {}).reverse()) {
        if (lie.on !== state.here) continue;
        const spot = spotOf(form, state.here, thing, lie);
        // It could not lie there, and lies next to it: there it stays until it is put elsewhere.
        kept[thing] = !spot.slot && was[thing]?.lie === JSON.stringify(lie) ? { ...was[thing].spot, near: spot.near } : spot;
      }
      for (const [thing, { spot, lie }] of Object.entries(was)) if (!lie) kept[thing] ??= spot;
      const spots = layOut(state, form, kept);
      // On the squares next to his it lies beside him, however it came there.
      for (const [thing, spot] of Object.entries(spots)) {
        if (spots.Gotchii?.c === undefined || spot.slot || spot.c === undefined || !FITS[kindOf(thing)]?.includes('gotchii.side')) continue;
        if (besides(form, spots, thing).some(({ c, r, quarter }) => c === spot.c && r === spot.r && quarter === (spot.quarter ?? 0))) spots[thing] = { ...spot, slot: 'gotchii.side' };
      }
      last[key] = Object.fromEntries(Object.entries(spots).filter(([thing, spot]) => !STAYS.includes(kindOf(thing)) && spot.band === undefined && !SLOTS[spot.slot]?.isSaid).map(([thing, spot]) => [thing, { spot, lie: state.lies?.[thing]?.on === state.here ? JSON.stringify(state.lies[thing]) : null }]));
      return spots;
    },
    /** Everything at home again. */
    clear() {
      last = {};
    },
    get mode() {
      return mode;
    },
    use(next) {
      mode = next;
      try {
        storage?.setItem(RECORD, JSON.stringify({ format: FORMAT, mode }));
      } catch {
        // Full, or not allowed: the game goes on without it.
      }
    },
  };
}

// ─── The page ───

/**
 * How a page of so many px of the screen is divided, in pixels of the view. isTouch: a button is at least 44 px of the screen.
 * → { form, scale, left, top: px of the screen that are left over; width, height: of the page;
 *     scene: { width, height, x, y, form, columns, rows, wall }: the whole picture of a place, and where the squares begin in it;
 *     window: { width, height }: how much of it is seen; panel: { kind: 'under' | 'small' | 'side', x, y, width, height }; words: [x, y, width, lines];
 *     buttons: { left, right, both or hands, action, place, menu, views }: [x, y, width, height] }
 */
export function layoutOf({ width: across, height: down, isTouch = false }) {
  const form = across >= 768 && across >= 0.9 * down ? 'wide' : 'upright';
  const { least, scene: lowest, cols, rows } = FORMS[form];
  const scale = Math.max(2, Math.floor(Math.min(across / least[0], down / least[1])));
  const [width, height] = [Math.max(1, Math.floor(across / scale)), Math.max(1, Math.floor(down / scale))];
  const finger = isTouch ? Math.ceil(44 / scale) : 0;
  let panel;
  let words;
  let buttons;
  const three = (x, y, w, h, over) => Object.fromEntries(['left', 'right', 'both'].map((id, i) => [id, over ? [x, y + i * (h + 1), w, h] : [x + i * (w + 1), y, w, h]]));
  if (form === 'wide' && height < least[1]) {
    panel = { kind: 'side', x: width - 38, y: 0, width: 38, height };
    const step = height / 7;
    const at = (i) => [panel.x + 1, Math.floor(i * step) + 1, 36, Math.floor(step) - 1];
    buttons = Object.fromEntries(['left', 'right', 'both', 'action', 'place', 'menu', 'views'].map((id, i) => [id, at(i)]));
    words = [11, 6, panel.x - 22, 2];
  } else if (form === 'wide') {
    const row = Math.max(16, finger);
    const high = Math.max(40, row * 2 + 8);
    panel = { kind: 'under', x: 0, y: height - high, width, height: high };
    const x = width - 120;
    const y = panel.y + 4;
    buttons = { ...three(4, y, 25, high - 7), action: [x, y, 117, row], place: [x, y + row + 1, 39, high - 8 - row], menu: [x + 39, y + row + 1, 39, high - 8 - row], views: [x + 78, y + row + 1, 39, high - 8 - row] };
    words = [90, panel.y + 5, x - 98, Math.floor((high - 6) / 11)];
  } else {
    const isSmall = height < 300;
    const high = isSmall ? 52 : 100;
    panel = { kind: isSmall ? 'small' : 'under', x: 0, y: height - high, width, height: high };
    if (isSmall) {
      const y = panel.y + 28;
      const wide = width - 6 - 28 - 46 - 38 - 3;
      buttons = { hands: [3, y, 28, 23], action: [32, y, wide, 23], place: [33 + wide, y, 46, 23], menu: [80 + wide, y, 38, 23] };
      words = [7, panel.y + 4, width - 14, 2];
    } else {
      const y = panel.y + 52;
      const third = Math.floor((width - 6) / 3);
      buttons = { ...three(3, y, 28, 23), action: [92, y, width - 95, 23], place: [3, y + 24, third, 23], menu: [3 + third, y + 24, third, 23], views: [3 + third * 2, y + 24, width - 6 - third * 2, 23] };
      words = [7, panel.y + 5, width - 14, 4];
    }
  }
  const seen = { width: panel.kind === 'side' ? panel.x : width, height: panel.kind === 'side' ? height : panel.y };
  const whole = { width: Math.max(least[0], seen.width), height: Math.max(lowest, seen.height) };
  const wall = Math.min(MOST_WALL, whole.height - BACK - rows * SQUARE - EDGE);
  return {
    form,
    scale,
    left: Math.floor((across - width * scale) / 2),
    top: Math.floor((down - height * scale) / 2),
    width,
    height,
    scene: { ...whole, form, wall, x: Math.floor((whole.width - cols * SQUARE) / 2), y: wall + BACK, columns: cols, rows },
    window: seen,
    panel,
    words,
    buttons,
  };
}

/** The upper left of what is seen of a scene, when the working hand aims at a point of it: the whole picture goes by while the hand goes from edge to edge. */
export const cameraAt = ({ scene, window }, [x, y]) => [
  Math.round((Math.min(scene.width, Math.max(0, x)) / scene.width) * (scene.width - window.width)),
  Math.round((Math.min(scene.height, Math.max(0, y)) / scene.height) * (scene.height - window.height)),
];
/** The point of the scene under a point of the window, the picture being where that aim has it. */
export const sceneAt = ({ scene, window }, [x, y]) => [(x * scene.width) / window.width, (y * scene.height) / window.height];
