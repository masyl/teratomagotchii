#!/usr/bin/env bun
/**
 * What the desk does as text alone (docs/VIEWS.md part 10.2), beside what check-core.mjs and check-story-told.mjs play: his rest inside out. No browser.
 */
import assert from 'node:assert/strict';
import { createCore } from '../src/game/core.js';
import { is, value } from '../src/game/read.js';
import { TODAY } from './lib/playthrough.mjs';
import { stories, world } from './lib/texts.mjs';

let count = 0;
function check(name, fn) {
  const note = fn();
  count++;
  console.log(`ok  ${name}${note ? `  ${typeof note === 'string' ? note : JSON.stringify(note)}` : ''}`);
}
const game = (options = {}) => createCore({ world, stories, today: TODAY, ...options });
const of = (core, what, thing = 'Gotchii') => value(core.state(), thing, what);
/** Does it, and it has to be done. */
function does(core, sentence) {
  const turn = core.do(sentence);
  assert(turn.ok, `${sentence} ${turn.why}`);
  return turn;
}
const told = (turn) => turn.telling.filter(({ kind }) => kind === 'told').map(({ text }) => text);

check('inside out he rests: the turn does him some good, a whole period does the rest', () => {
  for (const [lang, words] of [['en', 'Gotchii has slept all that time. He is rested.'], ['fr', 'Gotchii a dormi tout ce temps-là. Il est reposé.']]) {
    const core = game({ lang });
    core.control('set', 'Gotchii has Fatigue 1.');
    does(core, 'Toma flips Gotchii.');
    assert.deepEqual([of(core, 'Fatigue'), is(core.state(), 'Gotchii is Asleep')], [0.5, true]);
    const turn = does(core, 'Toma waits.');
    assert.equal(of(core, 'Fatigue'), 0);
    assert(told(turn).includes(words), told(turn).join(' | '));
    // Right side out he gets tired, and nothing is said of any sleep.
    does(core, 'Toma flips Gotchii.');
    const next = does(core, 'Toma waits.');
    assert.deepEqual([of(core, 'Fatigue'), told(next).includes(words)], [0.15, false]);
  }
});

check('under a story he rests when the act ends, and not before', () => {
  const core = game();
  assert(core.control('open', 'One { Rest Him is a Story, has Text "let him rest". Turned is a Beat of Rest Him, has Text "Turn him" when { Gotchii is Inside Out. } Begin when { Toma pokes Gotchii. } then { Rest Him is Begun. } }').ok);
  core.control('set', 'Gotchii has Fatigue 1.');
  does(core, 'Toma pokes Gotchii.');
  does(core, 'Toma flips Gotchii.');
  assert.deepEqual([of(core, 'Fatigue'), core.do('Toma waits.').ok], [0.5, false]);
  does(core, 'Toma takes the Sponge.');
  assert.equal(of(core, 'Fatigue'), 0.5);
  does(core, 'Toma ends the Act.');
  assert.equal(of(core, 'Fatigue'), 0);
});

check('by the pulse it is as it was: a quarter of it every fifteen seconds, once', () => {
  const core = game();
  core.control('set', 'Gotchii is Inside Out.');
  core.control('set', 'Gotchii has Fatigue 1.');
  assert.deepEqual([15, 15].map((seconds) => (core.control('pulse', seconds), of(core, 'Fatigue'))), [0.75, 0.5]);
});

console.log(`desk told: ${count} checks passed`);
