/**
 * A game of a view's own, in memory: for a view where things are tried and nothing of it is to stay (the museum; docs/VIEWS.md part 16, museum). It has the text world and
 * no story, keeps no record and no setting, and is gone with the page. The saved game is not asked and not told anything.
 */
import { createCore } from '../../game/core.js';
import { world } from '../../game/texts.js';
import { createLocalLink } from '../../host/links/local.js';

/** What belongs to a room with somebody in it: here nothing goes on by itself, and nothing of what the address says of the saved game counts. */
const QUIET = {
  sound: [], footsteps: false, telly: false, near: false, grid: false, daylight: true, temperature: 20, body: 'own', mode: 'right',
  spawn: undefined, look: undefined, closeup: undefined, tattoo: undefined, folder: 1, hair: undefined, condition: undefined, scene: undefined, story: undefined, clock: undefined, stub: [], only: [],
};
/** These are the page's, for every view. */
const SHARED = ['lang', 'vision', 'volume', 'radiovolume', 'skin'];

/** settings, page: those of the page; by: the view; said: what is so in it at the start, as text; ways: settings of its own that differ from QUIET → { link, settings, store, isNew } for `start` of src/main.js */
export function createOwnGame({ settings, page, by, said = '', ways = {} }) {
  const core = createCore({ world, stories: {}, lang: page.get('lang'), today: new Date() });
  if (said) {
    const { ok, why } = core.control('set', said);
    if (!ok) console.warn(`[ttg] ${by}: ${why}`);
  }
  const parts = new Map();
  const mine = new Map(Object.entries({ ...QUIET, ...ways }));
  return {
    link: createLocalLink(core, { by }),
    settings: {
      get: (key) => (mine.has(key) ? mine.get(key) : settings.get(key)),
      asked: (key) => (mine.has(key) ? undefined : settings.asked(key)),
      // A reset in here leaves what is the page's as it is.
      defaultOf: (key) => (SHARED.includes(key) ? page.get(key) : settings.defaultOf(key)),
      set: (key, value) => (SHARED.includes(key) ? page.set(key, value) : void mine.set(key, value)),
    },
    /** give(key, data): a package is as a saved game would have it. */
    store: { register: (key, part) => void parts.set(key, part), give: (key, data) => parts.get(key).load(data), peek: async () => null, restore: async () => {}, save: async () => {} },
    isNew: false,
  };
}
