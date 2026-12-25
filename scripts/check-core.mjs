#!/usr/bin/env bun
/**
 * The game alone (docs/VIEWS.md parts 4 to 6 and 13): the state and the turns, both hands, time, controls, reports, the save, the helpers of read.js, a
 * whole story by sentences, and that nothing of it reaches three.js. No browser.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCore } from '../src/game/core.js';
import { CIRCLED, turnTo } from '../src/core/month.js';
import { CARE } from '../src/gotchii/careConfig.js';
import { LEGACY, legacyOf } from '../src/game/legacy.js';
import { conditionAsked, createCondition, LEVELS, STATES, STEPS } from '../src/game/condition.js';
import { cellsOf } from '../src/game/ink.js';
import { INKS } from '../src/util/inks.js';
import * as read from '../src/game/read.js';
import { STRINGS } from '../src/i18n/strings.js';
import { SHAPES } from '../src/body/first/index.js';
import { parse, sentence } from '../src/story/lang.js';
import { monthIn } from '../src/story/today.js';
import { WORLD } from '../src/story/world/index.js';
import { BEDTIME, reference, TODAY, VISITOR } from './lib/playthrough.mjs';
import { stories, world } from './lib/texts.mjs';

let count = 0;
function check(name, fn) {
  try {
    const note = fn();
    count += 1;
    console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
  } catch (err) {
    process.exitCode = 1;
    console.error(`FAIL  ${name}\n${err.stack}`);
  }
}
const root = fileURLToPath(new URL('..', import.meta.url));
const game = (options = {}) => createCore({ world, stories, today: TODAY, ...options });
const asJson = (value) => JSON.parse(JSON.stringify(value));

check('a new game: its state', () => {
  const core = game();
  const state = core.state();
  assert.deepEqual(asJson(state), state, 'plain JSON');
  assert.deepEqual([state.turn, state.lang, state.here, state.asked, state.hands], [0, 'en', 'Desk', null, { left: null, right: null }]);
  assert.deepEqual(state.time, { date: '2026-12-23', hour: 22, minute: 30, period: 'night', device: true });
  assert.deepEqual([state.act.phase, state.act.beats, state.lines], ['open', [], []]);
  assert.deepEqual(state.facts, [...state.facts].sort());
  for (const fact of ['Lamp is On.', 'Gotchii has Hunger 0.5.', 'Clock has Period "night".', 'Toma has Free Hands 2.', 'Desk Left is Mark of Desk.', 'Sponge belongs at Desk Left.']) assert(state.facts.includes(fact), fact);
  for (const fact of state.facts) {
    assert.equal(sentence(parse(fact).statements[0]), fact);
    assert.doesNotMatch(fact, /has (Text|Description|Words|Refusal|Telling|Ending) |is (Action|Line)\.|is Beat of| is not /);
  }
  assert.deepEqual(state.texts.Brush, { text: 'the brush', description: 'A flat wooden brush, a few bristles missing. Some of his hair is still in it.' });
  assert.equal(state.texts.Waiting, undefined);
  assert(state.actions.every(({ name, sentence: said, text }) => name && said && text));
  assert(state.actions.some(({ sentence: said }) => said === 'Toma waits.'));
  assert.throws(() => 'use strict' && state.facts.push('Lamp is Off.'), TypeError, 'nobody changes it');
  const spots = read.thingsAt(state, 'Desk');
  const marks = spots.map((thing) => read.markOf(state, thing));
  assert.deepEqual([spots.length, new Set(marks).size, marks.includes(null)], [11, 11, false], 'everything has a mark of its own');
  for (const place of ['Desk', 'Bed', 'Window', 'Mirror', 'Floor']) assert(read.marksOf(state, place).length >= 4, place);
});

check('a turn: what a view animates from', () => {
  const core = game();
  const heard = [];
  core.on((turn) => heard.push(turn));
  const taken = core.do('Toma takes the Sponge.', { hand: 'left', by: 'top' });
  assert.deepEqual([taken.turn, taken.kind, taken.by, taken.sentence, taken.hand, taken.ok, taken.action], [1, 'do', 'top', 'Toma takes Sponge.', 'left', true, 'Taking']);
  assert.deepEqual(taken.moments, ['Toma takes Sponge.', 'Toma grabs Sponge.']);
  assert(taken.changed.some(({ was, now }) => was === null && now === 'Left Hand holds Sponge.'));
  assert.deepEqual(taken.telling, [{ kind: 'told', text: 'You take the sponge.' }]);
  core.do('Toma dips the Sponge in the Basin.');
  const washed = core.do('Toma washes Gotchii.');
  assert.deepEqual([washed.hand, washed.by], ['left', null], 'the hand that holds the tool');
  assert(washed.changed.some(({ was, now }) => was === 'Gotchii has Dirt 0.6.' && now === 'Gotchii has Dirt 0.35.'));
  assert(washed.happened.includes(washed.action));
  const no = core.do('Toma brushes Gotchii.');
  assert.deepEqual([no.ok, no.changed, no.moments, no.refusal], [false, [], [], 'You need the brush in your hand.']);
  assert.deepEqual([core.do('Toma dances.').ok, core.do('What?').ok, core.do(undefined).ok], [false, false, false]);
  assert.equal(heard.length, 7, 'refused turns too');
  assert.deepEqual(heard.map(({ turn }) => turn), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(heard[2], washed);
  assert.equal(washed.state.turn, 3);
});

check('listeners: in order, whatever they do', () => {
  const core = game();
  const order = [];
  const said = console.error;
  console.error = () => {};
  try {
    core.on(({ action }) => action === 'Taking' && core.do('Toma strokes Gotchii.'));
    core.on(() => {
      throw new Error('a view that fails');
    });
    const off = core.on(({ turn }) => order.push(turn));
    core.do('Toma takes the Sponge.');
    assert.deepEqual(order, [1, 2]);
    off();
    core.do('Toma strokes Gotchii.');
    assert.deepEqual(order, [1, 2]);
  } finally {
    console.error = said;
  }
});

check('two hands, one when the world says so', () => {
  const core = game();
  assert.equal(core.do('Toma takes the Sponge.').hand, 'right');
  assert.equal(core.do('Toma takes the Brush.').hand, 'left', 'the other one when the right is full');
  assert.deepEqual(core.state().hands, { left: 'Brush', right: 'Sponge' });
  const full = core.do('Toma takes the Spoon.');
  assert.deepEqual([full.ok, full.refusal], [false, 'Your hand is full. Put down what you hold first.']);
  assert(!read.can(core.state(), 'Toma strokes the Gotchii.'));
  assert.equal(core.do('Toma puts the Sponge on the Desk.').hand, 'right');
  assert.deepEqual(core.state().hands, { left: 'Brush', right: null });
  assert.equal(core.do('Toma takes the Towel.', { hand: 'left' }).ok, false, 'that hand is full');
  assert.equal(core.do('Toma strokes Gotchii.').hand, 'right');
  assert(core.state().facts.includes('Toma has Free Hands 1.'));
  const one = game({ hands: 1 });
  one.do('Toma takes the Sponge.');
  assert.equal(one.do('Toma takes the Brush.').ok, false);
});

check('what can be done can be done', () => {
  const tried = new Set();
  for (const before of [[], ['Toma takes the Sponge.'], ['Toma takes the Sponge.', 'Toma dips the Sponge in the Basin.', 'Toma takes the Brush.'], ['Toma flips Gotchii.'], ['Toma takes the Spoon.', 'Toma dips the Spoon in the Bowl.', 'Toma pokes the Lamp.']]) {
    const start = game();
    for (const step of before) assert(start.do(step).ok, step);
    const saved = start.save();
    for (const { sentence: said, name } of start.state().actions) {
      const answer = game({ saved }).do(said);
      assert(answer.ok, `${said} ${answer.why}`);
      assert.equal(answer.action, name);
      tried.add(said);
    }
  }
  return `${tried.size} sentences`;
});

check('waiting: the clock, what is told', () => {
  const core = game();
  const dawn = core.do('Toma waits.');
  assert.deepEqual([dawn.action, dawn.moments], ['Waiting', ['Period ends.', 'Day ends.', 'Toma waits.']]);
  assert.deepEqual([core.state().time.date, core.state().time.period], ['2026-12-24', 'dawn']);
  assert.deepEqual(dawn.telling.map(({ text }) => text), ['You wait a few hours.', 'The window turns grey. It is dawn.']);
  const seen = ['dawn'];
  while (seen.length < 7) {
    core.do('Toma waits.');
    seen.push(core.state().time.period);
  }
  assert.deepEqual(seen, ['dawn', 'morning', 'noon', 'afternoon', 'dusk', 'evening', 'night']);
  assert.equal(core.state().time.date, '2026-12-24');
});

check('the pulse: time by itself', () => {
  const core = game();
  const one = core.control('pulse', 15);
  assert.deepEqual([one.ok, one.kind, one.sentence, one.telling, one.moments], [true, 'control', 'pulse', [], ['Moment passes.']]);
  assert.equal(core.state().time.minute, 30);
  for (let i = 0; i < 3; i++) core.control('pulse', 15);
  assert.equal(core.state().time.minute, 31, 'the seconds add up');
  core.control('pulse', 90 * 60);
  assert.deepEqual([core.state().time.date, core.state().time.hour, core.state().time.minute], ['2026-12-24', 0, 1]);
  assert.equal(core.control('pulse').ok, false);
  core.control('open', 'visitor');
  const still = core.control('pulse', 15);
  assert.deepEqual([still.ok, still.changed], [false, []]);
});

/** Hunger, dirt, tangle and fatigue; and how wet he is. */
const FOUR = ['Hunger', 'Dirt', 'Tangle', 'Fatigue'];
const numbersOf = (core, names = FOUR) => names.map((what) => read.value(core.state(), 'Gotchii', what));

// The one place for it: he gets worse by what happens to him, never by time (docs/DESIGN.md, 2026-12-24).
check('time makes him no worse: an hour of pulses, five periods, a day of the calendar, days away and the end of an act', () => {
  const core = game();
  const born = numbersOf(core);
  assert.deepEqual(born, [0.5, 0.6, 0.6, 0.3]);
  for (let i = 0; i < 240; i++) core.control('pulse', 15);
  assert.deepEqual(numbersOf(core), born, 'an hour of pulses');
  for (let i = 0; i < 5; i++) assert(core.do('Toma waits.').ok);
  assert.deepEqual(numbersOf(core), born, 'five periods');
  assert(core.do(turnTo('2027-01-20')).ok && core.control('set', 'Clock has Hour 9.').ok);
  assert.deepEqual(numbersOf(core), born, 'a day and an hour that were chosen');
  const later = game({ saved: core.save(), today: new Date('2027-03-01T08:00:00') });
  later.control('pulse', 30);
  assert.deepEqual(numbersOf(later), born, 'weeks away');
  // An act, from its line to its end, with nothing in it that is done to him.
  core.control('open', 'One { Poke Him is a Story. Poked is a Beat of Poke Him when { Toma pokes Gotchii. } Begin is a Line, has Text "Go" then { Poke Him is Begun. } }');
  for (const said of ['Toma says Begin.', 'Toma pokes Gotchii.', 'Toma ends the Act.']) assert(core.do(said).ok, said);
  assert.deepEqual(numbersOf(core), born, 'the end of an act');
  core.control('close');
  // Inside out neither, but for his rest.
  core.control('set', 'Gotchii is Inside Out.');
  for (let i = 0; i < 40; i++) core.control('pulse', 15);
  assert.deepEqual(numbersOf(core), [...born.slice(0, 3), 0]);
});

check('a game that was saved while time still made him worse opens as it is, and stays so', () => {
  const saved = JSON.parse(JSON.stringify(game().save()));
  saved.session += 'Gotchii has Hunger 0.9.\nGotchii has Dirt 0.91.\nGotchii has Tangle 0.88.\nGotchii has Fatigue 0.61.\n';
  saved.rules.push(...['Getting Hungry', 'Getting Dirty', 'Getting Tangled', 'Getting Tired', 'Ageing', 'Ageing Inside Out'].map((name) => ({ name, count: 5, was: false })));
  const core = game({ saved });
  assert.deepEqual(numbersOf(core), [0.9, 0.91, 0.88, 0.61]);
  for (let i = 0; i < 8; i++) core.control('pulse', 15);
  assert(core.do('Toma waits.').ok);
  assert.deepEqual(numbersOf(core), [0.9, 0.91, 0.88, 0.61]);
});

