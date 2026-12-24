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
  { pattern: 'Toma is at Something' },
  { pattern: 'Gotchii is on Something' },
  { pattern: 'Nightstand Lamp is On' },
  { pattern: 'Radio has Station' },
  ...['pokes', 'strokes', 'presses'].map((verb) => ({ pattern: `Toma ${verb} Something`, except: ['Gotchii', 'Lamp', 'Radio'] })),
  // His numbers, what he is, and what is done to him.
  ...['Hunger', 'Dirt', 'Tangle', 'Fatigue', 'Wetness'].map((what) => ({ pattern: `Gotchii has ${what}`, until: 'C4' })),
  ...['Inside Out', 'Asleep', 'Fed', 'Washed', 'Dried', 'Brushed'].map((word) => ({ pattern: `Gotchii is ${word}`, until: 'C4' })),
  ...['pokes', 'strokes', 'presses', 'washes', 'dries', 'feeds', 'brushes'].map((verb) => ({ pattern: `Toma ${verb} Gotchii`, until: 'C4' })),
  { pattern: 'Gotchii flips', until: 'C4' },
  // The four things of the desk that a hand takes.
  ...DESK.flatMap((thing) => [`Toma holds ${thing}`, `Toma grabs ${thing}`, `Toma releases ${thing}`, `${thing} lands`, `${thing} is on Something`]).map((pattern) => ({ pattern, until: 'C5' })),
  { pattern: 'Sponge is Wet', until: 'C5' },
  { pattern: 'Spoon is Loaded', until: 'C5' },
];

/**
 * Laid over the world while the 3D is one of the views: what goes by the second there (his states, his sleep) does not go by the moment here as well.
 * What a period does stays with the text. It goes with the patterns of C4.
 */
export const PICTURE = 'Picture World { Ageing is Off. Ageing Inside Out is Off. Falling Asleep is Off. Waking Up is Off. }';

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
