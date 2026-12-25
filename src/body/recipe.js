import { RADIUS, angle, dirOf } from './globe.js';
import { CAST, setCast } from './flesh.js';
import { KINDS, sunkOf } from './parts.js';

/** The recipe: the small JSON that is the whole body (docs/BODY.md part 2), its limits, and what is wrong with one. */

export const FORMAT = 1;
export const LIMITS = {
  /** Strokes that are kept one by one. At so many, all but the newest KEPT go into the cast. */
  strokes: 48, kept: 16,
  parts: 48, marks: 200, points: 4000, moles: 60,
  reach: [2.5, 60], core: [0, 0.9], broad: [1, 5],
  /** A pull goes at most so many times its reach; a press by so much; a turn by so many degrees. */
  pull: 1.6, press: 1.2, turn: 200,
  sag: [0, 2.5],
  /** Each of `feel`: 1 is the material as it is. */
  feel: [0.4, 2.5],
};

const isNumber = (v, [least, most] = [-Infinity, Infinity]) => typeof v === 'number' && Number.isFinite(v) && v >= least && v <= most;
const isPlace = (at) => Array.isArray(at) && at.length === 2 && isNumber(at[0], [-180, 180]) && isNumber(at[1], [-90, 90]);
const isVector = (v) => Array.isArray(v) && v.length === 3 && v.every((x) => isNumber(x));

/** What is wrong with a recipe, as words for a developer: [] when nothing is. What only its shape can tell is in `prove()` (index.js). */
export function validate(recipe) {
  const wrong = [];
  const say = (test, words) => void (test || wrong.push(words));
  if (!recipe || typeof recipe !== 'object') return ['no recipe'];
  if (recipe.format !== FORMAT) return [`format ${recipe.format}, not ${FORMAT}`];
  say(Number.isInteger(recipe.seed), 'seed: a whole number');

  const { strokes = [], cast = null, sag = 0 } = recipe.flesh ?? {};
  say(isNumber(sag, LIMITS.sag), `sag ${sag}`);
  if (!Array.isArray(strokes)) wrong.push('strokes: a list');
  else {
    say(strokes.length <= LIMITS.strokes, `${strokes.length} strokes, ${LIMITS.strokes} at most: settle() first`);
    strokes.forEach((s, i) => {
      const name = `stroke ${i}`;
      if (!['pull', 'press', 'turn'].includes(s?.do)) return void wrong.push(`${name}: no such stroke "${s?.do}"`);
      say(isPlace(s.at), `${name}: at`);
      say(isNumber(s.depth ?? 0, [0, 100]), `${name}: depth`);
      say(isNumber(s.reach, LIMITS.reach), `${name}: reach`);
      say(isNumber(s.core ?? 0, LIMITS.core), `${name}: core`);
      if (s.broad) say(isVector(s.broad) && isNumber(Math.hypot(...s.broad), [0.999, LIMITS.broad[1] + 0.001]), `${name}: broad`);
      if (s.do === 'pull') say(isVector(s.by) && Math.hypot(...s.by) <= LIMITS.pull * s.reach, `${name}: by, ${LIMITS.pull} times its reach at most`);
      if (s.do === 'press') say(isVector(s.along) && Math.hypot(...s.along) > 0 && isNumber(s.amount, [-LIMITS.press, LIMITS.press]), `${name}: along, amount`);
      if (s.do === 'turn') say(isVector(s.about) && Math.hypot(...s.about) > 0 && isNumber(s.angle, [-LIMITS.turn, LIMITS.turn]), `${name}: about, angle`);
    });
  }
  if (cast !== null) {
    const bytes = cast?.nodes ** 3 * 6;
    say(cast?.nodes === CAST.nodes && cast.half === CAST.half && typeof cast.data === 'string' && cast.data.length === Math.ceil(bytes / 3) * 4, 'cast: not a lattice of this format');
  }

  for (const [key, value] of Object.entries(recipe.feel ?? {})) say(['soft', 'slow', 'wobble'].includes(key) && isNumber(value, LIMITS.feel), `feel: ${key} ${value}`);

  const parts = recipe.parts ?? [];
  if (!Array.isArray(parts)) return [...wrong, 'parts: a list'];
  say(parts.length <= LIMITS.parts, `${parts.length} parts, ${LIMITS.parts} at most`);
  const known = new Set();
  for (const part of parts) {
    const kind = KINDS[part?.kind];
    const name = `part ${part?.id}`;
    if (!kind) {
      wrong.push(`${name}: no such kind "${part?.kind}"`);
      continue;
    }
    say(typeof part.id === 'string' && part.id && !known.has(part.id), `${name}: an id of its own`);
    known.add(part.id);
    if (!isPlace(part.at)) {
      wrong.push(`${name}: at`);
      continue;
    }
    say(isNumber(part.depth ?? 0, [0, kind.most]), `${name}: depth ${part.depth}, 0 to ${kind.most} for ${part.kind}`);
    say(isNumber(part.size, kind.sizes), `${name}: size ${part.size}, ${kind.sizes.join(' to ')} for ${part.kind}`);
    say(isNumber(part.turn ?? 0, [-360, 360]), `${name}: turn`);
    say(isNumber(part.grown ?? 1, [0, 1]), `${name}: grown`);
    for (const [key, rule] of Object.entries(kind.more)) {
      const value = part[key];
      if (value === undefined && !kind.hole) continue;
      if (value === undefined && !['open', 'gape', 'deep', 'lip'].includes(key)) continue;
      say(typeof rule[0] === 'number' ? isNumber(value, rule) : rule.includes(value), `${name}: ${key} ${value}`);
    }
  }
  if (wrong.length) return wrong;
  return [...wrong, ...crowded(parts), ...surfaceOf(recipe.surface ?? {})];
}