check('his condition is set and read (game/condition.js): four steps, each state by itself, bald, inside out, under a story, saved; a beat that is reached stays reached', () => {
  const core = game();
  const link = { get state() { return core.state(); }, control: (name, arg) => core.control(name, arg) };
  const condition = createCondition(link);
  const levels = () => Object.values(condition.now().levels).join(' ');
  assert.deepEqual([condition.now().step, levels()], [null, 'some some some some'], 'a new game is at no step');
  const read4 = [];
  for (const id of Object.keys(STEPS)) {
    assert(condition.step(id).ok);
    assert.deepEqual([condition.now().step, numbersOf(core)], [id, Object.values(STEPS[id])]);
    read4.push(levels());
  }
  assert.deepEqual(read4, ['none none none none', 'some some some some', 'some lot lot some', 'lot lot lot lot']);
  for (const [i, what] of STATES.entries()) for (const id of Object.keys(LEVELS)) {
    const before = numbersOf(core);
    condition.level(what, id);
    assert.deepEqual([numbersOf(core), condition.now().levels[what]], [before.with(i, LEVELS[id]), id]);
  }
  condition.level('dirt', 'none');
  assert.equal(condition.now().step, null);
  // Nothing moves it but what happens to him, and it is saved.
  for (let i = 0; i < 40; i++) core.control('pulse', 15);
  assert.equal(levels(), 'lot none lot lot');
  assert.deepEqual(numbersOf(game({ saved: core.save() })), [1, 0, 1, 1]);
  core.control('hair', { patches: [] });
  condition.step('bad');
  assert.deepEqual([condition.now(), numbersOf(core)], [{ step: 'bad', levels: { hunger: 'lot', dirt: 'lot', tangle: 'none', fatigue: 'lot' }, isBald: true }, [1, 1, 0, 1]]);
  core.control('reset', 'gotchii');
  core.control('set', 'Gotchii is Inside Out.');
  condition.step('neglected');
  assert.equal(condition.now().step, 'neglected');
  core.control('pulse', 15);
  assert.equal(condition.now().levels.fatigue, 'some', 'inside out he rests');

  for (const [name, begin, done] of [['visitor', 'Toma says You Smell.', 'Supper'], ['bedtime', null, null]]) {
    const told = game();
    const its = createCondition({ get state() { return told.state(); }, control: (what, arg) => told.control(what, arg) });
    assert(told.control('open', name).ok);
    if (begin) assert(told.do(begin).ok);
    for (const id of Object.keys(STEPS)) assert(its.step(id).ok && its.now().step === id, `${name}: ${id}`);
    if (!done) continue;
    const isDone = () => told.state().act.beats.filter((beat) => beat.done).map((beat) => beat.name);
    its.step('well');
    const reached = isDone();
    its.step('bad');
    assert.deepEqual(isDone(), reached);
    for (const said of ['Toma takes the Bowl.', 'Toma takes the Spoon.', 'Toma dips the Spoon in the Bowl.', 'Toma feeds Gotchii.', 'Toma dips the Spoon in the Bowl.', 'Toma feeds Gotchii.']) told.do(said);
    its.step('well');
    const fed = isDone();
    its.step('bad');
    assert.deepEqual([isDone(), told.state().act.phase], [fed, 'stage']);
    return `visitor: ${JSON.stringify([reached, fed])}`;
  }
  return undefined;
});

check('`condition=` in the address: a step, states of their own, or a step and what differs', () => {
  assert.deepEqual(conditionAsked(['bad']), { numbers: STEPS.bad, unknown: [] });
  assert.deepEqual(conditionAsked(['bad', 'dirt:none', 'hunger:some']), { numbers: { ...STEPS.bad, dirt: 0, hunger: 0.5 }, unknown: [] });
  assert.deepEqual(conditionAsked(['toString', 'dirt:toString', 'dirt', 'nose:lot']), { numbers: {}, unknown: ['toString', 'dirt:toString', 'dirt', 'nose:lot'] });
});

check('what time does do: a wet skin dries and inside out he rests, as fast as careConfig.js says, whatever the length of a pulse', () => {
  const { insideOut, wet } = CARE;
  const PULSES = { 'by fifteen seconds': Array(3).fill(15), 'a little early, a little late': [14.98, 15.02, 15], 'second by second': Array(45).fill(1) };
  for (const [name, all] of Object.entries(PULSES)) {
    const core = game();
    core.control('set', 'Gotchii is Inside Out.');
    core.control('set', 'Gotchii has Fatigue 1, has Wetness 1.');
    assert.equal(all.flatMap((seconds) => core.control('pulse', seconds).moments).length, 3, name);
    const [fatigue, wetness] = numbersOf(core, ['Fatigue', 'Wetness']);
    assert(Math.abs(fatigue - (1 - insideOut.recovery * 45)) < 0.0051 && Math.abs(wetness - (1 - wet.drying * 45)) < 0.0051, `${name}: ${fatigue}, ${wetness}`);
  }
});

check('the clock: never behind the device\'s by a pulse, on from where a story left it, and whether it is the device\'s own', () => {
  const { now } = Date;
  let gone = 0;
  Date.now = () => now() + gone * 1000;
  try {
    const at = ({ hour, minute, device }) => [hour, minute, device];
    const core = game();
    // An hour in which nobody looked: the clock is right again, and he is a moment older.
    gone = 3600;
    const turn = core.control('pulse', 15);
    assert.deepEqual([at(core.state().time), turn.moments.length], [[23, 30, true], 1]);
    gone += 1200;
    assert.deepEqual([core.control('pulse', 0).moments, at(core.state().time)], [[], [23, 50, true]]);
    core.do('Toma waits.');
    const [hour, minute] = at(core.state().time);
    assert.deepEqual([hour, minute, core.state().time.device], [6, 10, false]);
    gone += 600;
    core.control('pulse', 15);
    assert.deepEqual(at(core.state().time), [6, 20, false]);
    // A story holds it, for as long as it takes; without it time goes on from there, after a reload too.
    core.control('open', 'visitor');
    const held = at(core.state().time);
    gone += 7200;
    assert.deepEqual([at(core.state().time), held[2]], [held, false]);
    core.control('close');
    const left = core.state().time;
    gone += 60;
    core.control('pulse', 15);
    const { hour: h, minute: m } = core.state().time;
    assert.equal(h * 60 + m, left.hour * 60 + left.minute + 1);
    const again = game({ saved: core.save(), today: new Date(TODAY.getTime() + gone * 1000) }).state().time;
    assert.deepEqual([again.hour, again.minute], [h, m]);
    core.control('reset', 'scene');
    assert.equal(core.state().time.device, true);
  } finally {
    Date.now = now;
  }
});

check('a story from its line to its end, by sentences', () => {
  for (const lang of ['en', 'fr']) {
    const states = reference(VISITOR, { lang });
    assert.equal(states.length, VISITOR.steps.length + 1);
    const end = states.at(-1);
    assert.deepEqual([states[0].act.phase, states[1].act.phase, states.at(-2).act.phase, end.act.phase], ['open', 'stage', 'epilogue', 'open']);
    assert.deepEqual(states.at(-2).act.beats.map(({ done }) => done), [true, true, true]);
    assert.deepEqual([end.time.period, end.time.date, end.hands], ['dawn', '2026-12-24', { left: null, right: null }]);
    assert.equal(end.lang, lang);
  }
  const [en, fr] = ['en', 'fr'].map((lang) => reference(VISITOR, { lang }).map(({ facts }) => facts));
  assert.deepEqual(en, fr, 'the language changes no fact');
});

check('he is put to bed, from the line to the end of the act; and what undoes it', () => {
  const [en, fr] = ['en', 'fr'].map((lang) => reference(BEDTIME, { lang }));
  assert.deepEqual(en.map(({ facts }) => facts), fr.map(({ facts }) => facts), 'the language changes no fact');
  const [before, end] = [en.at(-2), en.at(-1)];
  assert.deepEqual([before.here, before.act.phase, before.act.beats.map(({ done }) => done), before.hands], ['Bed', 'epilogue', [true, true, true], { left: null, right: null }]);
  for (const fact of ['Blanket is on Gotchii', 'Blanket is on Bed', 'Gotchii is Tucked In']) assert(read.is(before, fact), fact);
  assert(read.is(end, 'Tuck Him In is Played') && end.act.phase === 'open');
  const core = game();
  const so = () => ['Blanket is on Gotchii', 'Gotchii is Tucked In'].map((fact) => read.is(core.state(), fact));
  const tuck = () => ['Toma puts the Blanket on Gotchii.', 'Toma tucks the Blanket at the Left.', 'Toma tucks the Blanket at the Right.'].forEach((step) => assert(core.do(step).ok, step));
  core.do('Toma goes to the Bed.');
  assert.match(core.do('Toma tucks the Blanket at the Left.').refusal, /around him first/);
  core.do('Toma takes the Blanket.');
  tuck();
  assert.deepEqual([so(), core.do('Toma tucks the Blanket at the Right.').refusal], [[true, true], 'That end is tucked in already.']);
  // Time does him good there: he tires more slowly than it goes by.
  const tired = read.value(core.state(), 'Gotchii', 'Fatigue');
  core.control('pulse', 60);
  assert(read.value(core.state(), 'Gotchii', 'Fatigue') < tired);
  // Lifted out in the 3D the ends come loose, and it stays around him.
  core.control('set', 'Toma holds Gotchii.');
  core.control('set', 'Toma does not hold Gotchii.');
  assert.deepEqual([so(), read.is(core.state(), 'Left End is Tucked')], [[true, false], false]);
  core.do('Toma takes the Blanket.');
  tuck();
  core.do('Toma flips Gotchii.');
  assert.deepEqual([so(), read.where(core.state(), 'Blanket')], [[false, false], { spot: 'Bed' }], 'it slides off him as he turns');
  core.do('Toma takes the Blanket.');
  assert.match(core.do('Toma puts the Blanket on Gotchii.').telling[0].text, /over all of him/);
  assert.match(core.do('Toma tucks the Blanket at the Left.').refusal, /inside out/);
  core.do('Toma flips Gotchii.');
  core.do('Toma takes the Blanket.');
  core.do('Toma goes to the Window.');
  tuck();
  assert.deepEqual([so(), read.where(core.state(), 'Blanket')], [[true, true], { spot: 'Window' }]);
  assert.equal(core.do('Toma goes to the Desk.').telling.at(-1).text, 'The blanket stays where he sat.');
  assert.deepEqual([so(), read.where(core.state(), 'Blanket')], [[false, false], { spot: 'Window' }]);
  for (const wrong of ['Gotchii is Tucked In.', 'Toma holds Blanket.', 'Nightstand Lamp is On.', 'Toma pokes Nightstand Lamp.']) assert.equal(core.report([wrong]).ok, false, wrong);
  // The lamp on the nightstand: within reach from the bed only.
  assert.match(core.do('Toma pokes the Nightstand Lamp.').refusal, /cannot get to/);
  core.do('Toma goes to the Bed.');
  assert(core.do('Toma pokes the Nightstand Lamp.').ok && read.is(core.state(), 'Nightstand Lamp is Off') && read.is(core.state(), 'Lamp is On'));
  core.control('reset', 'scene');
  assert.deepEqual([read.is(core.state(), 'Nightstand Lamp is On'), read.where(core.state(), 'Blanket')], [true, { spot: 'Bed' }]);
});

check('the pillow, the bottle, the rabbit, the music box and the flashlight', () => {
  const core = game();
  const is = (...facts) => facts.map((fact) => read.is(core.state(), fact));
  const go = (...steps) => steps.forEach((step) => ((done) => assert(done.ok, `${step} ${done.refusal}`))(core.do(step)));
  assert.match(core.do('Toma winds the Musicbox.').refusal, /cannot get to/);
  go('Toma goes to the Bed.');
  assert.match(core.do('Toma puts the Bottle at Gotchii.').refusal, /in your hand/);
  go('Toma takes the Bottle.', 'Toma puts the Bottle at Gotchii.', 'Toma takes the Rabbit.', 'Toma puts the Rabbit at Gotchii.');
  assert.deepEqual([is('Bottle is at Gotchii', 'Rabbit is at Gotchii', 'Gotchii is Warm'), read.where(core.state(), 'Bottle')], [[true, true, true], { spot: 'Bed' }]);
  go('Toma takes the Bottle.');
  assert.deepEqual(is('Bottle is at Gotchii', 'Gotchii is Warm', 'Rabbit is at Gotchii'), [false, false, true]);
  go('Toma puts the Bottle at Gotchii.', 'Toma puts Gotchii on the Pillow.');
  assert.deepEqual([is('Gotchii is on Pillow'), read.where(core.state(), 'Gotchii')], [[true], { spot: 'Bed' }]);
  assert.equal(core.do('Toma puts Gotchii on the Pillow.').ok, false, 'he is on it');
  // Taken along, he leaves all of it.
  go('Toma goes to the Desk.');
  assert.deepEqual([is('Bottle is at Gotchii', 'Rabbit is at Gotchii', 'Gotchii is Warm', 'Gotchii is on Pillow'), read.where(core.state(), 'Gotchii'), read.where(core.state(), 'Rabbit')], [[false, false, false, false], { spot: 'Desk' }, { spot: 'Bed' }]);
  go('Toma goes to the Bed.', 'Toma puts Gotchii on the Pillow.', 'Toma lifts Gotchii.');
  assert.deepEqual(is('Gotchii is on Pillow', 'Gotchii is on Bed'), [false, true]);
  go('Toma puts Gotchii on the Pillow.');
  core.control('reset', 'gotchii');
  assert.deepEqual(is('Gotchii is on Pillow'), [false]);
  // Wound, it plays while Toma does three more things, and rests him with each.
  assert.match(core.do('Toma pokes the Musicbox.').refusal, /Wind it first/);
  core.control('set', 'Gotchii has Fatigue 0.5.');
  go('Toma winds the Musicbox.', 'Toma strokes Gotchii.', 'Toma pokes the Musicbox.');
  assert.deepEqual(is('Musicbox is On', 'Musicbox is Wound'), [false, true]);
  const stopped = read.value(core.state(), 'Gotchii', 'Fatigue');
  assert(stopped < 0.5);
  go('Toma strokes Gotchii.');
  assert.equal(read.value(core.state(), 'Gotchii', 'Fatigue'), stopped, 'stopped, it does nothing');
  go('Toma pokes the Musicbox.');
  assert.deepEqual(is('Musicbox is On'), [true]);
  assert.match(core.do('Toma strokes Gotchii.').telling.at(-1).text, /stops before its last note/);
  assert.deepEqual(is('Musicbox is On', 'Musicbox is Wound'), [false, false]);
  // The flashlight has its switch in the hand.
  assert.match(core.do('Toma pokes the Flashlight.').refusal, /in your hand first/);
  go('Toma takes the Flashlight.', 'Toma pokes the Flashlight.');
  assert.deepEqual(is('Flashlight is On'), [true]);
  go('Toma pokes the Flashlight.');
  assert.deepEqual(is('Flashlight is On'), [false]);
  for (const wrong of ['Bottle is at Gotchii.', 'Musicbox is On.', 'Flashlight is On.', 'Toma pokes Flashlight.', 'Toma winds Musicbox.']) assert.equal(core.report([wrong]).ok, false, wrong);
});

