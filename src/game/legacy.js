/**
 * What a package of the picture may still say of the game (docs/VIEWS.md part 6.2): the facts that it owns and the text does not have yet. A release
 * that moves one of them into the text takes its pattern out in the same commit; check-core.mjs fails when a rule of the world makes the same so. `gains` and `loses`
 * make nothing so by themselves: both may say them.
 *
 * pattern: a sentence in which `Something` stands for any thing; except: the things for which it is not said, because the text has them; until: the text
 * makes it so too, and until this release the 3D does as well, each for what is done in it: it says what came of it, never what is to be added.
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
  { pattern: 'Nightstand Lamp is On' },
  { pattern: 'Radio has Station' },
  ...['pokes', 'strokes', 'presses'].map((verb) => ({ pattern: `Toma ${verb} Something`, except: ['Gotchii', 'Lamp', 'Radio'] })),
  // A candy (src/objects/jar.js) feeds him too; the spoon is the text's.
  ...['Gotchii is Fed', 'Toma feeds Gotchii'].map((pattern) => ({ pattern, until: 'W3' })),
  // The four things of the desk that a hand takes.
  ...DESK.flatMap((thing) => [`Toma holds ${thing}`, `Toma grabs ${thing}`, `Toma releases ${thing}`, `${thing} lands`, `${thing} is on Something`]).map((pattern) => ({ pattern, until: 'C5' })),
  { pattern: 'Sponge is Wet', until: 'C5' },
  { pattern: 'Sponge has Water', until: 'C5' },
  { pattern: 'Spoon is Loaded', until: 'C5' },
];

const ANY = 'something';
const PATTERNS = LEGACY.map(({ pattern, except = [], until = null }) => ({ pattern, until, fact: parse(pattern).statements[0], except: new Set(except.map(thingId)) }));

/** The entry of LEGACY that a sentence fits, said or denied, or null: { pattern, until }. */
export function legacyOf(text) {
  const { statements, errors } = parse(text);
  const [said] = statements;
  if (errors.length || statements.length !== 1 || said.kind !== 'fact' || said.where) return null;
  const same = (asked, given, except) => (asked === null || given === null ? asked === given : thingId(asked) === ANY ? !except.has(thingId(given)) : thingId(asked) === thingId(given));
  const found = PATTERNS.find(({ fact, except }) => verbId(fact.verb) === verbId(said.verb) && same(fact.subject, said.subject, except) && same(fact.object, said.object, except));
  return found ? { pattern: found.pattern, until: found.until } : null;
}
