#!/usr/bin/env bun
/**
 * What the desk does as text alone (docs/VIEWS.md part 10.2), beside what check-core.mjs and check-story-told.mjs play: his rest inside out, damp hair, the stations of the radio, the jar of candies. No browser.
 */
import assert from 'node:assert/strict';
import { createCore } from '../src/game/core.js';
import { can, is, plain, value } from '../src/game/read.js';
import { STATIONS } from '../src/sound/radio/stations.js';
import { STYLES } from '../src/sound/radio/styles/index.js';
import { CARE } from '../src/gotchii/careConfig.js';
import { createTeller } from '../src/story/teller.js';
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
    // Right side out nothing is said of any sleep.
    does(core, 'Toma flips Gotchii.');
    const next = does(core, 'Toma waits.');
    assert.deepEqual([of(core, 'Fatigue'), told(next).includes(words)], [0, false]);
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

check('the stations: those of the music, in its order, around and straight to one; each has its words, on and off', () => {
  const IDS = STYLES.map(({ id }) => id);
  assert.deepEqual(STATIONS, IDS);
  for (const lang of ['en', 'fr']) {
    const core = game({ lang });
    const station = () => of(core, 'Station', 'Radio');
    assert.deepEqual(core.state().facts.filter((fact) => fact.endsWith(' is Station.')).map((fact) => fact.split(' ')[0].toLowerCase()).sort(), [...IDS].sort());
    assert(IDS.every((id) => core.state().texts[id[0].toUpperCase() + id.slice(1)].text));
    assert.equal(station(), IDS[0]);
    const quiet = told(does(core, 'Toma tunes the Radio.'));
    assert.deepEqual([station(), quiet.length], [IDS[1], 2]);
    does(core, 'Toma pokes the Radio.');
    const [heard, seen] = [new Set(), new Set()];
    for (let i = 0; i < IDS.length; i++) {
      const turn = does(core, 'Toma tunes the Radio.');
      assert.deepEqual([station(), turn.action, turn.hand, turn.moments, turn.changed], [IDS[(i + 2) % IDS.length], 'Tuning', 'right', ['Toma tunes Radio.'], [{ was: `Radio has Station "${IDS[(i + 1) % IDS.length]}".`, now: `Radio has Station "${station()}".` }]]);
      assert(!told(turn).includes(quiet[1]));
      heard.add(told(turn).at(-1));
      const look = told(does(core, 'Toma looks at the Radio.'));
      assert.equal(look.length, 2);
      seen.add(look[1]);
    }
    assert.deepEqual([heard.size, seen.size], [IDS.length, IDS.length]);
    // Straight to one of them.
    const turn = does(core, 'Toma tunes the Radio "lofi".');
    assert.deepEqual([station(), turn.sentence, turn.moments], ['lofi', 'Toma tunes Radio "lofi".', ['Toma tunes Radio "lofi".']]);
    does(core, 'Toma tunes the Radio.');
    assert.equal(station(), IDS[0]);
    assert.equal(can(core.state(), 'Toma tunes the Radio "funk".').sentence, 'Toma tunes Radio "funk".');
    const none = core.do('Toma tunes the Radio "polka".');
    assert.deepEqual([none.ok, station(), none.moments], [false, IDS[0], []]);
    assert.match(none.why, /no station "polka"/);
    assert.equal(core.control('set', 'Radio has Station "polka".').ok, false);
    assert.equal(station(), IDS[0]);
    // Nothing of it stays behind as a fact, and it is found again.
    assert(!core.state().facts.some((fact) => fact.includes('tunes')));
    assert(core.control('set', 'Radio has Station "bossa".').ok);
    assert.equal(value(game({ lang, saved: JSON.parse(JSON.stringify(core.save())) }).state(), 'Radio', 'Station'), 'bossa');
    // Both hands full: said why, and nothing moves. From elsewhere it is out of reach.
    for (const thing of ['Sponge', 'Brush']) does(core, `Toma takes the ${thing}.`);
    assert.equal(can(core.state(), 'Toma tunes the Radio.'), null);
    const full = core.do('Toma tunes the Radio.');
    assert.deepEqual([full.ok, full.action, full.refusal !== '', station()], [false, 'Tuning', true, 'bossa']);
    does(core, 'Toma puts the Sponge on the Desk.');
    does(core, 'Toma goes to the Bed.');
    assert.deepEqual([core.do('Toma tunes the Radio.').ok, core.state().actions.some(({ name }) => name === 'Tuning')], [false, false]);
    assert(core.control('reset', 'scene').ok);
    assert.deepEqual([station(), is(core.state(), 'Radio is On')], [IDS[0], false]);
  }
  assert.equal(plain('Toma tunes the Radio "funk".'), 'Toma tunes Radio "funk".');
});

