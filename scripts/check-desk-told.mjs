#!/usr/bin/env bun
/**
 * What the desk does as text alone (docs/VIEWS.md part 10.2), beside what check-core.mjs and check-story-told.mjs play: his rest inside out, damp hair. No browser.
 */
import assert from 'node:assert/strict';
import { createCore } from '../src/game/core.js';
import { is, value } from '../src/game/read.js';
import { CARE } from '../src/gotchii/careConfig.js';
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

check('damp hair: half as much again comes undone, by the numbers of the room, and it is told; never without the brush', () => {
  const { from, to, times } = CARE.wet.eases;
  for (const [lang, words] of [['en', 'His hair is damp, and more of it comes undone.'], ['fr', 'Ses cheveux sont humides, et ils se démêlent mieux.']]) {
    for (const [wet, isDamp] of [[0, false], [from, false], [from + 0.01, true], [0.25, true], [to - 0.01, true], [to, false], [1, false]]) {
      const core = game({ lang });
      core.control('set', `Gotchii has Tangle 1, has Wetness ${Number(wet.toFixed(2))}.`);
      assert.equal(core.do('Toma brushes Gotchii.').ok, false);
      assert.equal(of(core, 'Tangle'), 1);
      does(core, 'Toma takes the Brush.');
      for (let brushed = 1; brushed <= 2; brushed++) {
        const turn = does(core, 'Toma brushes Gotchii.');
        assert.equal(turn.action, 'Brushing');
        // The game keeps hundredths.
        assert(Math.abs(of(core, 'Tangle') - (1 - 0.25 * (isDamp ? times : 1) * brushed)) < 0.0101, `${wet}: ${of(core, 'Tangle')}`);
        assert.equal(told(turn).includes(words), isDamp, told(turn).join(' | '));
      }
    }
  }
  // What is said of the knots is of those that are left.
  const core = game();
  core.control('set', 'Gotchii has Tangle 0.4, has Wetness 0.3.');
  does(core, 'Toma takes the Brush.');
  assert.deepEqual(told(does(core, 'Toma brushes Gotchii.')), ['The bristles go through his hair. He purrs.', 'His hair is damp, and more of it comes undone.', 'The last knots give way.', 'His hair stands up, free of knots.']);
  for (const [tangle, wet, last] of [[0.6, 0, 'The brush still catches in knots.'], [0.8, 0.3, 'The brush still catches in knots.'], [0.5, 0.3, 'The last knots give way.'], [0.4, 0, 'The last knots give way.'], [0.3, 0, 'His hair stands up, free of knots.']]) {
    core.control('set', `Gotchii has Tangle ${tangle}, has Wetness ${wet}.`);
    assert.equal(told(does(core, 'Toma brushes Gotchii.')).at(-1), last);
  }
});

console.log(`desk told: ${count} checks passed`);
