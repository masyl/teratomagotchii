import { KINDS, LIMITS, createBody, settle, sunkOf, tidy, validate } from '../../body/index.js';
import { RADIUS, along, angle, clamp, dirOf, dot, placeOf, times, unit } from '../../body/globe.js';
import { overlapping } from '../../body/recipe.js';

/** What the editor does to a recipe: each gives a new one, and the old one stays as it was. Pure. */

/** A new one of each kind begins so. */
const NEW = {
  eye: { depth: 24, size: 1.3, open: 0.7, lid: 0.12, iris: 'brown', cloud: 0 },
  mouth: { size: 1.2, open: 0.4, gape: 0.9, deep: 1.8, lip: 0.15, curve: 0 },
  orifice: { size: 0.5, open: 0.5, gape: 0.5, deep: 1.2, lip: 0.12, curve: 0 },
  tooth: { depth: 2, size: 0.55, shape: 'peg' },
  bone: { depth: 3, size: 1, shape: 'knob' },
  nail: { depth: 1, size: 0.5, shape: 'flat' },
  hair: { size: 1.8, length: 2, thick: 0.6, comb: 0 },
  scar: { size: 1.6, stitches: 5, age: 0.6, bend: 0 },
  thing: { depth: 6, size: 0.7, what: 'button', how: 'plugged' },
  pull: { do: 'pull', depth: 15, reach: 9, core: 0.3 },
  press: { do: 'press', depth: 40, reach: 12, along: [0, 1, 0], amount: -0.2 },
  turn: { do: 'turn', depth: 40, reach: 14, about: [0, 1, 0], angle: 40 },
};

/** Where a part of that size has room, as near as can be to the middle of the side that one looks at, seen from `turn` degrees round him. */
function freeAt({ parts }, own, turn) {
  const taken = parts.filter(({ kind }) => kind !== 'hair').map(({ at, size }) => ({ dir: dirOf(at), size }));
  let [best, most] = [[0, 20], -Infinity];
  for (const el of [20, 5, 38, -12, 55]) for (let k = 0; k < 24; k++) {
    const aside = (k % 2 ? -15 : 15) * Math.ceil(k / 2);
    const at = [((((turn + aside + 180) % 360) + 360) % 360) - 180, el].map(Math.round);
    const d = dirOf(at);
    const room = Math.min(0.5, ...taken.map((one) => Math.acos(Math.min(1, dot(one.dir, d))) * RADIUS - (one.size + own) * 2.1)) - 0.012 * Math.abs(aside) - 0.01 * Math.abs(el - 20);
    if (room > most) [best, most] = [at, room];
  }
  return best;
}
const idFor = (parts, kind) => {
  let i = 1;
  while (parts.some(({ id }) => id === `${kind}-${i}`)) i++;
  return `${kind}-${i}`;
};

export const withPart = (recipe, id, change) => ({ ...recipe, parts: recipe.parts.map((part) => (part.id === id ? change(part) : part)) });
export const withoutPart = (recipe, id) => ({ ...recipe, parts: recipe.parts.filter((part) => part.id !== id) });
/** → { recipe, id }, or null when he has as many as there can be */
export function addPart(recipe, kind, turn = 0) {
  if (recipe.parts.length >= LIMITS.parts) return null;
  const id = idFor(recipe.parts, kind);
  return { id, recipe: { ...recipe, parts: [...recipe.parts, { id, kind, at: freeAt(recipe, NEW[kind].size, turn), turn: 0, grown: 0.8, ...NEW[kind] }] } };
}
export function twicePart(recipe, id, turn = 0) {
  const part = recipe.parts.find((one) => one.id === id);
  if (!part || recipe.parts.length >= LIMITS.parts) return null;
  const next = idFor(recipe.parts, part.kind);
  return { id: next, recipe: { ...recipe, parts: [...recipe.parts, { ...part, id: next, at: freeAt(recipe, part.size, turn) }] } };
}