check('a story hears the dial, and has the radio at the station that it wants', () => {
  const core = game();
  assert(core.control('open', 'One { Dance is a Story, has Text "dance". Funky is a Beat of Dance, has Text "Find the funk" when { Radio is On. Radio has Station "funk". } Begin when { Toma tunes the Radio. } then { Dance is Begun. Radio has Station "rock". } }').ok);
  does(core, 'Toma tunes the Radio.');
  assert.deepEqual([core.state().act.phase, of(core, 'Station', 'Radio')], ['stage', 'rock']);
  does(core, 'Toma pokes the Radio.');
  does(core, 'Toma tunes the Radio "funk".');
  assert.equal(core.state().act.phase, 'epilogue');
});

check('a candy from the jar feeds him a little, with a free hand; the last one is the last one', () => {
  const core = game();
  const CANDY = 'Toma feeds Gotchii at the Jar.';
  const deed = can(core.state(), CANDY);
  assert.deepEqual([deed.name, deed.text], ['Giving A Candy', 'Give Gotchii a candy']);
  const turn = does(core, CANDY);
  assert.deepEqual([of(core, 'Hunger'), of(core, 'Candies', 'Jar'), is(core.state(), 'Gotchii is Fed')], [0.45, 11, true]);
  assert.deepEqual(told(turn), ['You fish a candy out of the jar. He takes it from your fingers, and it cracks on his one tooth.', 'He opens his mouth again: he wants more.']);
  // A full spoon in the other hand stays full, and is for the other sentence.
  for (const each of ['Toma takes the Spoon.', 'Toma dips the Spoon in the Bowl.', CANDY]) does(core, each);
  assert.deepEqual([of(core, 'Hunger'), is(core.state(), 'Spoon is Loaded')], [0.4, true]);
  does(core, 'Toma feeds Gotchii.');
  assert.deepEqual([of(core, 'Hunger'), of(core, 'Candies', 'Jar'), is(core.state(), 'Spoon is Loaded')], [0.2, 10, false]);
  does(core, 'Toma takes the Brush.');
  assert.match(core.do(CANDY).refusal, /^Your hand is full/);
  for (const each of ['Toma puts the Brush on the Desk.', 'Toma flips Gotchii.']) does(core, each);
  assert.match(core.do(CANDY).refusal, /^He is inside out/);
  does(core, 'Toma flips Gotchii.');
  core.control('set', 'Jar has Candies 1.');
  assert(told(does(core, CANDY)).includes('That was the last one.'));
  assert.equal(core.do(CANDY).refusal, 'The jar is empty.');
  assert.equal(can(core.state(), CANDY), null);
  assert(told(does(core, 'Toma looks at the Jar.')).includes('It is empty, but for a little sugar at the bottom.'));
  assert.equal(of(game({ saved: core.save() }), 'Candies', 'Jar'), 0);
  // The room as at the start: twelve again.
  core.control('reset', 'room');
  assert.deepEqual([of(core, 'Candies', 'Jar'), can(core.state(), CANDY)?.name], [12, 'Giving A Candy']);
  // It is carried too, and he is fed from it where it stands then.
  for (const each of ['Toma takes the Jar.', 'Toma goes to the Bed.', 'Toma puts the Jar on the Bed.', CANDY]) does(core, each);
  assert.deepEqual([of(core, 'Candies', 'Jar'), is(core.state(), 'Jar is on Bed')], [11, true]);
});

check('a story that waits for him to be fed hears the candy', () => {
  for (const when of ['Toma feeds Gotchii.', 'Gotchii is Fed.', 'Toma feeds Gotchii at the Jar.']) {
    const core = game();
    assert(core.control('open', `One { Snack is a Story, has Text "a snack". Eaten is a Beat of Snack, has Text "Feed him" when { ${when} } Begin when { Toma pokes Gotchii. } then { Snack is Begun. } }`).ok);
    does(core, 'Toma pokes Gotchii.');
    does(core, 'Toma feeds Gotchii at the Jar.');
    assert.deepEqual(core.state().act.beats.map(({ done }) => done), [true], when);
  }
});

check('typed: a candy, in both languages', () => {
  for (const [lang, all, says] of [['en', ['give gotchii a candy', 'give a candy', 'feed gotchii a candy', 'feed him candy'], /fish a candy/], ['fr', ['donner un bonbon à gotchii', 'donne un bonbon'], /pêches un bonbon/]]) {
    for (const typed of all) {
      const teller = createTeller(game({ lang }).play, { lang });
      teller.start();
      assert.match(teller.enter(typed).join(' '), says, typed);
    }
  }
});

console.log(`desk told: ${count} checks passed`);