check('every choice of its lines', () => {
  let ends = 0;
  const from = (saved) => {
    const { lines, act } = game({ saved }).state();
    if (act.phase === 'epilogue') {
      const core = game({ saved });
      const { ok, moments } = core.do('Toma ends the Act.');
      assert(ok);
      assert.deepEqual(moments.slice(0, 3), ['Act ends.', 'Period ends.', 'Day ends.']);
      ends += 1;
    }
    if (act.phase === 'stage') {
      const core = game({ saved });
      for (const step of VISITOR.steps.filter((each) => !/says|ends/.test(each))) core.do(step);
      from(core.save());
    }
    for (const { name } of lines) {
      const core = game({ saved });
      assert(core.do(`Toma says ${name}.`).ok, name);
      from(core.save());
    }
  };
  const start = game();
  start.control('open', 'visitor');
  from(start.save());
  assert(ends >= 4, String(ends));
  return `${ends} ends`;
});

check('the stage: waiting, giving up, and what cannot be done', () => {
  const core = game();
  core.control('open', 'visitor');
  assert.equal(core.do('Toma ends the Act.').ok, false);
  assert.equal(core.do('Toma gives up.').ok, false);
  core.do('Toma says You Smell.');
  const wait = core.do('Toma waits.');
  assert.deepEqual([wait.ok, wait.refusal, wait.changed], [false, 'Not now. The clock stands still until the story is over.', []]);
  assert(read.can(core.state(), 'Toma gives up.'));
  const given = core.do('Toma gives up.');
  assert.deepEqual([given.ok, given.telling.map(({ text }) => text), core.state().act.phase], [true, ['You leave the story there.'], 'open']);
});

check('going: a story asks, Toma goes or stays', () => {
  const core = game();
  const asks = 'Come is a Story. Come Along is a Line, has Text "Come." when { Toma is at the Desk. } then { Come is Begun. Toma is at the Bed. }';
  assert(core.control('open', asks).ok);
  const said = core.do('Toma says Come Along.');
  assert.deepEqual([said.state.asked, said.state.here], ['Bed', 'Desk'], 'it only asks');
  assert.deepEqual(said.telling.filter(({ kind }) => kind === 'asked'), [{ kind: 'asked', name: 'Bed', text: 'the bed' }]);
  assert(read.can(core.state(), 'Toma stays.'));
  const saved = core.save();
  assert.deepEqual([core.do('Toma stays.').ok, core.state().asked, core.state().here], [true, null, 'Desk']);
  assert.equal(core.do('Toma stays.').ok, false);
  const again = game({ saved });
  assert.equal(again.state().asked, 'Bed');
  again.do('Toma goes to the Bed.');
  assert.deepEqual([again.state().here, again.state().asked], ['Bed', null]);
  assert(read.thingsAt(again.state(), 'Bed').includes('Gotchii'), 'he comes along');
  // Another place than the one that was asked for answers it too.
  core.control('back', 'line');
  core.do('Toma says Come Along.');
  assert.deepEqual([core.state().asked, core.do('Toma goes to the Window.').state.asked, core.state().here], ['Bed', null, 'Window']);
  // Nobody goes to a place of a story that no Action goes to.
  const nowhere = game();
  nowhere.control('open', 'Attic is a Place. Up is a Line, has Text "Up." when { Toma is at the Desk. } then { Toma is at the Attic. }');
  const trouble = nowhere.do('Toma says Up.');
  assert.deepEqual([nowhere.state().asked, nowhere.state().here], [null, 'Desk']);
  assert.match(trouble.telling.find(({ kind }) => kind === 'trouble').text, /no place called `Attic` that Toma can go to/);
});

const PLACES = ['Desk', 'Bed', 'Window', 'Mirror', 'Floor'];
check('from every place to every other: by one sentence, he comes along, what he sees is told', () => {
  for (const lang of ['en', 'fr']) {
    const core = game({ lang });
    const ways = () => core.state().actions.filter(({ sentence: said }) => said.startsWith('Toma goes to')).map(({ sentence: said }) => said.slice(13, -1)).sort();
    for (const from of PLACES) {
      for (const to of PLACES.filter((each) => each !== from)) {
        if (core.state().here !== from) core.do(`Toma goes to the ${from}.`);
        assert.deepEqual(ways(), PLACES.filter((each) => each !== from).sort());
        const { ok, state, telling, moments, action } = core.do(`Toma goes to the ${to}.`);
        assert.deepEqual([ok, action, state.here, moments, read.where(state, 'Gotchii'), read.markOf(state, 'Gotchii')], [true, `Going To The ${to}`, to, [`Toma goes to ${to}.`], { spot: to }, `${to} Middle`]);
        assert.deepEqual(telling.map(({ kind }) => kind), ['told', 'place']);
        assert.equal(telling[1].text, state.texts[to].description);
        assert(telling[1].things.includes('Gotchii'));
        const again = core.do(`Toma goes to the ${to}.`);
        assert.deepEqual([again.ok, again.refusal, again.changed], [false, lang === 'en' ? 'You are there already.' : 'Tu y es déjà.', []]);
      }
    }
    assert.equal(core.do('Toma goes to the Window.').telling[1].name, lang === 'en' ? 'the windowsill' : 'le rebord de la fenêtre');
  }
  // Wherever a story has him, he is with Toma.
  const core = game();
  assert(core.control('tell', 'Gotchii is on the Floor.').ok);
  assert.deepEqual(read.where(core.state(), 'Gotchii'), { spot: 'Desk' });
});

check('what is in the hands comes along and is put down there; what lies at another place is out of reach', () => {
  const core = game();
  for (const step of ['Toma takes the Sponge.', 'Toma dips the Sponge in the Basin.', 'Toma takes the Brush.', 'Toma goes to the Bed.', 'Toma washes Gotchii.']) assert(core.do(step).ok, step);
  assert.deepEqual(core.state().hands, { left: 'Brush', right: 'Sponge' });
  const put = core.do('Toma puts the Brush on the Bed.');
  assert.deepEqual([put.ok, put.hand, put.moments], [true, 'left', ['Toma puts Brush on Bed.', 'Toma releases Brush.', 'Brush lands.']]);
  assert.deepEqual([read.where(core.state(), 'Brush'), read.markOf(core.state(), 'Brush')], [{ spot: 'Bed' }, 'Bed Spare One']);
  for (const [said, far] of [['Toma puts the Sponge on the Desk.', 'the desk'], ['Toma takes the Towel.', 'the towel'], ['Toma dips the Sponge in the Basin.', 'the basin'], ['Toma pokes the Lamp.', 'the lamp'], ['Toma looks at the Bowl.', 'the bowl']]) {
    const { ok, refusal, changed, action } = core.do(said);
    assert.deepEqual([ok, refusal, changed], [false, `You cannot get to ${far} from here.`, []], said);
    assert(action, said);
    assert.equal(read.can(core.state(), said), null, said);
  }
  assert(core.do('Toma looks at the Window.').ok, 'a place can be seen from anywhere');
  core.do('Toma goes to the Desk.');
  assert.match(core.do('Toma takes the Brush.').refusal, /the brush/);
  core.do('Toma goes to the Bed.');
  const taken = core.do('Toma takes the Brush.');
  assert.deepEqual([taken.ok, taken.changed.some(({ was, now }) => was === 'Brush is on Bed.' && now === null), read.where(core.state(), 'Brush')], [true, true, { hand: 'left' }], 'in a hand it lies nowhere');
  // The same in the saved game.
  assert.deepEqual(asJson(game({ saved: asJson(core.save()) }).state().facts), asJson(core.state().facts));
  // A story can put something somewhere, and shut a way.
  core.control('open', 'Letter is on the Floor, has Text "the letter", has Description "Folded twice." Going To The Floor is Off, has Refusal "Not while they are at the door."');
  assert.equal(core.do('Toma looks at the Letter.').refusal, 'You cannot get to the letter from here.');
  assert.deepEqual([core.do('Toma goes to the Floor.').refusal, core.state().here], ['Not while they are at the door.', 'Bed']);
  assert.equal(read.can(core.state(), 'Toma goes to the Floor.'), null);
});

check('starting over: without a story where he is, with one where it began', () => {
  const core = game();
  core.do('Toma takes the Sponge.');
  core.do('Toma goes to the Bed.');
  const plain = core.control('reset', 'scene').state;
  assert.deepEqual([plain.here, plain.hands.right, read.where(plain, 'Gotchii'), read.where(plain, 'Sponge')], ['Bed', null, { spot: 'Bed' }, { spot: 'Desk' }]);
  core.do('Toma goes to the Desk.');
  core.control('open', 'bedtime');
  core.do('Toma says Good Night.');
  core.do('Toma pokes the Lamp.');
  core.do('Toma goes to the Bed.');
  assert.deepEqual(core.state().act.beats.map(({ done }) => done), [true, true, false]);
  const { here, lines } = core.control('reset', 'scene').state;
  assert.deepEqual([here, lines.map(({ name }) => name)], ['Desk', ['Good Night']]);
});

check('the calendar: today, the day that is circled now or next, in both languages, from the desk alone', () => {
  const on = (date, lang) => game({ lang, today: new Date(`${date}T12:00:00`) });
  const told = (core) => core.do('Toma looks at the Calendar.').telling.map(({ text }) => text).slice(1);
  const said = {
    en: {
      '2026-12-23': ['Today is Wednesday, December 23.', 'The next day with a circle is Friday, December 25.', 'Beside it, in pen: “His bath”.'],
      '2026-12-25': ['Today is Friday, December 25.', 'The day is circled. Beside it, in pen: “His bath”.'],
      '2026-12-26': ['Today is Saturday, December 26.', 'The next day with a circle is Saturday, January 2.', 'Beside it, in pen: “Rent”.'],
    },
    fr: {
      '2027-01-01': ["Aujourd'hui, c'est le vendredi 1er janvier.", 'Le prochain jour encerclé est le samedi 2 janvier.', 'À côté, au stylo\u00a0: «\u00a0Loyer\u00a0».'],
      '2027-02-11': ["Aujourd'hui, c'est le jeudi 11 février.", 'Ce jour-là est encerclé. À côté, au stylo\u00a0: «\u00a0Maman\u00a0: nuit\u00a0».'],
    },
  };
  for (const [lang, days] of Object.entries(said)) for (const [date, words] of Object.entries(days)) assert.deepEqual(told(on(date, lang)), words);
  // Every circled day of the one list, on its day.
  for (const [day, name] of Object.entries(CIRCLED)) for (const lang of ['en', 'fr']) {
    const core = on(`2026-10-${day.padStart(2, '0')}`, lang);
    assert(read.is(core.state(), 'Today is Circled'));
    assert(told(core)[1].includes(STRINGS[lang][`calendar.${name}`]), `${lang} ${day}`);
  }
  // It goes by the Clock, whoever sets it, and the words by the language.
  const core = on('2026-12-23', 'en');
  for (let i = 0; i < 8 && core.state().time.date === '2026-12-23'; i++) assert(core.do('Toma waits.').ok);
  assert.equal(told(core)[0], 'Today is Thursday, December 24.');
  core.control('set', 'Clock has Date "2027-08-01".');
  core.control('lang', 'fr');
  assert.deepEqual([told(core)[0], core.state().texts.Today.text], ["Aujourd'hui, c'est le dimanche 1er août.", 'dimanche 1er août']);
  assert.equal(core.do('Toma takes the Calendar.').refusal, 'Le calendrier reste sur son clou.');
  assert(core.state().facts.includes('Calendar is at Desk.'));
  assert(!core.state().facts.some((fact) => /tells of|vendredi|août/.test(fact)), 'neither a rule nor words are facts');
  core.do('Toma goes to the Bed.');
  assert.equal(core.do('Toma looks at the Calendar.').refusal, "D'ici, tu ne peux pas atteindre le calendrier.");
  // A story has it too: what a blank stands for, and what day it is.
  const own = on('2026-12-25', 'en');
  assert(own.control('open', 'Letter is on the Desk, has Text "the letter". Found tells of the Letter, has Telling "Under it lies …." when { Toma looks at the Calendar. Today is Circled. }').ok);
  assert.equal(told(own).at(-1), 'Under it lies the letter.');
  assert.equal(own.control('tell', 'Today has Text "a good day".').ok, false, 'the day is the clock’s');
});

