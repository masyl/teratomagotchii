import { SHAPES } from '../../../body/first/index.js';
import { RADIUS, clamp, dirOf, dot, frameAt } from '../../../body/globe.js';

/**
 * His hair as the game has it, `state.hair` (docs/VIEWS.md part 6.4), on whichever of the shapes: the shape as it is with other patches. Where they are, how long each lock
 * is, where he is bald and how he is combed is the game's; what kind of hair it is stays the shape's own: how thick it stands, how dark, how grown. Pure: no three.js.
 */

/** The patches that he is born with are those of the round one, in the same order: how they lie when nobody combed them, and what each is called. */
const FIRST = SHAPES.round.parts.filter(({ kind }) => kind === 'hair');
/** How thick `state.hair` has those. */
const USUAL = 0.5;
const [LEAST, MOST] = [0.3, 5];
/** Shorter than this, of its first length, a lock is stubble, and lies no way at all. */
const STUBBLE = 0.12;

/** Drawn again only when somebody would see it: what was cut grows a little with every quarter of a minute. */
const seen = (long) => (long < STUBBLE ? 0 : Math.ceil(long * 8 - 0.001) / 8);

/** recipe: of the shape. hair: `state.hair`. → { key: another one, another picture; recipe }; as long as it is his own, the shape with the hair that it has */
export function withHair(recipe, hair) {
  if (!hair || hair.own) return { key: '', recipe };
  const own = recipe.parts.filter(({ kind, depth = 0 }) => kind === 'hair' && depth === 0);
  const like = own.reduce((a, b) => (b.thick > a.thick ? b : a), own[0] ?? FIRST[0]);
  const parts = hair.patches.map(({ id, at, size, length, thick, style, set, comb, locks }, i) => {
    const born = id[0] === 'p' ? FIRST[Number(id.slice(1))] : null;
    const longs = locks.map(([, , long]) => seen(long));
    const most = Math.max(...longs, 0.25);
    const much = style ? Math.round(set * 4) / 4 : 0;
    const isUp = style === 'spike';
    return {
      id: born?.id ?? `hair-${id}`, kind: 'hair', at, size: clamp(size, LEAST, MOST), length: clamp(length * most, 0.1, 9), thick: clamp((thick / USUAL) * like.thick), grown: like.grown, ...(like.dark && { dark: like.dark }),
      comb: much && !isUp ? comb : born?.comb ?? 150,
      stand: (like.stand ?? 0) * (1 - much) + (isUp ? much : 0),
      /** For grow.js: { neat: how much of a comb is in it, flat: it is under a hat's hand, locks: [[az, el, long: of `length`; 0: stubble], …] }. */
      his: { neat: much, up: isUp ? much : 0, flat: style === 'flat' ? much : 0, locks: locks.map(([az, el], k) => [az, el, longs[k] / most]) },
    };
  });
  const bald = hair.bald.map(({ at, size }) => [...at, size]);
  const made = { ...recipe, parts: [...recipe.parts.filter((part) => !own.includes(part)), ...parts], bald };
  return { key: JSON.stringify([parts, bald]), recipe: made };
}

/** That body (body/index.js) with the hair of `recipe` instead: his flesh and his skin are the same, and take far longer to make. */
export function bodyWith(body, recipe) {
  const parts = recipe.parts.filter(({ kind, depth = 0 }) => kind === 'hair' && depth === 0).map((part) => {
    const { position, normal, east, north } = body.at(part.at);
    return { depth: 0, turn: 0, grown: 1, ...part, dir: dirOf(part.at), sunk: 0, seen: body.inside ? 'deep' : 'on', position, out: normal, up: north, across: east, surface: position };
  });
  const all = [...body.parts.filter(({ kind, depth }) => kind !== 'hair' || depth !== 0), ...parts];
  return { ...body, recipe, parts: all, part: (id) => all.find((part) => part.id === id) ?? null };
}

/** Of the spots where nothing grows any more: whether that way is in one. */
export function baldAt(recipe) {
  const spots = (recipe.bald ?? []).map(([az, el, size]) => ({ dir: dirOf([az, el]), cos: Math.cos(size / RADIUS) }));
  return spots.length ? (d) => spots.some(({ dir, cos }) => dot(d, dir) > cos) : () => false;
}

/** How long a hair is there, of the longest of its patch: that of the lock beside it; x, y: on the sheet of the patch (ground.js). → 1 everywhere when the patch is the shape's own */
export function longAt(part) {
  if (!part.his) return () => 1;
  const { east, north } = frameAt(part.dir, part.turn);
  const locks = part.his.locks.map(([az, el, long]) => {
    const d = dirOf([az, el]);
    const out = Math.max(0.1, dot(d, part.dir));
    return [(dot(d, east) / out) * RADIUS, (dot(d, north) / out) * RADIUS, long];
  });
  return (x, y) => {
    let [near, long] = [Infinity, 1];
    for (const [a, b, own] of locks) {
      const far = (a - x) ** 2 + (b - y) ** 2;
      if (far < near) [near, long] = [far, own];
    }
    return long;
  };
}
