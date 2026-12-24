#!/usr/bin/env bun
/**
 * The game played as text, in a terminal (docs/TOLD.md part 9):
 *
 *   bun scripts/tell.mjs                      the desk alone
 *   bun scripts/tell.mjs visitor              a story of src/story/stories/, by its name
 *   bun scripts/tell.mjs my.story --lang fr   a story of yours, in French
 *   bun scripts/tell.mjs visitor < commands.txt
 *   bun scripts/tell.mjs visitor --serve      the same game in the browser too, saved (docs/VIEWS.md part 9); `bun run build` first
 *       --port 5211   where; --fresh   a new game, not the saved one; --save <file>   another place than .ttg/save.json
 *
 * Only lines are printed, and a prompt: nothing is drawn or redrawn, so a screen reader reads it as it comes. What is typed through a pipe is
 * printed after its prompt, as a terminal shows it. What is done in a page is told as it happens, then the prompt comes again.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { createCore } from '../src/game/core.js';
import { createPlay } from '../src/story/play.js';
import { createTeller, TOLD } from '../src/story/teller.js';
import { DEFAULT_VIEWS, VIEWS } from '../src/views/index.js';
import { lines, placeLines, storyLines } from '../src/views/shared/told.js';
import { isBuilt, PORT, serve } from './lib/serve.mjs';
import { alone, stories, world } from './lib/texts.mjs';

const PROMPT = '> ';
const USAGE = 'bun scripts/tell.mjs [story file or name] [--lang en|fr] [--serve [--port 5211] [--fresh] [--save file]]';
const root = resolve(import.meta.dirname, '..');
const DIST = resolve(root, 'dist');

/** What only the game that is served says. */
const SERVED = {
  en: {
    at: 'The game is also at {url}',
    saved: 'Your saved game goes on. `--fresh` starts a new one.',
    unread: 'The saved game cannot be read. This is a new one, and the old one was put aside: {file}',
  },
  fr: {
    at: 'Le jeu est aussi à l’adresse {url}',
    saved: 'Ta partie sauvegardée continue. `--fresh` en commence une nouvelle.',
    unread: 'La partie sauvegardée ne peut pas être lue. En voici une nouvelle, et l’ancienne a été mise de côté : {file}',
  },
};

function stop(message) {
  console.error(message);
  process.exit(1);
}

let lang = 'en';
let name = null;
let isServed = false;
/** The options that go with --serve, as they were given. */
const served = {};
const args = process.argv.slice(2).flatMap((arg) => (/^--\w+=/.test(arg) ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg]));
while (args.length) {
  const arg = args.shift();
  if (arg === '--lang') lang = args.shift();
  else if (arg === '--serve') isServed = true;
  else if (arg === '--fresh') served.fresh = true;
  else if (arg === '--port' || arg === '--save') served[arg.slice(2)] = args.shift() ?? stop(USAGE);
  else if (arg.startsWith('-') || name !== null) stop(USAGE);
  else name = arg;
}
if (!Object.hasOwn(TOLD, lang)) stop(`There is no language "${lang}": there are ${Object.keys(TOLD).join(', ')}`);
if (Object.keys(served).length && !isServed) stop(USAGE);
const port = Number(served.port ?? PORT);
if (!Number.isInteger(port) || port < 0 || port > 65535) stop(`"${served.port}" is no port`);
if (isServed && !isBuilt(DIST)) stop('There is no build of the game to serve yet: `bun run build`, then this again.');

// ─── The game: alone, or for the pages too ───

const file = resolve(served.save ?? resolve(root, '.ttg/save.json'));
/** What is said before the game begins. */
const notes = [];
const note = (key, values = {}) => notes.push(SERVED[lang][key].replace(/\{(\w+)\}/g, (_, each) => values[each]));

/** The game that pages play too: found again as it was saved, and saved after everything that happens. */
function openGame() {
  const options = { world, stories, lang };
  let core = null;
  if (!served.fresh && existsSync(file)) {
    try {
      core = createCore({ ...options, saved: JSON.parse(readFileSync(file, 'utf8')) });
      note('saved');
    } catch {
      const aside = `${file}.unread`;
      renameSync(file, aside);
      note('unread', { file: aside });
    }
  }
  core ??= createCore(options);
  mkdirSync(dirname(file), { recursive: true });
  core.on(({ ok }) => {
    if (!ok) return;
    // Whole or not at all: the terminal can be closed at any moment.
    writeFileSync(`${file}.new`, JSON.stringify(core.save()));
    renameSync(`${file}.new`, file);
  });
  return core;
}
const core = isServed ? openGame() : null;
const play = core?.play ?? createPlay({ world: alone, lang });

let opening = [];
// The story of a saved game stays, as in the page.
if (play.hasStory()) opening = storyLines(core.state()).map((text) => ({ kind: 'told', text }));
else if (name !== null) {
  const story = stories[name] ?? (existsSync(name) ? readFileSync(name, 'utf8') : stop(`There is no story "${name}": there are ${Object.keys(stories).join(', ')}`));
  const { ok, refused, telling } = play.open(story);
  if (!ok) stop([`The story cannot be told:`, ...refused.map(({ line, column, text, why }) => `line ${line}, column ${column}: ${why}\n    ${text}`)].join('\n'));
  opening = telling;
}

let server = null;
if (isServed) {
  try {
    server = serve({ core, dist: DIST, port });
  } catch (err) {
    stop(err.code === 'EADDRINUSE' ? `Port ${port} is taken already, by another game maybe: --port <number> for another one.` : err.message);
  }
  // The view that opens by itself may still play a game of its own (src/views/index.js).
  note('at', { url: `${server.url}?link=1${VIEWS[DEFAULT_VIEWS[0]].apart ? '&view=told' : ''}` });
}

// ─── The prompt ───

const print = (told) => process.stdout.write(`${told.join('\n')}\n\n`);
if (notes.length) print(notes);
let teller = createTeller(play, { lang });
print(teller.start(opening));

const isTyped = Boolean(process.stdin.isTTY);
/** While what was typed is being done: it is told by the teller. */
let isTelling = false;

/** After these the game is told from where it stands. */
const ANEW = ['open', 'close', 'reset', 'back', 'lang'];
core?.on((turn) => {
  if (isTelling) return;
  const { ok, kind, sentence, state } = turn;
  const isAnew = ok && kind === 'control' && ANEW.includes(sentence);
  // One language for all: what is typed from here on is read in it too.
  if (isAnew && sentence === 'lang') teller = createTeller(play, { lang: state.lang });
  const told = isAnew ? [...placeLines(state), ...storyLines(state)] : lines(turn);
  if (!told.length) return;
  if (isTyped) process.stdout.write('\n');
  print(told);
  if (isTyped) process.stdout.write(PROMPT);
});

// `terminal: false`: the terminal's own line, without the cursor moving about.
const input = createInterface({ input: process.stdin, terminal: false });
if (isTyped) process.stdout.write(PROMPT);
for await (const line of input) {
  if (!isTyped) process.stdout.write(`${PROMPT}${line}\n`);
  isTelling = true;
  const told = teller.enter(line);
  isTelling = false;
  print(told);
  if (teller.isOver) break;
  if (isTyped) process.stdout.write(PROMPT);
}
input.close();
process.stdin.pause();
server?.stop();