check('the calendar turned to a day: the date and nothing else, one entry for every day, no period nor needs of the days between, and back', () => {
  const core = game();
  const entry = () => core.state().actions.filter(({ day }) => day);
  assert.deepEqual(entry(), [{ name: 'Turning The Calendar', sentence: turnTo('2026-12-25'), object: null, with: null, text: 'Turn the calendar to Friday, December 25', day: 'Turn the calendar to …' }]);
  assert.deepEqual(read.actionsOn(core.state(), 'Calendar').map(({ sentence: said }) => said), ['Toma looks at Calendar.', turnTo('2026-12-25')]);
  assert.deepEqual([read.can(core.state(), 'Toma turns the Calendar "2027-02-01".')].map(({ sentence: said, text }) => [said, text])[0], [turnTo('2027-02-01'), 'Turn the calendar to Monday, February 1']);
  const rest = (state) => state.facts.filter((fact) => !/^(Clock has Date|Today is Circled|Geranium is (Thirsty|Flowering))/.test(fact));
  const before = core.state();
  for (const id of ['2026-12-31', '2027-06-02', '2026-12-23', '2024-02-29', '2026-12-23']) {
    const turn = core.do(`Toma turns the Calendar "${id}".`);
    assert.deepEqual([turn.ok, turn.action, turn.hand, turn.sentence, turn.moments], [true, 'Turning The Calendar', null, turnTo(id), [turnTo(id)]]);
    assert(turn.happened.every((name) => name.startsWith('Calendar Turned')), turn.happened.join());
    assert.equal(turn.state.time.date, id);
    assert.deepEqual(rest(turn.state), rest(before), id);
    assert.deepEqual([turn.state.time.hour, turn.state.time.minute, turn.state.time.period], [22, 30, 'night']);
  }
  assert(core.state().time.device, 'on the device’s own day again, it is the device’s time');
  assert.deepEqual(core.do(turnTo('2026-12-25')).telling.map(({ text }) => text), ['You turn the calendar. It is Friday, December 25 now.', 'The day is circled. Beside it, in pen: “His bath”.']);
  assert.equal(entry()[0].sentence, turnTo('2027-01-02'), 'the next circle, not this one');
  // Time runs on from there, and only the moment that passes ages him.
  const twin = game();
  for (const one of [core, twin]) one.control('pulse', 15);
  assert.deepEqual(rest(core.state()), rest(twin.state()));
  assert.equal(core.state().time.date, '2026-12-25');
  assert.equal(game({ saved: core.save() }).state().time.date, '2026-12-25');
  // Behind the device's day too: no pulse brings it back, nor makes up for the days.
  const [behind, other] = [game(), game()];
  behind.do(turnTo('2026-12-02'));
  for (const one of [behind, other]) for (const seconds of [15, 0, 15]) one.control('pulse', seconds);
  assert.equal(behind.state().time.date, '2026-12-02');
  assert.deepEqual(rest(behind.state()), rest(other.state()));
  // What is no day, from elsewhere, and under a story, before its first line too: refused, and nothing changes.
  const refused = (one, said, refusal) => {
    const was = one.state().time;
    const turn = one.do(said);
    assert.deepEqual([turn.ok, turn.refusal, turn.moments], [false, refusal, []], said);
    assert.deepEqual(turn.state.time, was);
    assert.equal(read.can(one.state(), said), null, said);
  };
  for (const none of ['2026-02-30', '2026-13-01', 'tomorrow', '26-1-1']) refused(core, `Toma turns the Calendar "${none}".`, '');
  refused(core, 'Toma turns the Calendar.', '');
  core.do('Toma goes to the Bed.');
  refused(core, turnTo('2026-12-30'), 'You cannot get to the calendar from here.');
  core.do('Toma goes to the Desk.');
  core.control('open', 'visitor');
  for (const step of [null, ...VISITOR.steps]) {
    if (step) core.do(step);
    refused(core, turnTo('2026-12-30'), "Not now. While there is a story, the day is the story's.");
    assert.deepEqual(entry(), []);
  }
  core.control('lang', 'fr');
  refused(core, turnTo('2026-12-30'), "Pas maintenant. Tant qu'il y a une histoire, le jour est le sien.");
  core.control('close');
  assert(core.do(turnTo('2027-02-01')).ok);
  assert.equal(core.state().actions.find(({ day }) => day).text, 'Mettre le calendrier au mardi 2 février');
});

check('the page of a month in words, for the views: any month beside the date, its circles, its neighbours', () => {
  const page = monthIn('en', '2026-12-23', '2027-01-31');
  assert.deepEqual([page.title, page.before, page.after, page.weekdays.join('')], ['January 2027', { id: '2026-12-01', title: 'December 2026', month: 'December' }, { id: '2027-02-01', title: 'February 2027', month: 'February' }, 'SMTWTFS']);
  const own = page.cells.filter((cell) => cell.own);
  assert.deepEqual([own.length, own.some(({ past }) => past), page.cells.filter(({ today }) => today).length], [31, false, 0]);
  assert.deepEqual(own[1], { id: '2027-01-02', day: 2, own: true, past: false, today: false, circled: 'rent', word: 'Rent', text: 'Saturday, January 2', sentence: turnTo('2027-01-02') });
  assert(monthIn('fr', '2026-12-23', '2026-11-05').cells.filter((cell) => cell.own).every(({ past }) => past));
  assert.deepEqual(monthIn('fr', '2026-12-23').cells.filter(({ today }) => today).map(({ text }) => text), ['mercredi 23 décembre']);
});

check('controls', () => {
  const core = game();
  assert.equal(core.control('lang', 'fr').state.texts.Brush.text, 'la brosse');
  assert.equal(core.control('lang', 'de').ok, false);
  assert.equal(core.control('dance').ok, false);
  assert.equal(core.control('toString').ok, false);
  core.control('lang', 'en');
  assert.deepEqual([core.control('open', 'nothing').ok, core.control('open', 'Lamp is').ok, core.state().lines.length], [false, false, 0]);
  assert(core.control('open', 'visitor').ok);
  assert.equal(core.state().lines.length, 2);
  assert.equal(core.control('open', 'Washing is a Story.').ok, false, 'a name of the world');
  assert.equal(core.state().lines.length, 2, 'the story there was stays');
  core.do('Toma says You Smell.');
  core.do('Toma strokes Gotchii.');
  assert(core.control('back', 'line').ok);
  assert.equal(core.state().act.phase, 'open');
  core.do('Toma says You Smell.');
  core.do('Toma takes the Sponge.');
  const fresh = core.control('reset', 'scene');
  assert.deepEqual([fresh.ok, core.state().hands.right, core.state().act.phase, core.state().lines.length, core.state().time.hour], [true, null, 'open', 2, 22]);
  assert(core.control('close').ok);
  assert.deepEqual([core.state().lines, core.state().act.phase], [[], 'open']);
  assert(core.control('reset', 'gotchii').ok);
  assert.deepEqual(['Hunger', 'Dirt', 'Tangle', 'Fatigue', 'Wetness'].map((what) => read.value(core.state(), 'Gotchii', what)), [0, 0, 0, 0, 0]);
  assert.equal(read.grossness(core.state()), 0);
  assert(core.control('tell', 'Lamp is Off. Clock has Hour 9.').ok);
  assert.deepEqual([read.is(core.state(), 'Lamp is Lit'), core.state().time.hour, core.state().time.minute, core.state().time.period], [false, 9, 0, 'morning']);
  const none = core.control('tell', 'Lamp is On. Clock has Hour 40.');
  assert.deepEqual([none.ok, read.is(core.state(), 'Lamp is On')], [false, false], 'all of it or none');
  assert(core.control('tell', 'Purring when { Toma strokes Gotchii. } then { Gotchii is Pleased. }').ok, 'a rule, with no story there');
  assert(core.do('Toma strokes Gotchii.').happened.includes('Purring'));
  assert.match(core.save().story, /Purring/);
  assert.doesNotMatch(core.save().story, /World/);
});

check('the room starts over, and Gotchii stays as he is', () => {
  const core = game();
  for (const text of ['Gotchii has Hunger 0.8, has Dirt 0.12, has Wetness 0.4, is Inside Out.', 'Gotchii has Fatigue 0.7.', 'Lamp is Off.']) assert(core.control('set', text).ok);
  const him = () => core.state().facts.filter((fact) => fact.startsWith('Gotchii '));
  const before = him();
  assert(before.includes('Gotchii is Asleep.'));
  core.do('Toma takes the Brush.');
  assert(core.control('reset', 'room').ok);
  assert.deepEqual([him(), read.is(core.state(), 'Lamp is On'), core.state().hands.right], [before, true, null]);
  assert(core.control('reset', 'scene').ok);
  assert.deepEqual([read.value(core.state(), 'Gotchii', 'Hunger'), read.is(core.state(), 'Gotchii is Inside Out')], [0.5, false]);
});

check('the room starts over where Toma is: what lies at the other places stays as it was left', () => {
  const core = game();
  const go = (...steps) => steps.forEach((step) => ((done) => assert(done.ok, `${step} ${done.refusal}`))(core.do(step)));
  const spots = () => ['Sponge', 'Flashlight', 'Rabbit', 'Brush'].map((thing) => read.where(core.state(), thing)?.spot);
  const so = () => [read.is(core.state(), 'Sponge is Wet'), read.value(core.state(), 'Sponge', 'Water'), read.is(core.state(), 'Flashlight is On'), read.value(core.state(), 'Jar', 'Candies')];
  go('Toma takes the Sponge.', 'Toma dips the Sponge in the Basin.', 'Toma goes to the Bed.', 'Toma puts the Sponge on the Bed.', 'Toma takes the Flashlight.', 'Toma pokes the Flashlight.', 'Toma puts the Flashlight on the Bed.');
  go('Toma takes the Rabbit.', 'Toma goes to the Desk.', 'Toma puts the Rabbit on the Desk.', 'Toma takes the Brush.', 'Toma goes to the Floor.');
  assert(core.control('set', 'Jar has Candies 7. Lamp is Off.').ok);
  const water = read.value(core.state(), 'Sponge', 'Water');
  // On the rug: nothing of it lies there, or belongs there. What is in the hand goes home, and the lights are on again.
  assert(core.control('reset', 'room').ok);
  assert.deepEqual([spots(), so(), core.state().hands.right, read.is(core.state(), 'Lamp is On'), core.state().here], [['Bed', 'Bed', 'Desk', 'Desk'], [true, water, true, 7], null, true, 'Floor']);
  assert.deepEqual(core.state().facts.filter((fact) => /^(Sponge|Rabbit|Flashlight) is (on|in|at) /.test(fact)).length, 3, 'each at one place');
  // At the desk: what lies there goes home, and what belongs there comes back.
  go('Toma goes to the Desk.');
  assert(core.control('reset', 'room').ok);
  assert.deepEqual([spots(), so()], [['Desk', 'Bed', 'Bed', 'Desk'], [false, read.value(game().state(), 'Sponge', 'Water'), true, 12]]);
  // Under a story, which begins anew, they lie where they were left. Starting over puts back all of it.
  go('Toma takes the Sponge.', 'Toma dips the Sponge in the Basin.', 'Toma goes to the Bed.', 'Toma puts the Sponge on the Bed.', 'Toma goes to the Floor.');
  assert(core.control('open', 'visitor').ok);
  assert(core.control('reset', 'room').ok);
  assert.deepEqual([read.where(core.state(), 'Sponge').spot, core.state().act.beats.some(({ done }) => done)], ['Bed', false]);
  assert(core.control('reset', 'scene').ok);
  assert.deepEqual(spots(), ['Desk', 'Bed', 'Bed', 'Desk']);
});

check('the razor, the creams and a water tattoo: in a hand or put away, in words and in a saved game; they stay behind nowhere', () => {
  for (const thing of ['Razor', 'Cream', 'Remover', 'Water Tattoo']) {
    const core = game();
    assert.deepEqual([core.do(`Toma takes ${thing}.`).ok, core.report([`Toma holds ${thing}.`]).ok], [false, false], 'only the room has a use for it');
    core.control('set', `Toma holds ${thing}. Right Hand does not hold ${thing}. Left Hand holds ${thing}.`);
    assert.deepEqual([core.state().hands.left, core.state().actions.some(({ sentence }) => sentence === `Toma stows ${thing}.`)], [thing, true]);
    assert.equal(game({ saved: asJson(core.save()) }).state().hands.left, thing);
    assert(core.do(`Toma stows ${thing}.`).ok);
    assert.equal(core.state().hands.left, null);
    core.control('set', `Toma holds ${thing}. Right Hand does not hold ${thing}. Left Hand holds ${thing}.`);
    core.do('Toma goes to Bed.');
    assert.equal(core.state().hands.left, null);
    assert(!core.state().facts.some((fact) => fact.startsWith(`${thing} is on`)));
  }
});

