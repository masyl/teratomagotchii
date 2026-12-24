#!/usr/bin/env bun
/**
 * The game played as text, in a terminal (docs/TOLD.md part 9):
 *
 *   bun scripts/tell.mjs                      the desk alone
 *   bun scripts/tell.mjs visitor              a story of src/story/stories/, by its name
 *   bun scripts/tell.mjs my.story --lang fr   a story of yours, in French
 *   bun scripts/tell.mjs visitor < commands.txt
 *
 * Only lines are printed, and a prompt: nothing is drawn or redrawn, so a screen reader reads it as it comes. What is typed through a pipe is
 * printed after its prompt, as a terminal shows it.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createPlay } from '../src/story/play.js';
import { createTeller, TOLD } from '../src/story/teller.js';

const inStory = (path) => fileURLToPath(new URL(`../src/story/${path}`, import.meta.url));
const PROMPT = '> ';

function stop(message) {
  console.error(message);
  process.exit(1);
}

let lang = 'en';
let name = null;
const args = process.argv.slice(2);
while (args.length) {
  const arg = args.shift();
  if (arg === '--lang') lang = args.shift();
  else if (arg.startsWith('--lang=')) lang = arg.slice('--lang='.length);
  else if (arg.startsWith('-') || name !== null) stop('bun scripts/tell.mjs [story file or name] [--lang en|fr]');
  else name = arg;
}
if (!Object.hasOwn(TOLD, lang)) stop(`There is no language "${lang}": there are ${Object.keys(TOLD).join(', ')}`);

const play = createPlay({ world: readFileSync(inStory('world/desk.story'), 'utf8'), lang });
let opening = [];
if (name !== null) {
  const names = readdirSync(inStory('stories')).filter((file) => file.endsWith('.story')).map((file) => file.slice(0, -'.story'.length));
  const file = names.includes(name) ? inStory(`stories/${name}.story`) : existsSync(name) ? name : stop(`There is no story "${name}": there are ${names.join(', ')}`);
  const { ok, refused, telling } = play.open(readFileSync(file, 'utf8'));
  if (!ok) stop([`The story cannot be told:`, ...refused.map(({ line, column, text, why }) => `line ${line}, column ${column}: ${why}\n    ${text}`)].join('\n'));
  opening = telling;
}

const teller = createTeller(play, { lang });
const print = (lines) => process.stdout.write(`${lines.join('\n')}\n\n`);
print(teller.start(opening));

const isTyped = Boolean(process.stdin.isTTY);
// `terminal: false`: the terminal's own line, without the cursor moving about.
const input = createInterface({ input: process.stdin, terminal: false });
if (isTyped) process.stdout.write(PROMPT);
for await (const line of input) {
  if (!isTyped) process.stdout.write(`${PROMPT}${line}\n`);
  print(teller.enter(line));
  if (teller.isOver) break;
  if (isTyped) process.stdout.write(PROMPT);
}
input.close();
process.stdin.pause();