/** Hard parts lie beside each other, not in each other; what opens the skin has a patch of its own. */
function crowded(parts) {
  const wrong = [];
  const hard = parts.filter(({ kind }) => !['hair', 'scar', 'mouth', 'orifice'].includes(kind));
  hard.forEach((a, i) => {
    for (const b of hard.slice(i + 1)) {
      const [p, q] = [a, b].map((part) => dirOf(part.at).map((v) => v * (RADIUS - sunkOf(part))));
      // Two eyes keep their full size apart; long things may lie along each other.
      const room = (a.kind === 'eye' && b.kind === 'eye' ? 1 : 0.7) * (a.size + b.size);
      if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < room) wrong.push(`${a.id} and ${b.id} are in each other`);
    }
  });
  return wrong;
}

function surfaceOf({ mottle = 0, veins = 0, calm = 0, moles = [], marks = [] }) {
  const wrong = [];
  if (!isNumber(mottle, [0, 1]) || !isNumber(veins, [0, 1]) || !isNumber(calm, [0, 1])) wrong.push('surface: mottle, veins, calm');
  if (moles.length > LIMITS.moles || !moles.every((m) => m.length === 3 && isPlace(m.slice(0, 2)) && isNumber(m[2], [0.02, 0.6]))) wrong.push('surface: moles');
  if (marks.length > LIMITS.marks || marks.reduce((sum, { line }) => sum + (line?.length ?? 1), 0) > LIMITS.points) wrong.push('surface: too many marks');
  for (const mark of marks) {
    const fine = isNumber(mark.left ?? 1, [0, 1]) && isNumber(mark.turn ?? 0, [-360, 360]) && /^#[0-9a-f]{6}$/.test(mark.ink ?? '#000000') && (mark.line ? isNumber(mark.wide, [0.02, 2]) && mark.line.every(isPlace) : typeof mark.what === 'string' && isPlace(mark.at) && isNumber(mark.size, [0.2, 6]));
    if (!fine) wrong.push('surface: a mark');
  }
  return wrong;
}

/** The caps of two parts that lie over each other: [names]. */
export const overlapping = (caps) => caps.flatMap((a, i) => caps.slice(i + 1).filter((b) => angle(a.dir, b.dir) < a.angle + b.angle).map((b) => `${a.id} and ${b.id} share skin`));

const two = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 + 0 : Array.isArray(v) ? v.map(two) : v && typeof v === 'object' ? tidy(v) : v);
/** The same with two digits after the point, as it is saved: a hundredth of a millimetre, a hundredth of a degree. */
export const tidy = (value) => Object.fromEntries(Object.entries(value).map(([key, v]) => [key, key === 'cast' ? v : two(v)]));

/** With more than LIMITS.strokes, the older ones go into the cast. A recipe that has room is returned as it is. */
export function settle(recipe, { kept = LIMITS.kept, always = false } = {}) {
  const { strokes, cast = null, ...rest } = recipe.flesh;
  if (!always && strokes.length <= LIMITS.strokes) return recipe;
  const old = strokes.slice(0, Math.max(0, strokes.length - kept));
  return { ...recipe, flesh: { ...rest, cast: setCast({ strokes: old, cast }), strokes: strokes.slice(old.length) } };
}