check('reports: only what the text does not have', () => {
  const core = game();
  const candy = core.report(['Toma holds Candy.', 'Toma grabs Candy.'], { by: '3d' });
  assert.deepEqual([candy.ok, candy.kind, candy.by, candy.moments, core.state().hands.right], [true, 'report', '3d', ['Toma grabs Candy.'], 'Candy']);
  assert.equal(core.do('Toma puts the Candy on the Desk.').ok, false, 'it is no prop of the text');
  for (const wrong of [['Toma pokes Lamp.'], ['Bulb is Off.'], ['Gotchii loses Dirt 0.1.', 'Lamp is Off.'], ['Nonsense'], []]) {
    const before = core.state().facts;
    assert.equal(core.report(wrong).ok, false);
    assert.deepEqual(core.state().facts, before);
  }
  assert(core.report(['Gotchii loses Dirt 0.1.']).ok);
  assert.equal(read.value(core.state(), 'Gotchii', 'Dirt'), 0.5);
  for (const where of ['Toma is at Bed.', 'Gotchii is on Bed.']) assert.deepEqual([core.report([where]).ok, core.state().here], [false, 'Desk'], 'only Toma goes there');
  // A pattern goes when its fact comes into the text.
  const props = core.state().facts.flatMap((fact) => /^(.+) is Prop\.$/.exec(fact)?.[1] ?? []);
  const rules = world.flatMap((text) => parse(text).statements).flatMap((one) => (one.kind === 'layer' ? one.statements : [one])).filter(({ kind }) => kind === 'rule');
  for (const { name, then } of rules) {
    for (const fact of then.filter(({ verb }) => !['gains', 'loses', 'says'].includes(verb))) {
      const said = sentence(fact);
      for (const each of /\bIt\b/.test(said) ? props.map((prop) => said.replace(/\bIt\b/, prop)) : [said]) assert(legacyOf(each) === null || legacyOf(each).until, `${name} makes it so: \`${each}\``);
    }
  }
  const temporary = LEGACY.filter(({ until }) => until);
  assert(temporary.every(({ until }) => until === 'W3'));
  return `${LEGACY.length} patterns, ${temporary.length} of them for a while`;
});

check('the 3D beside it: a deed is said in the words of every view, and what the text does not have comes as one sum', () => {
  const numbers = (core) => Object.fromEntries(['Hunger', 'Dirt', 'Tangle', 'Fatigue', 'Wetness'].map((what) => [what, read.value(core.state(), 'Gotchii', what)]));
  const core = game();
  // The things of the desk are no report: they are taken, dipped and put down in the words of every view. So are the basin, the bowl, the jar and the pillow.
  for (const wrong of ['Toma holds Sponge.', 'Sponge is on Bed.', 'Sponge is Wet.', 'Sponge has Water 4.', 'Spoon is Loaded.', 'Toma grabs Sponge.', 'Towel lands.']) assert.equal(core.report([wrong]).ok, false, wrong);
  for (const wrong of ['Toma holds Basin.', 'Basin is on Bed.', 'Pillow is not on Bed.', 'Jar is on Floor.', 'Toma grabs Bowl.']) assert.equal(core.report([wrong]).ok, false, wrong);
  for (const each of ['Toma takes Sponge.', 'Toma dips Sponge in Basin.']) assert(core.do(each, { by: '3d', hand: 'left' }).ok, each);
  assert.deepEqual([core.state().hands.left, read.is(core.state(), 'Sponge is on Desk')], ['Sponge', false]);
  const wash = core.do('Toma washes Gotchii.', { by: '3d', hand: 'left' });
  assert.deepEqual([wash.ok, wash.moments, wash.happened.includes('Washing'), read.value(core.state(), 'Sponge', 'Water')], [true, ['Toma washes Gotchii.'], true, 3]);
  assert.deepEqual(numbers(core), { Hunger: 0.5, Dirt: 0.35, Tangle: 0.6, Fatigue: 0.3, Wetness: 0.25 });
  // The rest of a rub, a wet nose of ink: the sum. Nothing else of the 3D writes his numbers, and none of it says what is done.
  assert(core.report(['Gotchii gains Dirt 0.03.', 'Gotchii loses Wetness 0.05.']).ok);
  assert.deepEqual(numbers(core), { Hunger: 0.5, Dirt: 0.38, Tangle: 0.6, Fatigue: 0.3, Wetness: 0.2 });
  for (const wrong of ['Gotchii has Dirt 0.1.', 'Gotchii is Washed.', 'Toma washes Gotchii.', 'Gotchii is Inside Out.', 'Gotchii flips.', 'Gotchii is Asleep.']) assert.equal(core.report([wrong]).ok, false, wrong);
  // A candy is the text's, as the spoon is.
  for (const wrong of ['Gotchii is Fed.', 'Toma feeds Gotchii.', 'Toma feeds Gotchii at Jar.', 'Jar has Candies 3.']) assert.equal(core.report([wrong]).ok, false, wrong);
  // Turned inside out he sleeps, and what time gives him there is the text's, with the 3D open as without it.
  assert(core.do('Toma flips Gotchii.').ok);
  const turned = numbers(core);
  assert.deepEqual([turned.Fatigue, read.is(core.state(), 'Gotchii is Asleep')], [0, true]);
  core.control('set', 'Gotchii has Fatigue 0.9.');
  const alike = game({ saved: core.save() });
  for (const one of [core, alike]) assert(one.control('pulse', 15).ok);
  assert.deepEqual(numbers(core), numbers(alike));
  assert(numbers(core).Fatigue < 0.9, 'he rests');
  assert.doesNotMatch(core.save().story, /Picture/);
});

check('what the 3D has beside the sentences: plain facts under a story, what a control was given', () => {
  const core = game();
  assert.equal(core.state().story, null);
  core.control('open', 'bedtime');
  assert.deepEqual(core.state().story, { lines: 1 });
  core.do('Toma says Good Night.');
  core.do('Toma pokes the Lamp.');
  const { story } = core.save();
  assert(core.control('set', 'Bulb is Off. Clock has Hour 9.').ok);
  assert.deepEqual([read.is(core.state(), 'Bulb is Off'), core.state().time.hour, core.save().story], [true, 9, story], 'the story is not written over');
  assert.equal(core.control('set', 'Rule when { Lamp is On. } then { Bulb is On. }').ok, false);
  assert.equal(core.control('tell', 'Sponge is Wet.').why, 'the story cannot say this: only what is done makes it so');
  assert.match(core.control('tell', 'Gotchii has Hunger.').why, /needs a number from 0 to 1/);
  assert.deepEqual([core.control('reset', 'scene').arg, core.do('Toma looks around.').arg], ['scene', null]);
  assert.deepEqual(core.control('tell', 'Toma looks Left. Gotchii goes Home. Narrator says "Rain."').moments, ['Toma looks Left.', 'Gotchii goes Home.', 'Narrator says "Rain."'].slice(0, 2));
});

check('his body: none until one is given, a wrong one refused, the former one back, saved, and an old save as it is', () => {
  const core = game();
  assert.deepEqual([core.state().body, core.save().body], [null, null]);
  const [a, b] = [SHAPES.slumps, SHAPES.round];
  assert(core.control('body', { recipe: a, name: ' Lou ' }).ok);
  const { body } = core.state();
  assert.deepEqual([body.name, body.version, body.recipe.name], ['Lou', 1, a.name]);
  assert(core.state().body === (core.control('pulse', 15), core.state().body), 'the same until he is another');
  for (const wrong of [{}, { recipe: null }, { recipe: { parts: 3 } }, { recipe: { ...a, parts: [...a.parts, { id: 'far', kind: 'eye', at: [0, 0], size: 99 }] } }]) assert.equal(core.control('body', wrong).ok, false);
  assert(core.state().body === body);
  assert(core.control('body', { recipe: b }).ok);
  core.control('reset', 'gotchii');
  assert.deepEqual([core.state().body.name, core.state().body.version], [null, 2]);
  const again = game({ saved: asJson(core.save()) });
  assert.deepEqual(asJson(again.state().body), asJson(core.state().body));
  assert(again.control('body', 'back').ok);
  assert.deepEqual(asJson(again.state().body), { ...asJson(body), version: 3 });
  assert(again.control('body', 'back').ok);
  assert.equal(again.state().body, null);
  assert.equal(again.control('body', 'back').ok, false);
  const { body: _, ...old } = asJson(core.save());
  assert.equal(game({ saved: old }).state().body, null);
});

check('his hair: told by a view and kept, what time, water, knots and the brush do to it, the facts of it, saved, taken over once from the room in 3D', () => {
  const core = game();
  const said = () => core.state().facts.filter((fact) => /Bald|Shaved|Cropped|Long Haired|Hairstyle/.test(fact));
  const { hair } = core.state();
  assert.deepEqual([hair.own, hair.patches.map(({ id, locks }) => [id, locks.length]), said(), core.save().hair], [true, [['p0', 15], ['p1', 9], ['p2', 6]], [], { own: true }]);
  assert(core.state().hair === (core.control('pulse', 15), core.state().hair), 'nothing new until something changes');
  const locks = (patch, long) => patch.locks.map(([az, el, , name]) => [az, el, long, name]);
  const all = (long, more = {}) => ({ patches: hair.patches.map((patch) => ({ ...patch, ...more, locks: locks(patch, long) })) });
  const of = (given) => (core.control('reset', 'gotchii'), assert(core.control('hair', given).ok), said());
  assert.deepEqual(of(all(0.03)), ['Gotchii is Shaved.']);
  assert.deepEqual(of({ patches: hair.patches.with(0, { ...hair.patches[0], locks: locks(hair.patches[0], 0.03) }) }), ['Gotchii is Shaved In Places.']);
  assert.deepEqual(of(all(0.4)), ['Gotchii is Cropped.']);
  assert.deepEqual(of(all(1.5)), ['Gotchii is Long Haired.']);
  assert.deepEqual(of({ patches: hair.patches.slice(1), bald: [{ at: [-50, 67], size: 3 }] }), ['Gotchii is Bald In Places.']);
  assert.deepEqual(of({ patches: [] }), ['Gotchii is Bald.']);
  assert.equal(core.control('hair', { patches: 3 }).ok, false);
  // Told when he is looked at, each in both languages.
  const told = Object.fromEntries(['en', 'fr'].map((lang) => {
    const one = game({ lang });
    return [lang, [{ patches: hair.patches }, all(0.03), all(0.4), all(1.5), { patches: hair.patches.slice(1) }, { patches: [] }, ...['part', 'spike', 'flat'].map((style) => all(1, { style, set: 1 }))].map((given) => (one.control('reset', 'gotchii'), one.control('hair', given), one.do('Toma looks at Gotchii.').telling.map((line) => line.text ?? line).join(' ')))];
  }));
  for (const lines of Object.values(told)) assert.equal(new Set(lines).size, lines.length);
  assert.match(told.en[1], /He is shaved\./);
  assert.match(told.fr[7], /dressés en pics/);
  assert.doesNotMatch(told.fr.join(), /He is shaved|spikes|grown long/);
  // A style: brushed out, washed out, matted; not by time, nor when the room starts over.
  const spiked = () => of(all(1, { style: 'spike', set: 1 }));
  const set = () => core.state().hair.patches[0].set;
  assert.deepEqual([spiked(), core.state().hair.patches[0].comb], [['Gotchii has Hairstyle "spike".'], 0]);
  for (let i = 0; i < 8; i++) core.control('pulse', 15);
  core.control('reset', 'room');
  assert.deepEqual([set(), said()], [1, ['Gotchii has Hairstyle "spike".']]);
  core.control('open', 'visitor');
  spiked();
  assert(core.control('back', 'act').ok);
  assert.deepEqual([set(), said()], [1, ['Gotchii has Hairstyle "spike".']], 'going back in a story is not going back in time for his hair');
  core.control('close');
  core.control('set', 'Gotchii has Tangle 0.');
  assert(core.do('Toma takes the Brush.').ok);
  core.control('hair', { brushed: true });
  core.do('Toma brushes Gotchii.');
  assert.equal(set(), 1, 'where the brush was is said already');
  core.do('Toma brushes Gotchii.');
  assert.deepEqual([set(), said()], [0.2, []]);
  spiked();
  core.control('set', 'Gotchii has Wetness 1.');
  core.control('pulse', 15);
  assert(core.state().hair.own, 'soaked');
  spiked();
  core.control('set', 'Gotchii has Tangle 0.8.');
  assert(core.state().hair.own, 'matted');
  // It grows back, and then it is his own again.
  of(all(0.4));
  assert.deepEqual(asJson(game({ saved: asJson(core.save()) }).state().hair), asJson(core.state().hair));
  for (let i = 0; i < 25; i++) core.control('pulse', 15);
  assert(core.state().hair.own);
  // From before: the record of the room in 3D, once.
  const before = { hair: [['spike', 1, 0], 0, 0, ['flat', 0.5]], locks: [[0, 0], [1, 0.1, -0.238, 0.895, -0.376], [15, 2]], patches: [{ is: 3, at: [20, -20], size: 14, length: 2.2, thick: 0.6, serial: 101, locks: [[20, -20, 0.4, 101000]] }], bald: [{ at: [-40, 67], size: 12 }], cream: [[0, 0, 1]] };
  const { hair: _, ...old } = asJson(game().save());
  const found = game({ saved: old, before: { gotchii: before } });
  const now = found.state().hair;
  assert.deepEqual(now.patches.map(({ id, style, set: much, locks: some }) => [id, style, much, some.length]), [['p0', 'spike', 1, 14], ['p1', null, 0, 9], ['p2', null, 0, 6], ['c101', 'flat', 0.5, 1]]);
  assert.deepEqual([now.patches[0].locks[0], now.patches[1].locks[0][2], now.patches[3].size, now.bald, now.cream], [[-147.7, 63.6, 0.1, 'b1'], 2, 1.71, [{ at: [-40, 67], size: 1.466 }], [{ what: 'cream', at: [0, 0] }]]);
  assert(game({ saved: asJson(game().save()), before: { gotchii: before } }).state().hair.own, 'the game that has hair keeps its own');
});