/** How far apart two parts have to be, rad. caps: of the one in the picture; two that open the skin give way to each other down to so much (src/body/holes.js). */
function apart(a, b, caps) {
  const least = ({ id }) => {
    const cap = caps.find((one) => one.id === id);
    return cap ? Math.asin(Math.min(0.95, Math.min(cap.reach, cap.type === 'collar' ? cap.wide * 1.8 : cap.half * 1.3) / RADIUS)) : 0;
  };
  const [one, other] = [a, b].map(least);
  const skin = one && other ? one + other : 0;
  if ([a, b].some(({ kind }) => ['hair', 'scar', 'mouth', 'orifice'].includes(kind))) return skin;
  // As validate() has it, for hard ones.
  const [p, q] = [a, b].map((part) => RADIUS - sunkOf(part));
  const room = (a.kind === 'eye' && b.kind === 'eye' ? 1 : 0.7) * (a.size + b.size);
  return Math.max(skin, Math.acos(clamp((p * p + q * q - room * room) / (2 * p * q), -1, 1)));
}
/** The part at `dir`, a unit vector; where another one is in its way, beside that: it slides round it. like: the one whose cap it has, while it has none of its own. */
export function onto(recipe, id, dir, caps = [], like = id) {
  const part = recipe.parts.find((one) => one.id === id);
  const others = recipe.parts.filter((one) => one !== part);
  const own = like === id || caps.some((cap) => cap.id === id) ? caps : caps.flatMap((cap) => (cap.id === like ? [cap, { ...cap, id }] : [cap]));
  let to = dir;
  for (let i = 0; i < 6; i++) {
    let isFree = true;
    for (const other of others) {
      const [from, need] = [dirOf(other.at), apart(part, other, own)];
      if (!need || angle(from, to) >= need) continue;
      isFree = false;
      let aside = along(to, from, -dot(to, from));
      if (Math.hypot(...aside) < 1e-6) aside = along([0, 1, 0], from, -from[1]);
      to = along(times(from, Math.cos(need + 0.004)), unit(aside), Math.sin(need + 0.004));
    }
    if (isFree) break;
  }
  return withPart(recipe, id, (one) => ({ ...one, at: placeOf(to) }));
}
/** The same, for where it is let go: how wide a lid is goes by how his skin is drawn out there, so the caps are those of him as he would be. */
export function restOn(recipe, id, dir, body, like = id) {
  let next = onto(recipe, id, dir, body?.caps, like);
  for (let i = 0; i < 4 && !validate(next).length; i++) {
    const { caps } = createBody(next, { like: body });
    if (!overlapping(caps).length) break;
    next = onto(recipe, id, dir, caps);
  }
  return next;
}

const withStrokes = (recipe, strokes) => ({ ...recipe, flesh: { ...recipe.flesh, strokes } });
export const withStroke = (recipe, i, change) => withStrokes(recipe, recipe.flesh.strokes.map((one, k) => (k === i ? change(one) : one)));
export const withoutStroke = (recipe, i) => withStrokes(recipe, recipe.flesh.strokes.filter((_, k) => k !== i));
/** With as many as there can be, the older ones go into the cast: they shape him as before, and cannot be chosen any more. → { recipe, i } */
export function addStroke(recipe, what, turn = 0) {
  const room = withRoom(recipe);
  const at = [((((turn + 180) % 360) + 360) % 360) - 180, 30].map(Math.round);
  const stroke = { ...NEW[what], at, ...(what === 'pull' && { by: dirOf(at).map((v) => Math.round(v * 25) / 10) }) };
  return { recipe: withStrokes(room, [...room.flesh.strokes, stroke]), i: room.flesh.strokes.length };
}

/** A stroke that a hand begins at `dir`: with the skin there under it, and pressed or turned along the way out of him. */
export const strokeOf = (what, { dir, normal, reach }) => ({ ...NEW[what], at: placeOf(dir), reach, ...(what === 'pull' ? { by: [0, 0, 0] } : { [what === 'press' ? 'along' : 'about']: normal }) });
/** So that there is room for one more. */
export const withRoom = (recipe) => (recipe.flesh.strokes.length < LIMITS.strokes ? recipe : settle(recipe, { always: true }));
export const withNewStroke = (recipe, stroke) => withStrokes(recipe, [...recipe.flesh.strokes, stroke]);

export function withFeel({ feel = {}, ...recipe }, change) {
  const next = change(feel);
  return Object.keys(next).length ? { ...recipe, feel: next } : recipe;
}
export const withSurface = (recipe, change) => ({ ...recipe, surface: change(recipe.surface ?? {}) });
export const withMoles = (recipe, change) => withSurface(recipe, (surface) => ({ ...surface, moles: change(surface.moles ?? []) }));

/** Whatever was kept somewhere, as a recipe, or null when it is none. */
export function recipeFrom(kept) {
  try {
    const whole = tidy({ ...kept, parts: kept.parts ?? [], flesh: { ...kept.flesh, strokes: kept.flesh?.strokes ?? [] } });
    return validate(whole).length ? null : whole;
  } catch {
    return null;
  }
}
/** Why it cannot be, by the words of validate() and prove(): 'near' another part, his 'skin' through itself, 'out' of him, or a 'limit'. */
export const reasonOf = (wrong) => (/in each other|share skin/.test(wrong) ? 'near' : /through itself/.test(wrong) ? 'skin' : /not in him/.test(wrong) ? 'out' : 'limit');
export const kindsToAdd = Object.keys(KINDS).filter((kind) => kind !== 'hair');
