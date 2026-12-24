/** The text world and the stories, read from disk: for the terminal and for the checks (docs/VIEWS.md part 3). The page has src/game/texts.js. */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WORLD } from '../../src/story/world/index.js';

const inStory = (path) => fileURLToPath(new URL(`../../src/story/${path}`, import.meta.url));
const read = (path) => readFileSync(inStory(path), 'utf8');

/** The world, lowest text first. */
export const world = WORLD.map((name) => read(`world/${name}.story`));
/** The same for the terminal alone: its player has one hand. */
export const alone = [...world, 'Terminal { Toma has Hands 1. }'];
/** The stories that come with the game, by name. */
export const stories = Object.fromEntries(readdirSync(inStory('stories')).filter((file) => file.endsWith('.story')).map((file) => [file.slice(0, -'.story'.length), read(`stories/${file}`)]));