check('what he wears: put on him, taken along, in the way of care, off when he turns', () => {
  for (const lang of ['en', 'fr']) {
    const core = game({ lang });
    const is = (...facts) => facts.map((fact) => read.is(core.state(), fact));
    const go = (...steps) => steps.map((step) => ((done) => (assert(done.ok, `${step} ${done.refusal || done.why}`), done.telling.map((line) => line.text ?? '').join(' ')))(core.do(step)));
    go('Toma goes to the Mirror.', 'Toma takes the Hat.', 'Toma puts the Hat on Gotchii.', 'Toma takes the Sock.', 'Toma puts the Sock on Gotchii.');
    assert.deepEqual(is('Hat is on Gotchii', 'Hat is Pulled Down', 'Sock is on Gotchii', 'Gotchii is Wrapped'), [true, false, true, true]);
    const [seen] = go('Toma looks at Gotchii.');
    assert.match(seen, lang === 'en' ? /wears the wool hat.*striped sock/ : /porte la tuque.*chaussette rayée/);
    // Wherever he goes; and nothing reaches him through the sock.
    go('Toma goes to the Desk.');
    assert.deepEqual([is('Hat is on Desk', 'Hat is on Mirror', 'Sock is on Desk', 'Hat is on Gotchii'), read.thingsAt(core.state(), 'Mirror')], [[true, false, true, true], ['Camera', 'Comb', 'Scissors']]);
    go('Toma takes the Towel.');
    assert.match(core.do('Toma dries Gotchii.').refusal, /sock|chaussette/);
    go('Toma puts the Towel on the Desk.', 'Toma takes the Sock.', 'Toma puts the Sock on the Desk.', 'Toma takes the Hat.', 'Toma pulls the Hat on Gotchii.');
    assert.deepEqual(is('Hat is Pulled Down', 'Gotchii is Wrapped', 'Sock is on Gotchii'), [true, false, false]);
    core.control('set', 'Gotchii has Fatigue 0.5.');
    core.control('pulse', 15);
    assert.equal(read.value(core.state(), 'Gotchii', 'Fatigue'), 0.38, 'he sleeps under it');
    go('Toma flips Gotchii.');
    assert.deepEqual(is('Hat is on Gotchii', 'Hat is Pulled Down', 'Hat is on Desk'), [false, false, true]);
    go('Toma takes the Hat.');
    assert.equal(core.do('Toma puts the Hat on Gotchii.').ok, false, 'a ball has no head');
    go('Toma puts the Hat on the Desk.', 'Toma takes the Sock.', 'Toma puts the Sock on Gotchii.', 'Toma goes to the Bed.', 'Toma takes the Blanket.');
    assert.equal(core.do('Toma puts the Blanket on Gotchii.').ok, false, 'one thing around him');
    // Starting over: all of it is where it belongs.
    core.control('reset', 'room');
    assert.deepEqual(is('Sock is on Mirror', 'Sock is on Gotchii', 'Gotchii is Wrapped', 'Hat is on Desk'), [true, false, false, true]);
  }
});

check('ink on him and his warmth: said by a view, washed and cooled without one, saved, taken over once with what he wore', () => {
  const core = game();
  const marks = [100 + 9, 7 * 1e6 + 220 + 9];
  assert(core.control('ink', { marks }).ok && read.is(core.state(), 'Gotchii is Drawn On'));
  assert.deepEqual(cellsOf(core.state().ink).map(({ colour, left }) => [colour, left]).length, 16 + 3);
  assert.equal(core.control('ink', { marks: 3 }).ok, false);
  assert.match(core.do('Toma looks at Gotchii.').telling.map(({ text }) => text).join(' '), /marker lines/);
  const wash = (by) => (core.control('set', 'Sponge is Wet. Sponge has Water 4.'), assert(core.do('Toma washes Gotchii.', { by }).ok));
  core.do('Toma takes the Sponge.');
  core.control('ink', { marks, washed: true }, { by: '3d' });
  wash('3d');
  wash('3d');
  assert.deepEqual(core.state().ink, marks, 'where the sponge was is in it already');
  wash('told');
  assert.deepEqual(core.state().ink, marks.map((mark) => mark - 5));
  assert.deepEqual(asJson(game({ saved: asJson(core.save()) }).state().ink), core.state().ink);
  wash();
  assert.deepEqual([core.state().ink, read.is(core.state(), 'Gotchii is Drawn On')], [[], false]);
  core.control('ink', { marks });
  core.control('reset', 'room');
  assert.equal(core.state().ink.length, 2, 'the room starts over, not he');
  // Warm: by the bottle beside him, and by whoever knows better.
  const heat = () => read.value(core.state(), 'Gotchii', 'Warmth');
  core.control('set', 'Bottle is at Gotchii.');
  core.control('pulse', 15);
  assert.equal(heat(), 0.4);
  core.control('warmth', 0.9);
  core.control('pulse', 15);
  assert.equal(heat(), 0.9, 'said since the last pulse');
  core.control('set', 'Bottle is not at Gotchii.');
  core.control('pulse', 15);
  assert.equal(heat(), 0.3);
  assert.match(core.do('Toma looks at Gotchii.').telling.map(({ text }) => text).join(' '), /still warm/);
  core.control('reset', 'gotchii');
  assert.deepEqual([heat(), core.state().ink], [0, []]);
  // From before: the records of the room in 3D, once.
  const { ink: _, owns: __, ...old } = asJson(game().save());
  const before = { gotchii: { at: 'desk', spot: [0, 0], heat: 0.62, ink: marks }, objects: { at: 'desk', hat: { spot: [1, 1, 0], slot: 'gotchii.eyes', own: { holed: true }, carried: true }, elsewhere: { bed: { sock: { spot: [2, 2, 0], carried: true }, ball: { spot: [4, 2, 0], carried: true } }, floor: { paper: { spot: [1, 1, 0] } } } } };
  const found = game({ saved: old, before }).state();
  assert.deepEqual(['Ball is on Bed', 'Ball is on Floor', 'Paper is on Floor', 'Globe is on Window'].map((fact) => read.is(found, fact)), [true, false, true, true]);
  assert.deepEqual([found.ink, read.value(found, 'Gotchii', 'Warmth'), ...['Hat is on Gotchii', 'Hat is Pulled Down', 'Hat is Cut', 'Hat is on Desk', 'Hat is on Mirror', 'Sock is on Bed'].map((fact) => read.is(found, fact))], [marks, 0.62, true, true, true, true, false, true]);
  assert.deepEqual(game({ saved: asJson(game().save()), before }).state().ink, [], 'the game that has it keeps its own');
});

check('what lies at the window, on the trunk and on the rug: taken, carried along, put down, in both languages', () => {
  const HOMES = { Window: ['Globe', 'Handfan', 'Magnifier', 'Mister'], Mirror: ['Camera', 'Comb', 'Hat', 'Scissors', 'Sock'], Floor: ['Ball', 'Controller', 'Controller Two', 'Markers', 'Paper'] };
  for (const lang of ['en', 'fr']) {
    const core = game({ lang });
    for (const [place, things] of Object.entries(HOMES)) {
      core.do(`Toma goes to ${place}.`);
      assert.deepEqual(read.thingsAt(core.state(), place).filter((thing) => !['Gotchii', 'Geranium', 'Television', 'Pane'].includes(thing)).sort(), things);
      assert.equal(new Set(things.map((thing) => read.markOf(core.state(), thing))).size, things.length, 'each on a mark of its own');
      for (const thing of things) {
        const seen = core.do(`Toma looks at ${thing}.`);
        assert(seen.ok && seen.telling.length && read.nameOf(core.state(), thing), `${thing}, ${lang}`);
        for (const said of [`Toma takes ${thing}.`, 'Toma goes to Desk.', `Toma puts ${thing} on Desk.`]) assert(core.do(said).ok, said);
        assert(read.is(core.state(), `${thing} is on Desk`));
        for (const said of [`Toma takes ${thing}.`, `Toma goes to ${place}.`, `Toma puts ${thing} on ${place}.`]) assert(core.do(said).ok, said);
      }
    }
  }
});

check('what they do: each deed is told, and what comes of it is in the game', () => {
  for (const lang of ['en', 'fr']) {
    const core = game({ lang });
    const go = (...all) => all.map((said) => {
      const turn = core.do(said);
      assert(turn.ok && turn.telling.length, `${said}: ${turn.why ?? 'nothing told'}`);
      return turn;
    });
    const word = (thing, what) => read.value(core.state(), thing, what);
    core.control('set', 'Gotchii has Tangle 0.2, has Wetness 0, has Dirt 0.');
    go('Toma goes to Window.', 'Toma takes Mister.', 'Toma mists Gotchii.', 'Toma puts Mister on Window.', 'Toma takes Globe.', 'Toma shakes Globe.', 'Toma puts Globe on Window.', 'Toma takes Magnifier.', 'Toma studies Gotchii.', 'Toma puts Magnifier on Window.');
    assert.equal(word('Gotchii', 'Wetness'), 0.25);
    go('Toma takes Handfan.');
    assert.equal(core.do('Toma fans Gotchii.').ok, false, 'it is off');
    go('Toma pokes Handfan.', 'Toma fans Gotchii.', 'Toma looks at Handfan.', 'Toma pokes Handfan.', 'Toma puts Handfan on Window.', 'Toma goes to Mirror.', 'Toma takes Comb.');
    assert.equal(word('Gotchii', 'Wetness') ?? 0, 0);
    for (const style of ['part', 'spike', 'flat']) {
      go('Toma combs Gotchii.');
      assert.deepEqual([word('Comb', 'Style'), word('Gotchii', 'Hairstyle'), core.state().hair.patches.every((patch) => patch.style === style)], [style, style, true]);
      go('Toma changes Comb.');
    }
    go('Toma puts Comb on Mirror.', 'Toma takes Hat.', 'Toma pulls Hat on Gotchii.', 'Toma takes Scissors.', 'Toma cuts Hat.', 'Toma takes Hat.');
    assert(read.is(core.state(), 'Hat is Cut'));
    go('Toma puts Hat on Mirror.', 'Toma trims Gotchii.');
    assert(core.state().hair.patches.every(({ locks }) => locks.every(([, , long]) => long < 0.6)) && read.is(core.state(), 'Gotchii is Cropped'));
    go('Toma puts Scissors on Mirror.', 'Toma goes to Floor.', 'Toma takes Ball.', 'Toma rolls Ball.', 'Toma puts Ball on Floor.', 'Toma takes Markers.', 'Toma draws on Paper.', 'Toma changes Markers.'.replace('changes', 'opens'), 'Toma draws on Paper.', 'Toma draws on Gotchii.');
    const { paper, ink } = core.state();
    assert(paper.includes('0') && paper.includes('1') && read.is(core.state(), 'Paper is Drawn On') && read.is(core.state(), 'Gotchii is Drawn On') && ink.length > 6 && ink.length < 60, `${ink.length} marks`);
    assert(cellsOf(ink).every(({ colour }) => colour === INKS[1]));
    go('Toma looks at Paper.');
    const again = game({ saved: asJson(core.save()) }).state();
    assert.deepEqual([again.paper, again.ink, again.facts.filter((fact) => /^(Comb|Markers|Handfan|Paper) /.test(fact))], [paper, ink, core.state().facts.filter((fact) => /^(Comb|Markers|Handfan|Paper) /.test(fact))]);
    go('Toma changes Paper.');
    assert.deepEqual([core.state().paper.includes('0'), read.is(core.state(), 'Paper is Drawn On'), core.do('Toma changes Paper.').ok], [false, false, false]);
  }
  // Of a save from when only the 3D knew: once.
  const { paper: _, owns: __, ...old } = asJson(game().save());
  const marks = `12${'.'.repeat(460)}`;
  const before = { gotchii: null, objects: { at: 'floor', paper: { spot: null, own: { marks } }, markers: { spot: null, own: { colour: 2 } }, elsewhere: { window: { handfan: { spot: null, own: { on: true } } }, mirror: { comb: { spot: null, own: { style: 'flat' } } } } } };
  const found = game({ saved: old, before }).state();
  assert.deepEqual([found.paper, ...['Paper is Drawn On', 'Markers has Colour "green"', 'Handfan is On', 'Comb has Style "flat"'].map((fact) => read.is(found, fact))], [marks, true, true, true, true]);
});

