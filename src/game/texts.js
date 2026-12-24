/** The text world and the stories that come with the game, in the page (docs/VIEWS.md part 3). Bun reads the same ones from disk: scripts/lib/texts.mjs. */
import { WORLD } from '../story/world/index.js';

const byName = (files) => Object.fromEntries(Object.entries(files).map(([path, text]) => [path.split('/').at(-1).slice(0, -'.story'.length), text]));
const worlds = byName(import.meta.glob('../story/world/*.story', { query: '?raw', import: 'default', eager: true }));

/** The world, lowest text first. */
export const world = WORLD.map((name) => worlds[name]);
/** The stories, by name. */
export const stories = byName(import.meta.glob('../story/stories/*.story', { query: '?raw', import: 'default', eager: true }));
