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
import { existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { createPlay } from '../src/story/play.js';
import { createTeller, TOLD } from '../src/story/teller.js';
import { alone, stories } from './lib/texts.mjs';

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

const play = createPlay({ world: alone, lang });
let opening = [];
if (name !== null) {
  const story = stories[name] ?? (existsSync(name) ? readFileSync(name, 'utf8') : stop(`There is no story "${name}": there are ${Object.keys(stories).join(', ')}`));
  const { ok, refused, telling } = play.open(story);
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