check('the basin, the bowl, the jar and the pillow are carried: from place to place, used there, and he keeps his seat until the pillow leaves', () => {
  const core = game();
  const go = (...said) => said.forEach((each) => assert(core.do(each).ok, each));
  const at = (thing) => read.where(core.state(), thing);
  const is = (fact) => read.is(core.state(), fact);
  go('Toma takes the Basin.', 'Toma takes the Sponge.');
  assert.equal(core.do('Toma takes the Bowl.').ok, false, 'both hands are full');
  go('Toma goes to the Floor.', 'Toma puts the Basin on the Floor.', 'Toma dips the Sponge in the Basin.', 'Toma washes Gotchii.', 'Toma goes to the Desk.');
  assert.deepEqual([at('Basin'), core.do('Toma dips the Sponge in the Basin.').ok], [{ spot: 'Floor' }, false], 'the water is elsewhere');
  go('Toma puts the Sponge on the Desk.', 'Toma takes the Jar.', 'Toma goes to the Bed.', 'Toma feeds Gotchii at the Jar.', 'Toma puts the Jar on the Bed.', 'Toma puts Gotchii on the Pillow.', 'Toma takes the Pillow.');
  assert.deepEqual([is('Gotchii is on Pillow'), core.do('Toma puts Gotchii on the Pillow.').ok], [true, false]);
  go('Toma puts the Pillow on the Bed.', 'Toma takes the Pillow.', 'Toma goes to the Window.');
  assert.deepEqual([is('Gotchii is on Pillow'), core.do('Toma puts Gotchii on the Pillow.').ok], [false, false], 'he does not ride along, and it lies nowhere');
  go('Toma puts the Pillow on the Window.', 'Toma puts Gotchii on the Pillow.');
  assert.deepEqual([at('Pillow'), at('Jar'), is('Gotchii is on Pillow')], [{ spot: 'Window' }, { spot: 'Bed' }, true]);
});

check('the small TV: on and off in words, from the rug and with a free hand, kept, off again with the scene', () => {
  const core = game();
  const go = (...said) => said.forEach((each) => assert(core.do(each).ok, each));
  const isOn = (one = core) => read.is(one.state(), 'Television is On');
  assert.equal(core.do('Toma pokes the Television.').ok, false, 'it is by the rug');
  go('Toma goes to the Floor.');
  assert.deepEqual([isOn(), read.is(core.state(), 'Television is at Floor')], [false, true]);
  go('Toma pokes the Television.');
  assert.equal(isOn(), true);
  assert.equal(isOn(game({ saved: asJson(core.save()) })), true, 'kept');
  go('Toma pokes the Television.');
  assert.equal(isOn(), false);
  assert(core.control('set', 'Television is On.').ok);
  assert(core.control('reset', 'scene').ok);
  assert.equal(isOn(), false);
});

check('the weather: fair, until a view or a story says another one; told in both languages, kept', () => {
  for (const [lang, rain] of [['en', /Rain runs down/], ['fr', /La pluie coule/]]) {
    const core = game({ lang });
    const around = () => core.do('Toma looks around.').telling.map(({ text }) => text).join(' ');
    assert.doesNotMatch(around(), rain);
    assert(core.control('set', 'Window has Weather "rain".').ok);
    assert.match(around(), rain);
    assert.equal(read.value(game({ lang, saved: asJson(core.save()) }).state(), 'Window', 'Weather'), 'rain');
  }
});

check('the thermostat: a degree at a time, between ten and thirty, kept, and back with the scene', () => {
  for (const lang of ['en', 'fr']) {
    const core = game({ lang });
    const degrees = (one = core) => read.value(one.state(), 'Thermostat', 'Degrees');
    assert.equal(degrees(), 20);
    for (let i = 0; i < 12; i++) core.do('Toma raises the Thermostat.');
    assert.deepEqual([degrees(), core.do('Toma raises the Thermostat.').ok, degrees(game({ lang, saved: asJson(core.save()) }))], [30, false, 30]);
    for (let i = 0; i < 25; i++) core.do('Toma lowers the Thermostat.');
    assert.equal(degrees(), 10);
    core.control('reset', 'scene');
    assert.equal(degrees(), 20);
  }
});

check('the glass of the window: fogged and drawn on in words or by a view, it dries by the clock, is kept, and wiped with a reset', () => {
  const core = game();
  const go = (...said) => said.forEach((each) => assert(core.do(each).ok, each));
  const is = (one = core) => ['Pane is Fogged', 'Pane is Drawn On'].map((fact) => read.is(one.state(), fact));
  const minutes = (n) => assert(core.control('set', read.timeSaid(new Date(core.play.now().getTime() + n * 60000))).ok);
  go('Toma goes to the Window.');
  assert.deepEqual([core.state().pane.marks, is(), core.do('Toma draws on the Pane.').ok, core.do('Toma mists the Pane.').ok], ['', [false, false], false, false]);
  go('Toma takes the Mister.', 'Toma mists the Pane.');
  assert.deepEqual([core.state().pane.marks.length, is()], [107 * 55, [true, false]]);
  go('Toma draws on the Pane.');
  assert.deepEqual([core.state().pane.marks.includes('0'), is(), is(game({ saved: asJson(core.save()) }))], [true, [true, true], [true, true]]);
  minutes(2);
  assert.deepEqual([core.state().pane.marks.includes('4'), is()], [false, [true, true]]);
  minutes(10);
  assert.deepEqual([core.state().pane.marks, is()], ['', [false, false]]);
  const { of } = core.state().pane;
  assert(core.control('pane', { marks: '3'.repeat(107 * 55), isDrawn: true }).ok);
  assert.deepEqual([is(), core.state().pane.of], [[true, true], of], 'what a view says of itself it need not take back');
  assert.equal(core.control('pane', { marks: '33' }).ok, false);
  core.control('reset', 'scene');
  assert.deepEqual(is(), [false, false]);
  const { pane: _, ...old } = asJson(game().save());
  assert.deepEqual(is(game({ saved: old, before: { pane: { fog: '9'.repeat(213 * 110) } } })), [true, false], 'taken over');
});

check('the geranium: with water it grows by the clock, without it hangs; watered in words or by a view that sprays, kept, taken over, begun anew at the window', () => {
  const core = game();
  const go = (...said) => said.forEach((each) => assert(core.do(each).ok, each));
  const is = (...facts) => facts.map((fact) => read.is(core.state(), fact));
  const days = (n) => {
    const to = new Date(core.play.now().getTime() + n * 864e5);
    assert(core.control('set', `Clock has Date "${[to.getFullYear(), to.getMonth() + 1, to.getDate()].map((one) => String(one).padStart(2, '0')).join('-')}". Clock has Hour ${to.getHours()}.`).ok);
  };
  go('Toma goes to the Window.');
  assert.deepEqual([core.state().plant, is('Geranium is Thirsty', 'Geranium is Flowering', 'Geranium is a Prop')], [{ water: 0.6, grown: 0 }, [false, false, false]]);
  days(2.5);
  assert.deepEqual([core.state().plant.water, is('Geranium is Thirsty')], [0, [true]]);
  assert.equal(core.do('Toma mists the Geranium.').ok, false, 'the mister is not in his hand');
  go('Toma takes the Mister.', 'Toma mists the Geranium.');
  assert.deepEqual([core.state().plant.water, is('Geranium is Thirsty')], [0.6, [false]]);
  for (let i = 0; i < 5; i++) (days(1), go('Toma mists the Geranium.'));
  assert(is('Geranium is Flowering')[0], JSON.stringify(core.state().plant));
  assert(core.control('plant', { water: 0.1, grown: 0.9 }).ok && !core.control('plant', { water: 2, grown: 0 }).ok);
  assert.deepEqual([core.state().plant, is('Geranium is Thirsty')], [{ water: 0.1, grown: 0.9 }, [true]]);
  assert.deepEqual(game({ saved: JSON.parse(JSON.stringify(core.save())) }).state().plant, core.state().plant);
  assert(core.control('reset', 'scene').ok);
  assert.deepEqual([core.state().plant, is('Geranium is Thirsty')], [{ water: 0.6, grown: 0 }, [false]]);
  const old = core.save();
  delete old.plant;
  assert.deepEqual(game({ saved: old, before: { plant: { water: 0.3, grown: 0.5, at: null } } }).state().plant, { water: 0.3, grown: 0.5 });
});

check('the photos: taken, shaken, carried, torn; twelve at most; kept over a reset and a reload', () => {
  for (const lang of ['en', 'fr']) {
    const core = game({ lang });
    const go = (...all) => all.map((said) => {
      const turn = core.do(said);
      assert(turn.ok && turn.telling.length, `${said}: ${turn.why ?? 'nothing told'}`);
      return turn.telling.map(({ text }) => text).join(' ');
    });
    const on = (place) => read.thingsAt(core.state(), place).filter((name) => name.startsWith('Photo'));
    const has = (fact) => read.is(core.state(), fact);
    assert.deepEqual([core.state().photos, core.do('Toma takes Photo One.').ok], [{}, false]);
    go('Toma goes to Mirror.', 'Toma takes Camera.', 'Toma pokes Camera.');
    assert.deepEqual([on('Mirror'), has('Photo One is Developed'), core.state().photos['Photo One'].picture.length], [['Photo One'], false, 2048]);
    const grey = go('Toma looks at Photo One.')[0];
    go('Toma takes Photo One.', 'Toma shakes Photo One.');
    assert(has('Photo One is Developed') && go('Toma looks at Photo One.')[0] !== grey);
    go('Toma puts Camera on Mirror.', 'Toma goes to Bed.', 'Toma puts Photo One on Bed.');
    const again = game({ saved: asJson(core.save()) });
    assert.deepEqual([again.state().photos, read.thingsAt(again.state(), 'Bed').includes('Photo One')], [core.state().photos, true]);
    core.control('reset', 'scene');
    assert.deepEqual([on('Bed'), has('Photo One is Developed')], [['Photo One'], true], 'a reset leaves it');
    go('Toma goes to Mirror.', 'Toma takes Camera.', ...Array(11).fill('Toma pokes Camera.'));
    assert.deepEqual([on('Mirror').length, has('Camera is Empty'), core.do('Toma pokes Camera.').ok], [11, true, false]);
    core.control('pulse', 15);
    assert(has('Photo Twelve is Developed'), 'time does it too');
    go('Toma takes Photo Two.', 'Toma tears Photo Two.');
    assert.deepEqual([on('Mirror').length, has('Camera is Empty'), has('Toma holds Photo Two'), 'Photo Two' in core.state().photos], [10, false, false, false]);
    go('Toma pokes Camera.');
    assert.equal(on('Mirror').length, 11);
  }
  // A view with a lens says its own; it is torn there too.
  const core = game();
  const picture = 'Ab'.repeat(1024);
  core.control('photo', { name: 'Photo One', picture, isDeveloped: false });
  assert.deepEqual([core.state().photos['Photo One'].picture, read.is(core.state(), 'Photo One is on Desk')], [picture, true]);
  core.control('photo', { name: 'Photo One', isGone: true });
  assert.deepEqual([core.state().photos, read.is(core.state(), 'Photo One is on Desk')], [{}, false]);
  assert.equal(core.control('photo', { name: 'Photo Thirteen' }).ok, false);
  // Of a save from when only the 3D knew.
  const { photos: _, ...old } = asJson(game().save());
  const before = { gotchii: null, objects: { at: 'desk', 'photo-2': { spot: [1, 2, 0], own: { picture, seen: 1 } }, elsewhere: { mirror: { 'photo-1': { spot: null, slot: 'glass-1.photo', own: { picture, seen: 0.5 } } } } } };
  const found = game({ saved: old, before }).state();
  assert.deepEqual(['Photo Two is on Desk', 'Photo Two is Developed', 'Photo One is on Mirror', 'Photo One is Developed'].map((fact) => read.is(found, fact)), [true, true, true, false]);
});

check('the save: found again as it was, without the world', () => {
  const core = game();
  core.control('open', 'visitor');
  for (const step of VISITOR.steps.slice(0, 7)) core.do(step);
  const saved = asJson(core.save());
  assert.deepEqual(Object.keys(saved).sort(), ['act', 'ahead', 'body', 'format', 'hair', 'ink', 'lies', 'marks', 'owns', 'pane', 'paper', 'photos', 'plant', 'rules', 'session', 'story', 'tattoos']);
  assert.equal(saved.format, 2);
  assert.doesNotMatch(JSON.stringify(saved), /Desk World|Room World|Turning In/);
  const size = JSON.stringify(saved).length;
  const again = game({ saved, today: new Date('2027-02-03T08:00:00') });
  const { turn, ...was } = asJson(core.state());
  assert.deepEqual(asJson(again.state()), { ...was, turn: 0 }, 'a story holds the clock');
  assert.deepEqual(asJson(again.save()), saved);
  for (const step of VISITOR.steps.slice(7)) assert(again.do(step).ok, step);
  assert.deepEqual(asJson(again.state().facts), asJson(reference(VISITOR).at(-1).facts), 'and plays on to the same end');
  // Another world lies under it: a rule that is new counts at once.
  const newer = createCore({ world: [...world, 'Lamp has Text "the new lamp".'], stories, saved, today: TODAY });
  assert.equal(newer.state().texts.Lamp.text, 'the new lamp');
  assert.throws(() => game({ saved: { format: 9 } }), /cannot be read/);
  return `${size} characters`;
});

