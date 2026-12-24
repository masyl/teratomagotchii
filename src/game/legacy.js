/**
 * What a package of the picture may still say of the game (docs/VIEWS.md part 6.2): the facts that it owns and the text does not have yet. A release
 * that moves one of them into the text takes its pattern out in the same commit; check-core.mjs fails when a rule of the world makes the same so. `gains` and `loses`
 * make nothing so by themselves: both may say them.
 *
 * pattern: a sentence in which `Something` stands for any thing; except: the things for which it is not said, because the text has them.
 */
import { parse, thingId, verbId } from '../story/lang.js';

/** The things of the desk that the text has. */
const DESK = ['Sponge', 'Towel', 'Brush', 'Spoon'];

export const LEGACY = [
  { pattern: 'Toma holds Something', except: DESK },
  { pattern: 'Toma grabs Something', except: DESK },
  { pattern: 'Toma releases Something', except: DESK },
  { pattern: 'Something lands', except: DESK },
  { pattern: 'Gotchii is Held' },
  { pattern: 'Gotchii is Tucked In' },
  { pattern: 'Gotchii gains Something' },
  { pattern: 'Gotchii loses Something' },
  { pattern: 'Toma is at Something' },
  { pattern: 'Gotchii is on Something' },
  { pattern: 'Nightstand Lamp is On' },
  { pattern: 'Radio has Station' },
];

const ANY = 'something';
const PATTERNS = LEGACY.map(({ pattern, except = [] }) => ({ pattern, fact: parse(pattern).statements[0], except: new Set(except.map(thingId)) }));

/** The pattern that a sentence fits, said or denied, or null. */
export function legacyOf(text) {
  const { statements, errors } = parse(text);
  const [said] = statements;
  if (errors.length || statements.length !== 1 || said.kind !== 'fact' || said.where) return null;
  const same = (asked, given, except) => (asked === null || given === null ? asked === given : thingId(asked) === ANY ? !except.has(thingId(given)) : thingId(asked) === thingId(given));
  return PATTERNS.find(({ fact, except }) => verbId(fact.verb) === verbId(said.verb) && same(fact.subject, said.subject, except) && same(fact.object, said.object, except))?.pattern ?? null;
}