check('where things lie on their place: one list, told with the deed, forgotten with the place; what lies in what is a fact', () => {
  const it = game();
  const { do: does, control, state } = it;
  const has = (fact) => state().facts.includes(fact);
  assert.deepEqual(state().lies, {});
  const same = state().lies;
  does('Toma takes Brush.');
  assert.equal(state().lies, same, 'the same one until something changes');
  does('Toma puts Brush on Desk.', { at: { at: [9.5, 13.2, 90] } });
  assert.deepEqual(state().lies, { Brush: { on: 'Desk', at: [9.5, 13.2, 90] } });
  // Refused, or nothing that makes sense: nothing of it is taken.
  does('Toma puts Brush on Desk.', { at: { at: [0, 0, 0] } });
  for (const wrong of [5, { Brush: 5 }, { Brush: { at: [1, 2] } }, { Brush: { at: [1, NaN, 0] } }, { Brush: { at: [1000, 0, 0] } }, { Brush: { at: [0, 0, 0], slot: 'nowhere' } }]) assert(!control('lies', wrong).ok, JSON.stringify(wrong));
  assert.deepEqual(state().lies.Brush.at, [9.5, 13.2, 90]);
  // Into the water; along with the basin; and out of it again.
  assert(control('lies', { Sponge: { at: [-28, -15, 0], slot: 'basin.water' } }).ok);
  assert(has('Sponge is in Basin.') && has('Sponge is on Desk.'));
  does('Toma takes Basin.');
  assert(has('Sponge is in Basin.'));
  does('Toma goes to Bed.');
  assert(has('Sponge is in Basin.') && has('Sponge is on Bed.') && has('Brush is on Desk.'));
  assert.equal(state().lies.Brush.on, 'Desk');
  const again = game({ saved: asJson(it.save()) });
  assert.deepEqual(again.state().lies, state().lies, 'saved');
  assert(again.state().facts.includes('Sponge is in Basin.'));
  does('Toma puts Basin on Bed.');
  does('Toma takes Sponge.');
  assert(!has('Sponge is in Basin.') && !state().lies.Sponge && !has('Sponge is on Bed.'));
  // The room starts over at the bed: what lies on the desk stays there; all of it starts over: nothing stays.
  control('reset', 'room');
  assert.deepEqual(Object.keys(state().lies), ['Brush']);
  control('reset', 'scene');
  assert.deepEqual(state().lies, {});
  assert(game({ saved: { ...asJson(game().save()), owns: 3 }, before: { objects: { at: 'desk', elsewhere: { bed: { pillow: { spot: [0, 0, 0], own: { up: true } } } } } } }).state().facts.includes('Pillow is Standing.'), 'the pillow stood');
  // The notes from under the door, from the same record: read where Toma is, thrown away once they were read.
  const told = game({ saved: { ...asJson(game().save()), owns: 5 }, before: { objects: { at: 'floor', 'note-1': { spot: [0, 0, 0], own: { says: 4 } }, elsewhere: { desk: { 'note-3': { spot: [0, 0, 0], own: { says: 2 } }, 'note-2': { own: { says: 9 } } } } } } });
  assert.deepEqual(told.state().facts.filter((fact) => /^Message .* has Place/.test(fact)).sort(), ['Message Four has Place "Floor".', 'Message Two has Place "Desk".']);
  assert(!told.do('Toma reads Message Four.').ok && !told.do('Toma tears Message Two.').ok);
  assert(told.do('Toma reads Message Two.').telling.some(({ text }) => text.includes('Soup at 6')) && told.state().facts.includes('Message Two is Read.'));
  assert(told.do('Toma tears Message Two.').ok && !told.do('Toma reads Message Two.').ok);
  // Cut hair: from the record of the room in 3D, what is cut in words falls there too, swept away it is gone, and elsewhere it stays while a place starts over.
  const hairy = game({ saved: { ...asJson(game().save()), owns: 4 }, before: { tufts: { at: 'desk', here: [[1, 2, 0, 1, 0], [3, 2, 0, 1, 0]], elsewhere: { bed: [[1, 2, 0, 1, 0]] } } } });
  const lie = () => hairy.state().facts.filter((fact) => fact.includes('Tufts')).sort();
  assert.deepEqual(lie(), ['Bed has Tufts 1.', 'Desk has Tufts 2.']);
  hairy.control('set', 'Toma holds the Scissors. Right Hand holds the Scissors.');
  assert(hairy.do('Toma trims Gotchii.', { hand: 'right' }).ok);
  assert.deepEqual(lie(), ['Bed has Tufts 1.', 'Desk has Tufts 5.']);
  assert(hairy.do('Toma sweeps the Desk.', { hand: 'left' }).ok && !hairy.do('Toma sweeps the Desk.').ok);
  hairy.control('set', 'Desk has Tufts 4.');
  hairy.control('reset', 'room');
  assert.deepEqual(lie(), ['Bed has Tufts 1.']);
  // From before: the record of the room in 3D, and the list of the view from above; what is not where they say it is left out.
  const { lies: _, ...old } = asJson(game().save());
  const objects = { at: 'desk', spoon: { spot: null }, brush: { spot: [1.9, 5.6, Math.PI / 2], own: 1 }, towel: { spot: [0, 1, 0], slot: 'gotchii.top' }, sponge: { spot: [0, 1, 0], slot: 'cup.nowhere' }, bowl: { spot: ['a', 1, 0] }, bottle: { spot: [0, 0, 0], carried: true }, elsewhere: { bed: { pillow: { spot: [-7.6, 1.8, 0] } } } };
  const found = game({ saved: old, before: { objects, lies: { Brush: { on: 'Desk', at: [0, 0, 0] }, Basin: { on: 'Desk', at: [-19, -13.4, 0] } } } }).state();
  assert.deepEqual(found.lies, { Brush: { on: 'Desk', at: [1.9, 5.6, 90] }, Towel: { on: 'Desk', at: [0, 1, 0], slot: 'gotchii.top' }, Sponge: { on: 'Desk', at: [0, 1, 0], slot: 'cup.nowhere' }, Basin: { on: 'Desk', at: [-19, -13.4, 0] }, Pillow: { on: 'Bed', at: [-7.6, 1.8, 0] } });
  assert(found.facts.includes('Towel is on Gotchii.'));
});

check('the save without a story: as far ahead as it was', () => {
  const core = game();
  core.do('Toma waits.');
  const { hour, minute } = core.state().time;
  const later = game({ saved: core.save(), today: new Date(TODAY.getTime() + 60 * 60000) }).state();
  assert.deepEqual([later.time.hour, later.time.minute, later.time.date], [hour + 1, minute, '2026-12-24']);
  const plain = game({ saved: game().save(), today: new Date('2027-01-05T14:20:00') }).state();
  assert.deepEqual(plain.time, { date: '2027-01-05', hour: 14, minute: 20, period: 'afternoon', device: true });
});

check('a game saved before this: its story, and what was played', () => {
  const plays = [{ name: 'Make Him Presentable', count: 1 }];
  const old = { format: 1, story: stories.visitor, session: 'Lamp is Off.', rules: [], act: { story: null, resolved: false, done: [], plays }, marks: { act: null, lines: [] } };
  const core = game({ saved: old });
  assert.equal(core.state().lines.length, 0, 'it was played');
  assert(read.is(core.state(), 'Lamp is On'), 'the rest is new');
  assert.equal(core.save().format, 2);
});

check('read.js: what a view asks of a state', () => {
  const core = game();
  core.do('Toma takes the Sponge.');
  const state = core.state();
  assert.deepEqual([read.is(state, 'Sponge is Wet'), read.is(state, 'Sponge is not Wet'), read.is(state, 'Lamp is Off'), read.is(state, 'the Lamp is Lit.'), read.is(state, 'Gotchii has Dirt at least 0.6'), read.is(state, 'nonsense')], [false, true, false, true, true, false]);
  assert.deepEqual([read.where(state, 'Sponge'), read.where(state, 'Brush'), read.where(state, 'Bulb')], [{ hand: 'right' }, { spot: 'Desk' }, null]);
  assert(!read.thingsAt(state, 'Desk').includes('Sponge'));
  assert.equal(read.markOf(state, 'Sponge'), 'Desk Left');
  assert.equal(read.can(state, 'Toma dips the Sponge in the Basin.').name, 'Soaking');
  assert.equal(read.can(state, 'Toma washes Gotchii.'), null);
  const on = (thing) => read.actionsOn(state, thing).map(({ sentence: said }) => said);
  assert.deepEqual(on('Basin'), ['Toma looks at Basin.', 'Toma takes Basin.', 'Toma dips Sponge in Basin.']);
  assert(on('Sponge').includes('Toma puts Sponge on Desk.'));
  core.do('Toma dips the Sponge in the Basin.');
  assert(read.actionsOn(core.state(), 'Sponge').some(({ sentence: said }) => said === 'Toma washes Gotchii.'), 'with it while it is held');
  assert.deepEqual([read.nameOf(state, 'Sponge'), read.nameOf(state, 'Moon'), read.plain('Toma takes the Sponge.')], ['the sponge', 'Moon', 'Toma takes Sponge.']);
  assert.equal(Math.round(read.grossness(state) * 100), Math.round((0.25 * 0.5 + 0.35 * 0.6 + 0.2 * 0.6 + 0.2 * 0.3) * 100));
  const shown = read.visible(core.state());
  for (const fact of ['Toma is at Desk.', 'Right Hand holds Sponge.', 'Brush is on Desk.', 'Lamp is On.', 'Act has Phase "open".', 'Gotchii has Fatigue "middle".']) assert(shown.includes(fact), fact);
  assert(!shown.includes('Sponge is on Desk.'));
  assert.equal(new Set(['low', 'middle', 'middle', 'high'].map((band, i) => `${band}${read.bandOf([0.29, 0.3, 0.69, 0.7][i]) === band}`)).size, 3);
});

check('the text world: its files, and nothing said in one language alone', () => {
  assert.deepEqual(readdirSync(join(root, 'src/story/world')).filter((file) => file.endsWith('.story')).map((file) => file.slice(0, -6)).sort(), [...WORLD].sort(), 'WORLD names every file');
  const [en, fr] = ['en', 'fr'].map((lang) => game({ lang }).state().texts);
  assert.deepEqual(Object.keys(en).sort(), Object.keys(fr).sort());
  for (const name of Object.keys(en)) if (en[name].description) assert.notEqual(fr[name].description, en[name].description, name);
});

check('nothing of the game, the host, the body or the flat views reaches three.js', () => {
  const PICTURE = /^src\/(main\.js|(?!core\/|config\.js|palette\.js|tattoos\/(?:flat|pixels|told|strings)\.js|body\/|game\/|host\/|views\/|story\/|i18n\/|gotchii\/(?:careConfig|hairConfig|model)\.js|sound\/(?:radio\/|(?:engine|voice|buffers)\.js)|util\/(?:math|rng|inks)\.js|vision\/modes\.js|objects\/lullaby\.js))/;
  // The views that draw with it, and what draws them: each is loaded when it is asked for.
  const DOORS = ['src/views/three/index.js', 'src/views/real/index.js', 'src/views/editor/index.js', 'src/views/museum/index.js', 'src/views/zoo/index.js', 'src/render/engine.js', 'src/gotchii/shared/index.js'];
  assert.doesNotMatch(readFileSync(join(root, 'src/render/engine.js'), 'utf8'), /^\s*import\s*[^(\s]|^\s*export\s.*\sfrom\s/m, 'src/render/engine.js loads an engine only when it is asked for');
  const files = (dir) => readdirSync(dir).flatMap((name) => ((path) => (statSync(path).isDirectory() ? files(path) : [path]))(join(dir, name)));
  const starts = ['src/game', 'src/host', 'src/body', 'src/views'].flatMap((dir) => files(join(root, dir))).filter((path) => path.endsWith('.js') && !DOORS.some((door) => relative(root, path).startsWith(dirname(door))));
  const seen = new Map(starts.map((path) => [path, [relative(root, path)]]));
  for (const [path, way] of seen) {
    const text = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    for (const [, from] of text.matchAll(/(?:from\s+|import\s+|import\(\s*)['"]([^'"]+)['"]/g)) {
      const name = from.split('?')[0];
      assert(name.startsWith('.'), `${way.join(' > ')} imports the package ${name}`);
      if (!name.endsWith('.js')) continue;
      const to = join(dirname(path), name);
      const short = relative(root, to);
      if (DOORS.includes(short)) continue;
      assert(existsSync(to), short);
      assert.doesNotMatch(short, PICTURE, [...way, short].join(' > '));
      if (!seen.has(to)) seen.set(to, [...way, short]);
    }
  }
  return `${seen.size} files`;
});

console.log(process.exitCode ? 'core: some checks FAILED' : `core: ${count} checks passed`);
