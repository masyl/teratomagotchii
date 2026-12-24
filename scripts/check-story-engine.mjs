#!/usr/bin/env bun
/** The story engine (docs/STORY.md parts 3, 4, 4b, 6 and 9) over a small pretend world. No browser. */
import assert from 'node:assert/strict';
import { createEngine } from '../src/story/engine.js';

let count = 0;
function check(name, fn) {
  try {
    fn();
    count += 1;
    console.log(`ok  ${name}`);
  } catch (err) {
    process.exitCode = 1;
    console.error(`FAIL  ${name}\n${err.stack}`);
  }
}

/** An engine bound to a world small enough to be read here; `calls` is all that the story asked of it. */
function play() {
  const state = { lang: 'en', lit: false, hunger: 0.42, holds: [], at: 'Front', calls: [] };
  const engine = createEngine({ language: () => state.lang, outside: { take: () => state.hour ?? null, give: (hour) => (state.hour = hour) } });
  const called = (kind, f) => state.calls.push([kind, f.subject, f.not ? 'not' : '', f.verb, f.object, f.value].filter((x) => x !== '' && x !== null && x !== undefined).join(' '));
  engine.bind('Lamp is Lit', { read: () => state.lit, set: (f) => (called('set', f), (state.lit = !f.not)) });
  engine.bind('Gotchii has Hunger', {
    read: () => state.hunger,
    set(f) {
      called('set', f);
      if (typeof f.value !== 'number' || f.value < 0 || f.value > 1) throw new Error('Hunger goes from 0 to 1');
      state.hunger = f.value;
    },
  });
  engine.bind('Toma holds Something', { read: () => state.holds });
  engine.bind('Toma is at Something', { read: () => [state.at], set: (f) => (called('set', f), f.not || (state.at = f.object)) });
  engine.bind('Something says', { run: (f) => called('run', f) });
  engine.bind('Toma pokes Gotchii', {});
  engine.alias('You', 'Toma');
  const tell = (text, options) => {
    const answer = engine.tell(text, options);
    assert.deepEqual(answer.refused, [], text);
    assert.equal(answer.ok, true);
    return answer;
  };
  return { engine, state, tell };
}
const pile = (engine) => engine.layers().filter((l) => l.kind === 'story').map((l) => l.name);
const RULE = 'Hungry Letter when { Gotchii has Hunger more than 0.7. Toma holds Nothing. } then { Letter is on the Desk. Narrator says "Mail." }';

check('the world is read as it is now', () => {
  const { engine, state } = play();
  assert.equal(engine.ask('Gotchii has Hunger'), 'Gotchii has Hunger 0.42.');
  assert.equal(engine.ask('Lamp is Lit'), 'Lamp is not Lit.');
  Object.assign(state, { hunger: undefined, lit: true, holds: ['Spoon', ['Purse', 3]] });
  assert.equal(engine.ask('Lamp is Lit'), 'Lamp is Lit.');
  assert.equal(engine.ask('Toma holds Something'), 'Toma holds Spoon.\nToma holds Purse 3.');
  assert.equal(engine.ask('Gotchii has Hunger'), 'Gotchii does not have Hunger.');
});

check('telling keeps what belongs to the story', () => {
  const { engine, tell } = play();
  const answer = tell('Letter is from Mother, has Text "Call me.". Toma has Money 0.');
  assert.deepEqual(answer.accepted, ['Letter is from Mother.', 'Letter has Text "Call me.".', 'Toma has Money 0.']);
  assert.deepEqual(pile(engine), ['Story']);
  assert.equal(engine.ask('Toma has Money'), 'Toma has Money 0.');
  tell('You have Money 5.');
  assert.equal(engine.ask('Toma has Money'), 'Toma has Money 5.');
  assert.equal(engine.layers()[1].sentences, 3);
});

check('ask in its three forms', () => {
  const { engine, tell } = play();
  tell('Letter is from Mother. Toma likes the Letter. Radio is Warm. Bulb is not Warm. Radio is Old.');
  assert.equal(engine.ask('the Letter'), 'Letter is from Mother.\nToma likes Letter.');
  assert.equal(engine.ask('Something is Warm'), 'Radio is Warm.');
  assert.equal(engine.ask('Something is not Warm.'), 'Bulb is not Warm.');
  assert.equal(engine.ask('Radio is Something'), 'Radio is Warm.\nRadio is Old.');
  assert.equal(engine.ask('Toma likes'), 'Toma likes Letter.');
  assert.equal(engine.ask('You like Letter'), 'Toma likes Letter.');
  assert.equal(engine.ask('Radio is Warm'), 'Radio is Warm.');
  assert.equal(engine.ask('Radio is not Warm'), 'Radio is Warm.');
  assert.equal(engine.ask('Bulb is Warm'), 'Bulb is not Warm.');
  assert.equal(engine.ask('Bulb is Old'), 'Bulb is not Old.');
  assert.equal(engine.ask('Gotchii has Hunger more than 0.4'), 'Gotchii has Hunger more than 0.4.');
  assert.equal(engine.ask('Gotchii has Hunger 0.5'), 'Gotchii does not have Hunger 0.5.');
  assert.equal(engine.ask('Toma holds Nothing'), 'Toma holds Nothing.');
  assert.equal(engine.ask('Toma holds Something'), '');
  assert.equal(engine.ask('Moon'), '');
  assert.match(engine.ask('oops'), /^\/\/ line 1, column 1: /);
});

check('a higher layer supersedes, value and denial', () => {
  const { engine, tell } = play();
  tell('Base { Door is Open. Door has Color "red". Wall is Old. }\nChapter { Door is not Open. Door has Color "blue". }');
  assert.equal(engine.ask('Door'), 'Door is not Open.\nDoor has Color "blue".');
  assert.equal(engine.ask('Something is Open'), '', 'what is superseded does not match either');
  engine.move('Chapter', 0);
  assert.deepEqual(pile(engine), ['Chapter', 'Base']);
  assert.equal(engine.ask('Door has Color'), 'Door has Color "red".');
  engine.move('Chapter', 99);
  tell('Chapter is Off.');
  assert.equal(engine.ask('Door is Open'), 'Door is Open.');
  assert.deepEqual(engine.layers().map((l) => [l.name, l.on, l.kind]), [['World', true, 'world'], ['Base', true, 'story'], ['Chapter', false, 'story'], ['Session', true, 'session'], ['Moment', true, 'moment']]);
  assert.equal(engine.ask('Chapter'), 'Chapter is Off.');
  tell('Chapter is On.');
  assert.equal(engine.ask('Door is Open'), 'Door is not Open.');
  engine.remove('Chapter');
  assert.equal(engine.ask('Door is Open'), 'Door is Open.');
  assert.throws(() => engine.remove('Chapter'), /no story layer/);
  assert.throws(() => engine.move('World', 1), /no story layer/);
});

check('a layer for one language', () => {
  const { engine, state, tell } = play();
  tell('Base { Letter has Text "Hello". Greet when { Lamp is Lit. } then { Narrator says "Hi". } }\nFrench { Letter has Text "Bonjour". Greet when { Lamp is Lit. } then { Narrator says "Salut". } }\nFrench speaks "fr".');
  assert.equal(engine.ask('Letter'), 'Letter has Text "Hello".');
  tell('Letter is Short.');
  state.lang = 'fr';
  assert.equal(engine.ask('Letter'), 'Letter has Text "Bonjour".\nLetter is Short.');
  assert.equal(engine.layers()[1].sentences, 3, 'plain sentences went to the layer that counted');
  assert.equal(engine.layers()[2].language, 'fr');
  state.lit = true;
  assert.deepEqual(engine.update(), ['Greet']);
  assert.deepEqual(state.calls, ['run Narrator says Salut']);
  state.lang = 'en';
  assert.deepEqual(engine.update(), [], 'the same rule in another language does not happen again');
});

check('telling is all or nothing', () => {
  const { engine, state } = play();
  const before = JSON.stringify([engine.export(), engine.layers()]);
  const answer = engine.tell('Letter is Red. Lamp is Lit.\nToma holds the Sponge. oops.\nGotchii has Hunger more than 1. Toma holds Nothing.\nNarrator does not say "x".');
  assert.equal(answer.ok, false);
  assert.deepEqual([answer.accepted, answer.happened], [[], []]);
  assert.deepEqual(answer.refused.map((r) => [r.line, r.column]), [[2, 1], [2, 24], [3, 1], [3, 33], [4, 1]]);
  assert.equal(answer.refused[0].why, 'the story cannot make Toma hold Sponge');
  assert.equal(answer.refused[0].text, 'Toma holds Sponge.');
  assert.deepEqual(state.calls, []);
  assert.equal(JSON.stringify([engine.export(), engine.layers()]), before);
  assert.equal(engine.report().refused.length, 5);
});

check('a set that refuses undoes the ones before it', () => {
  const { engine, state } = play();
  const answer = engine.tell('Lamp is Lit. Toma is at the Desk. Letter is Red. Gotchii has Hunger 7. Narrator says "Hi".');
  assert.deepEqual(answer.refused.map((r) => [r.text, r.why]), [['Gotchii has Hunger 7.', 'Hunger goes from 0 to 1']]);
  assert.deepEqual([state.lit, state.at, state.hunger], [false, 'Front', 0.42]);
  assert(!state.calls.some((c) => c.startsWith('run')), 'no command was given');
  assert.equal(engine.ask('Letter'), '');
});

check('what the code only reports is refused, in a rule too', () => {
  const { engine } = play();
  assert.equal(engine.tell('Toma holds the Brush.').refused[0].why, 'the story cannot make Toma hold Brush');
  const answer = engine.tell('Steal when { Lamp is Lit. } then { Toma holds Spoon. }');
  assert.deepEqual([answer.ok, answer.refused[0].line, answer.refused[0].column], [false, 1, 36]);
});

check('set is called once, and the sentence is kept but never consulted', () => {
  const { engine, state, tell } = play();
  tell('Lamp is Lit. Gotchii has Hunger 0.1 more.');
  assert.deepEqual(state.calls, ['set Lamp is Lit', 'set Gotchii has Hunger 0.52']);
  engine.update();
  engine.update();
  assert.equal(state.calls.length, 2);
  state.lit = false;
  assert.equal(engine.ask('Lamp is Lit'), 'Lamp is not Lit.');
  assert.match(engine.export(), /Lamp is Lit\.\n {4}Gotchii has Hunger 0\.52\./);
  tell('Lamp is not Lit.');
  assert.equal(state.calls.at(-1), 'set Lamp not is Lit');
});

check('a layer that does not count sets nothing', () => {
  const { engine, state, tell } = play();
  tell('Later { Lamp is Lit. Narrator says "Hi". }\nLater is Off.');
  assert.deepEqual(state.calls, []);
  assert.match(engine.export(), /Lamp is Lit/);
});

check('commands run and are not kept', () => {
  const { engine, state, tell } = play();
  tell('Narrator says "Hello.".');
  assert.deepEqual(state.calls, ['run Narrator says Hello.']);
  assert.equal(engine.export().includes('says'), false);
});

check('a rule happens at the moment its when becomes true', () => {
  const { engine, state, tell } = play();
  assert.deepEqual(tell(RULE).happened, []);
  assert.deepEqual(engine.update(), []);
  state.hunger = 0.8;
  assert.deepEqual(engine.update(), ['Hungry Letter']);
  assert.deepEqual(engine.update(), []);
  assert.equal(engine.ask('Letter'), 'Letter is on Desk.');
  assert.deepEqual(state.calls, ['run Narrator says Mail.']);
  state.holds = ['Spoon'];
  engine.update();
  state.holds = [];
  assert.deepEqual(engine.update(), ['Hungry Letter']);
  assert.deepEqual(engine.report().happened, ['Hungry Letter', 'Hungry Letter']);
  assert.deepEqual(tell('Cold when { Gotchii has Hunger at least 0.8. } then { Room is Cold. }').happened, ['Cold'], 'true when told');
});

check('rules follow from one another, and those that never end are stopped', () => {
  const { engine, state, tell } = play();
  tell('One when { Lamp is Lit. } then { Chain is Pulled. } Two when { Chain is Pulled. } then { Chain is not Pulled. Bell is Loud. }');
  state.lit = true;
  assert.deepEqual(engine.update(), ['One', 'Two']);
  assert.equal(engine.ask('Bell is Loud'), 'Bell is Loud.');
  tell('Tick when { Coin is Up. } then { Coin is not Up. } Tock when { Coin is not Up. } then { Coin is Up. }');
  const last = engine.report().refused.at(-1);
  assert.match(last.why, /without end/);
  assert(engine.report().happened.length <= 50);
});

check('Limit, Off and On', () => {
  const { engine, state, tell } = play();
  const flick = () => {
    state.lit = false;
    engine.update();
    state.lit = true;
    return engine.update().length;
  };
  tell('Ding when { Lamp is Lit. } then { Bell is Loud. }\nDing has Limit 2.');
  assert.deepEqual([flick(), flick(), flick()], [1, 1, 0]);
  tell('Ding has Limit 9. Ding is Off.');
  assert.equal(flick(), 0);
  assert.deepEqual(tell('Ding is On.').happened, [], 'it waits for the next time');
  assert.equal(flick(), 1);
  assert.doesNotMatch(engine.export(), /Ding is Off/);
  tell('Ding is not On.');
  assert.equal(flick(), 0);
  tell('Above { Ding is not Off. }');
  assert.equal(flick(), 1);
});

check('a rule in a higher layer replaces the one of the same name', () => {
  const { engine, state, tell } = play();
  tell('Low { Ding when { Lamp is Lit. } then { Bell is Loud. } }\nHigh { Ding when { Lamp is Lit. } then { Bell is Soft. } }');
  state.lit = true;
  assert.deepEqual(engine.update(), ['Ding']);
  assert.equal(engine.ask('Bell'), 'Bell is Soft.');
});

check('a rule can turn a layer on; a reset takes it back', () => {
  const { engine, state, tell } = play();
  tell('One { Door is Closed. Next when { Lamp is Lit. } then { Two is On. } }\nTwo { Door is not Closed. Open when { Two is On. } then { Bell is Loud. } }\nTwo is Off.');
  assert.equal(engine.ask('Door is Closed'), 'Door is Closed.');
  state.lit = true;
  assert.deepEqual(engine.update(), ['Next', 'Open']);
  assert.equal(engine.ask('Door is Closed'), 'Door is not Closed.');
  assert.match(engine.export(), /Two is Off\./);
  engine.reset();
  assert.equal(engine.ask('Door is Closed'), 'Door is Closed.');
  assert.deepEqual(engine.update(), ['Next', 'Open']);
  tell('Two is Off.');
  assert.equal(engine.ask('Door is Closed'), 'Door is Closed.', 'told directly, it takes over');
});

check('a moment lasts one update', () => {
  const { engine, tell } = play();
  tell('Ouch when { Toma pokes Gotchii. } then { Gotchii has Pokes 1 more. }');
  engine.moment('Toma pokes Gotchii');
  assert.equal(engine.ask('Toma pokes Gotchii'), 'Toma pokes Gotchii.');
  assert.deepEqual(engine.update(), ['Ouch']);
  assert.equal(engine.ask('Toma pokes Gotchii'), 'Toma does not poke Gotchii.');
  assert.deepEqual(engine.update(), []);
  engine.moment('Toma pokes Gotchii');
  engine.update();
  engine.moment('You poke Gotchii.');
  assert.deepEqual(engine.update(), ['Ouch'], 'again at the very next update');
  assert.equal(engine.ask('Gotchii has Pokes'), 'Gotchii has Pokes 3.');
  assert.throws(() => engine.moment('Toma'), /story/);
});

check('more and less, on the story and on the world', () => {
  const { engine, state, tell } = play();
  tell('Toma has Money 5. Toma has Money 2 less.');
  assert.equal(engine.ask('Toma has Money'), 'Toma has Money 3.');
  tell('Eat when { Lamp is Lit. } then { Gotchii has Hunger 0.1 less. Gotchii has Hunger 0.2 less. Toma has Money 1 less. Toma has Debt 1 less. }');
  state.lit = true;
  engine.update();
  assert.equal(state.hunger, 0.12);
  assert.equal(engine.ask('Toma has Something'), 'Toma has Money 2.\nToma has Debt -1.');
  assert.match(engine.export(), /Toma has Money 3\./);
  state.lit = false;
  engine.update();
  state.lit = true;
  engine.update();
  assert.match(engine.report().refused.at(-1).why, /from 0 to 1/);
  assert.equal(engine.report().refused.at(-1).rule, 'Eat');
  assert.equal(engine.ask('Toma has Money'), 'Toma has Money 1.', 'the rest of the rule is still done');
});

check('conditions: comparisons, not, Something, Nothing', () => {
  const { engine, state, tell } = play();
  state.holds = ['Spoon'];
  tell('Cup has Water 3. Door is not Open.');
  const so = (when) => {
    const { happened } = tell(`Probe when { ${when} } then { Probe is Answered. }`);
    engine.forget('Probe');
    return happened.length === 1;
  };
  for (const yes of ['Cup has Water.', 'Cup has Water 3.', 'Cup has Water at least 3.', 'Cup has Water at most 3.', 'Cup has Water more than 2.', 'Cup has Water less than 4.', 'Cup does not have Water 4.', 'Door is not Open.', 'Window is not Open.', 'Toma holds Something.', 'Something holds Spoon.', 'Nothing holds Fork.', 'Something has Water more than 2.', 'Bowl does not hold Something.', 'You hold Spoon.'])
    assert(so(yes), yes);
  for (const no of ['Cup has Water 4.', 'Cup has Water more than 3.', 'Cup has Water less than 3.', 'Cup has Tea at least 0.', 'Cup does not have Water.', 'Door is Open.', 'Toma holds Nothing.', 'Something is Open.', 'Nothing has Water.', 'Toma does not hold Something.', 'Toma holds Spoon. Toma holds Fork.'])
    assert(!so(no), no);
  assert.equal(engine.tell('Probe when { Cup has Water 5 more. } then { Probe is Answered. }').ok, false);
});

check('new words, and did you mean', () => {
  const { engine, tell } = play();
  const first = tell('Kitchen is Warm. Toma visits Kitchen. Smell when { Kitchen is Warm. } then { Toma sniffs. }');
  assert.deepEqual(first.fresh.map((f) => [f.word, f.kind]), [['Kitchen', 'thing'], ['Warm', 'thing'], ['visits', 'verb'], ['sniffs', 'verb']]);
  const slip = tell('Kichen is Warm. You visit Moon. Smell has Limit 1.');
  assert.deepEqual(slip.fresh, [{ word: 'Kichen', kind: 'thing', near: 'Kitchen' }, { word: 'Moon', kind: 'thing', near: undefined }]);
  const strict = engine.tell('Garden { Toma vists Kitchen. }', { strict: true });
  assert.deepEqual([strict.ok, strict.refused[0].why, strict.refused[0].column], [false, '`vists` is a new word: did you mean `visits`?', 10]);
  assert.equal(engine.tell('Peek when { Lamp is Lit. } then { Toma visits Kitchen. }', { strict: true }).ok, true, 'the name of a rule is not a new word');
  engine.forget('Kichen is Warm.');
  assert.equal(tell('Kichen is Warm.').fresh.length, 1, 'a forgotten word is new again');
  assert.equal(engine.report().fresh.length, 7);
});

check('where a text goes', () => {
  const { engine, tell } = play();
  tell('Base { Wall is Old. }');
  tell('Door is Old.');
  assert.deepEqual(engine.layers()[1].sentences, 2);
  tell('Roof is Old.', { layer: 'the Attic' });
  tell('Base { Floor is Old. } Bed is Old.');
  assert.deepEqual(engine.layers().slice(1, 3).map((l) => [l.name, l.sentences]), [['Base', 3], ['Attic', 2]]);
  for (const bad of ['World { Lamp is Lit. }', 'Nothing { Lamp is Lit. }']) assert.equal(engine.tell(bad).ok, false, bad);
  for (const layer of ['Session', 'attic', '']) assert.equal(engine.tell('Lamp is Old.', { layer }).ok, false, layer);
});

check('forgetting', () => {
  const { engine, state, tell } = play();
  tell(`Base { Wall is Old. ${RULE} }\nTop { Door is not Open. }\nTop is Off. Top speaks "fr".`);
  const no = engine.forget('Door is Open.');
  assert.deepEqual([no.ok, no.refused[0].why], [false, 'the layer `Base` does not say this, but `Top` does']);
  assert.equal(engine.forget('Top { Door is Open. }').ok, true, 'said or denied');
  assert.equal(engine.forget('Top is Off. Top speaks "fr".').ok, true);
  assert.deepEqual([engine.layers()[2].on, engine.layers()[2].language], [true, null]);
  state.hunger = 0.9;
  assert.deepEqual(engine.update(), ['Hungry Letter']);
  assert.equal(engine.forget('Wall is Old. Moon is Old.', { layer: 'Base' }).ok, false);
  assert.equal(engine.ask('Wall is Old'), 'Wall is Old.', 'all or nothing');
  assert.equal(engine.forget('Hungry Letter', { layer: 'Base' }).ok, true);
  assert.equal(engine.export(), 'Base {\n    Wall is Old.\n}\n\nTop { }\n');
  assert.deepEqual(tell(RULE).happened, ['Hungry Letter'], 'forgotten, then told: a new rule');
});

const STORY = `
Base { Door is Closed. Letter has Text "Hello, 'you'". Lamp is Lit. Ding has Limit 1.
  Ding when { Toma pokes Gotchii. } then { Toma has Money 2 more. Narrator says "Ding". } }
Episode 2 { Door is not Closed. }
French { Letter has Text "Bonjour". }
Episode 2 is Off. French speaks "fr".`;

check('export, then load into another game', () => {
  const a = play();
  a.tell(STORY);
  const b = play();
  assert.equal(b.engine.load(a.engine.export()).ok, true);
  assert.equal(b.engine.export(), a.engine.export());
  assert.deepEqual(b.engine.layers(), a.engine.layers());
  assert.deepEqual(b.state.calls, ['set Lamp is Lit']);
  for (const { engine } of [a, b]) {
    for (const expected of [['Ding'], []]) {
      engine.moment('Toma pokes Gotchii');
      assert.deepEqual(engine.update(), expected);
    }
  }
  for (const lang of ['en', 'fr']) {
    a.state.lang = b.state.lang = lang;
    for (const asked of ['Door', 'Letter', 'Lamp', 'Toma', 'Something is Closed', 'Toma has Money', 'Ding', 'French']) assert.equal(b.engine.ask(asked), a.engine.ask(asked), asked);
  }
  assert.equal(a.engine.ask('Toma has Money'), 'Toma has Money 2.');
});

check('load replaces the whole story or nothing', () => {
  const { engine, tell } = play();
  tell(STORY);
  const before = engine.export();
  assert.equal(engine.load('Other { Wall is Old. } oops').ok, false);
  assert.equal(engine.export(), before);
  assert.equal(engine.load('Other { Wall is Old. }').ok, true);
  assert.deepEqual(pile(engine), ['Other']);
  assert.equal(engine.load('').ok, true);
  assert.deepEqual([pile(engine), engine.export()], [[], '']);
});

check('save and restore', () => {
  const a = play();
  a.tell(`${STORY} ${RULE}`);
  a.state.hunger = 0.9;
  a.engine.moment('Toma pokes Gotchii');
  assert.deepEqual(a.engine.update(), ['Ding', 'Hungry Letter']);
  const data = JSON.parse(JSON.stringify(a.engine.save()));
  const b = play();
  b.state.hunger = 0.9;
  b.engine.restore(data);
  assert.deepEqual(b.state.calls, [], 'nothing is set again');
  assert.deepEqual(b.engine.save(), a.engine.save());
  b.engine.moment('Toma pokes Gotchii');
  assert.deepEqual(b.engine.update(), [], 'the limit is reached, and the other was already true');
  assert.deepEqual(b.state.calls, []);
  assert.equal(b.engine.ask('Toma has Money'), 'Toma has Money 2.');
  assert.equal(b.engine.ask('Letter is on Desk'), 'Letter is on Desk.');
  const kept = JSON.stringify(b.engine.save());
  for (const bad of [null, {}, { ...data, format: 99 }, { ...data, story: 'oops' }, { ...data, session: 'X {' }, { ...data, rules: [{}] }]) assert.throws(() => b.engine.restore(bad), /cannot be read/);
  assert.equal(JSON.stringify(b.engine.save()), kept);
  b.engine.reset();
  assert.equal(b.engine.ask('Toma has Money'), 'Toma does not have Money.');
  assert.deepEqual(b.engine.update(), ['Hungry Letter'], 'after a reset it is new');
});

check('what is known and offered, and who listens', () => {
  const { engine, tell } = play();
  const heard = [];
  const off = engine.on((event) => heard.push(event.name ?? event.type));
  tell('Attic { Lamp is Old. Ding when { Lamp is Old. } then { Bell is Loud. } }');
  engine.reset();
  engine.load('');
  off();
  tell('Lamp is Old.');
  assert.deepEqual(heard, ['told', 'Ding', 'reset', 'loaded']);
  tell('Attic { Ding when { Lamp is Old. } then { Bell is Loud. } }');
  const lines = engine.words().split('\n');
  for (const line of ['Lamp is Lit. // reported, settable', 'Something says. // command', 'Toma pokes Gotchii. // moment', 'Attic // thing, layer', 'Ding // thing, rule', 'You // another name of Toma', 'holds // verb']) assert(lines.includes(line), line);
});

check('mistakes on the side of the code', () => {
  const { engine, state } = play();
  for (const bad of ['Lamp', 'Lamp is not Lit', 'Lamp has Size 3', 'Lamp is Lit. Lamp is Old.']) assert.throws(() => engine.bind(bad, {}), /story/, bad);
  assert.throws(() => engine.bind('Something likes Something', { read: () => [] }), /one place/);
  engine.bind('Radio is On', { read: () => { throw new Error('no radio'); } });
  state.holds = ['big-spoon', 'Spoon', 'Room 2'];
  engine.update();
  engine.update();
  assert.equal(engine.ask('Toma holds Something'), 'Toma holds Spoon.');
  assert.deepEqual(engine.report().refused.map((r) => r.why).filter((why) => /no radio|cannot write/.test(why)).length, 3, 'each said once');
});

check('what can be set but not read is kept by the story', () => {
  const { engine, tell } = play();
  const set = [];
  engine.bind('Gotchii has Pace', { set: (f) => set.push(f.value) });
  tell('Gotchii has Pace 2. Gotchii has Pace 1 more. Slow when { Gotchii has Pace 3. } then { Gotchii has Pace 1 less. }');
  assert.deepEqual(set, [2, 3, 2]);
  assert.equal(engine.ask('Gotchii has Pace'), 'Gotchii has Pace 2.');
});

check('Off is not On, for anything', () => {
  const { engine, state, tell } = play();
  let on = true;
  const given = [];
  engine.bind('Radio is On', { read: () => on, set: (f) => (given.push([f.object, f.not]), (on = !f.not)) });
  assert.deepEqual(tell('Radio is Off.').accepted, ['Radio is Off.']);
  assert.deepEqual([given, on], [[['On', true]], false]);
  assert.equal(engine.ask('Radio is On'), 'Radio is Off.');
  assert.equal(engine.ask('Radio is Off'), 'Radio is Off.');
  tell('Hush when { Lamp is Lit. Radio is not Off. } then { Radio is Off. Heater is Off. }\nCold when { Heater is Off. Radio is Off. Lamp is Lit. } then { Room is Cold. }');
  tell('Radio is On. Heater is On.');
  state.lit = true;
  assert.deepEqual(engine.update(), ['Hush', 'Cold']);
  assert.deepEqual(given, [['On', true], ['On', false], ['On', true]]);
  tell('Fan is On. Fan is Off.');
  assert.equal(engine.ask('Fan'), 'Fan is Off.');
  assert.match(engine.export(), /Fan is Off\./);
});

const PLACES = 'Desk is a Place. Floor is a Place. Shelf is a Place.';

check('a thing is in one Place at a time', () => {
  const { engine, tell } = play();
  tell(`Base { ${PLACES} Letter is on the Desk. Letter is in Danger. }`);
  tell('Letter is on the Floor.');
  assert.equal(engine.ask('Letter'), 'Letter is in Danger.\nLetter is on Floor.', 'removed from its own layer');
  tell('Letter is on the Table. Letter is in Love.');
  assert.equal(engine.ask('Letter is on Floor'), 'Letter is on Floor.', 'what is no Place moves nothing');
  tell('Chapter { Letter is at the Desk. }');
  assert.equal(engine.export().split('Chapter {')[1], '\n    Letter is at Desk.\n    Letter is not on Floor.\n}\n', 'denied where a lower layer says it');
  tell('Base { Letter is on the Shelf. }');
  assert.deepEqual(['Desk', 'Floor', 'Shelf'].map((place) => engine.ask(`Something is on ${place}`) || engine.ask(`Something is at ${place}`)), ['Letter is at Desk.', '', ''], 'the higher layer still wins');
  tell('Chapter is Off.');
  assert.equal(engine.ask('Letter is on Shelf'), 'Letter is on Shelf.');
  tell('Chapter is On.');
  const other = play();
  other.tell(engine.export());
  assert.equal(other.engine.export(), engine.export(), 'the text is settled');
  engine.move('Chapter', 0);
  assert.deepEqual(['Letter is on Shelf', 'Letter is at Desk'].map(engine.ask), ['Letter is on Shelf.', 'Letter is not at Desk.']);
});

check('a rule moves a thing, telling moves it back', () => {
  const { engine, state, tell } = play();
  tell(`${PLACES} Letter is on the Desk. Drop when { Lamp is Lit. } then { Letter is on the Floor. } Lift when { Letter is on the Floor. Bell is Loud. } then { Letter is on the Shelf. }`);
  state.lit = true;
  engine.update();
  assert.equal(engine.ask('Something is on Something'), 'Letter is on Floor.');
  tell('Bell is Loud.');
  assert.equal(engine.ask('Something is on Something'), 'Letter is on Shelf.');
  assert.match(engine.export(), /Letter is on Desk\./, 'the story text is as it was');
  tell('Letter is on the Desk.');
  assert.equal(engine.ask('Something is on Something'), 'Letter is on Desk.');
  tell('Toma is at the Floor.');
  assert.equal(state.at, 'Floor');
  assert.equal(engine.ask('Toma is at Something'), 'Toma is at Floor.', 'the world answers');
});

check('telling takes over from what the rules changed', () => {
  const { engine, state, tell } = play();
  tell('Toma has Money 5. Spend when { Lamp is Lit. } then { Toma has Money 2 less. Door is Open. }');
  state.lit = true;
  engine.update();
  assert.equal(engine.ask('Toma has Money'), 'Toma has Money 3.');
  tell('Toma has Money 1 more. Toma has Money 1 more.');
  assert.equal(engine.ask('Toma has Money'), 'Toma has Money 5.', 'counted from what was so');
  state.lit = false;
  engine.update();
  state.lit = true;
  engine.update();
  assert.equal(engine.forget('Toma has Money.').ok, true);
  assert.equal(engine.ask('Toma has Money'), 'Toma does not have Money.');
  assert.equal(engine.load('Door is not Open.').ok, true);
  assert.equal(engine.ask('Door is Open'), 'Door is not Open.');
});

check('a moment that is told happens once', () => {
  const { engine, state, tell } = play();
  tell('Ouch when { Toma pokes Gotchii. } then { Gotchii has Pokes 1 more. }');
  const answer = tell('You poke Gotchii.');
  assert.deepEqual([answer.accepted, answer.happened], [['You pokes Gotchii.'], ['Ouch']]);
  assert.doesNotMatch(engine.export(), /pokes Gotchii\.\n(?! {8})/);
  assert.equal(engine.ask('Toma pokes Gotchii'), 'Toma does not poke Gotchii.');
  assert.deepEqual(engine.update(), []);
  assert.deepEqual(tell('Toma pokes Gotchii.').happened, ['Ouch'], 'and again');
  tell('Nudge when { Lamp is Lit. } then { Toma pokes Gotchii. }');
  state.lit = true;
  assert.deepEqual(engine.update(), ['Nudge', 'Ouch']);
  assert.deepEqual(engine.update(), []);
  assert.equal(engine.ask('Gotchii has Pokes'), 'Gotchii has Pokes 3.');
  assert.doesNotMatch(engine.save().session, /pokes/);
  assert.match(engine.tell('Toma does not poke Gotchii.').refused[0].why, /not denied/);
  assert.deepEqual(tell('Later { Toma pokes Gotchii. } Later is Off.').happened, []);
});

check('a command in a when is refused', () => {
  const { engine } = play();
  const answer = engine.tell('Echo when { Lamp is Lit. Narrator says "Hi". } then { Bell is Loud. }');
  assert.deepEqual([answer.ok, answer.refused.length, answer.refused[0].column], [false, 1, 26]);
  assert.match(answer.refused[0].why, /^`Something says` is a command/);
});

const LINES = `
Fever {
  Not Looking Good
      is a Line,
      has Text "Oh, you don't look so good…"
      when { Gotchii has a Fever. Toma is at the Front. }
      then { Toma says "Let's see." Toma wants to go to the Nursery. }
  Off We Go is a Line, has Text "Off we go."
      when { Toma wants to go to the Nursery. }
      then { Toma is at the Nursery. Toma does not want to go to the Nursery. }
  Shrug is a Line then { Toma has Shrugs 1 more. }
  Noted when { Toma says Not Looking Good. } then { Diary is Open. }
}`;

check('lines are offered while their when holds, and happen when said', () => {
  const { engine, state, tell } = play();
  const names = () => engine.lines().map((l) => l.name);
  assert.deepEqual(tell(LINES).happened, []);
  assert.deepEqual(engine.lines(), [{ name: 'Shrug', text: '' }]);
  assert.deepEqual(tell('Gotchii has a Fever.').happened, []);
  assert.deepEqual(engine.lines()[0], { name: 'Not Looking Good', text: "Oh, you don't look so good…" });
  assert.deepEqual([engine.update(), engine.update(), state.calls], [[], [], []], 'never by itself');
  state.at = 'Desk';
  assert.deepEqual(names(), ['Shrug']);
  const no = engine.say('Not Looking Good');
  assert.deepEqual([no.ok, no.happened], [false, []]);
  assert.match(no.why, /not on offer now: it waits for `Toma is at Front\.`/);
  state.at = 'Front';
  const heard = [];
  const off = engine.on((event) => heard.push([event, state.calls.length]));
  assert.deepEqual(engine.say('Not Looking Good'), { ok: true, why: null, happened: ['Not Looking Good', 'Noted'] });
  off();
  assert.deepEqual(heard, [
    [{ type: 'moment', text: 'Toma says Not Looking Good.' }, 0],
    [{ type: 'line', name: 'Not Looking Good', text: "Oh, you don't look so good…" }, 0],
    [{ type: 'rule', name: 'Not Looking Good' }, 1],
    [{ type: 'rule', name: 'Noted' }, 1],
  ]);
  assert.equal(engine.ask('Toma says Not Looking Good'), 'Toma does not say Not Looking Good.', 'gone after');
  assert.deepEqual(names(), ['Not Looking Good', 'Off We Go', 'Shrug']);
  assert.deepEqual(engine.say('off we go').happened, ['Off We Go']);
  assert.equal(state.at, 'Nursery');
  assert.deepEqual(names(), ['Shrug']);
  assert.deepEqual([engine.say('Shrug').ok, engine.say('Shrug').ok], [true, true]);
  assert.equal(engine.ask('Toma has Shrugs'), 'Toma has Shrugs 2.');
});

check('lines: Limit, Off, unknown, another speaker', () => {
  const { engine, tell } = play();
  tell(`${LINES} Shrug has Limit 1. Heard when { Gotchii says Shrug. } then { Diary is Open. }`);
  assert.deepEqual(engine.say('the Shrug', { by: 'Gotchii' }).happened, ['Shrug', 'Heard']);
  assert.deepEqual(engine.lines(), []);
  assert.match(engine.say('Shrug').why, /reached its Limit/);
  tell('Shrug has Limit 5. Shrug is Off.');
  assert.deepEqual(engine.lines(), []);
  assert.match(engine.say('Shrug').why, /is Off/);
  tell('Shrug is On.');
  assert.equal(engine.lines().length, 1);
  assert.match(engine.say('Moon').why, /no line called `Moon`/);
  assert.match(engine.say('oops').why, /no line called/);
  assert.match(engine.say('Noted').why, /is a rule, not a Line/);
  assert.match(engine.say('Shrug', { by: 'x' }).why, /somebody/);
  tell('Fever is Off.');
  assert.match(engine.say('Shrug').why, /layers that count now/);
  assert.match(engine.tell('Bare then { Bell is Loud. }').refused[0].why, /has no `when`/);
});

check('a line is also said by telling it, or by a rule', () => {
  const { engine, state, tell } = play();
  tell(LINES);
  assert.deepEqual(tell('Toma says Shrug.').happened, ['Shrug']);
  assert.deepEqual(tell('Toma says Not Looking Good.').happened, ['Noted'], 'heard, but it was not on offer');
  tell('Sigh when { Lamp is Lit. } then { Toma says Shrug. }');
  state.lit = true;
  assert.deepEqual(engine.update(), ['Sigh', 'Shrug']);
  assert.deepEqual(engine.update(), []);
  assert.doesNotMatch(engine.export().split('Noted')[0], /says Shrug/);
});

check('lines survive a story written out, and a saved game', () => {
  const a = play();
  a.tell(`${LINES} Gotchii has a Fever. Shrug has Limit 1.\nFrench { Not Looking Good has Text "Oh là." }\nFrench speaks "fr".`);
  a.engine.say('Shrug');
  const b = play();
  assert.deepEqual(b.engine.load(a.engine.export()).refused, []);
  assert.equal(b.engine.export(), a.engine.export());
  assert.deepEqual(b.engine.lines().map((l) => l.name), ['Not Looking Good', 'Shrug'], 'a new game');
  a.engine.say('Not Looking Good');
  const c = play();
  c.engine.restore(JSON.parse(JSON.stringify(a.engine.save())));
  assert.deepEqual(c.engine.lines(), a.engine.lines());
  assert.deepEqual(c.engine.lines().map((l) => l.name), ['Not Looking Good', 'Off We Go']);
  assert.deepEqual(c.engine.update(), []);
  c.state.lang = 'fr';
  assert.equal(c.engine.lines()[0].text, 'Oh là.');
});

check('what the world already says may be said', () => {
  const e = createEngine();
  e.bind('Desk is Place', { read: () => true });
  e.bind('Toma holds Something', { read: () => [] });
  e.update();
  assert.equal(e.tell('Desk is a Place. Kitchen is a Place.').ok, true);
  assert.equal(e.tell('Toma does not hold the Sponge.').ok, true);
  const no = e.tell('Toma holds the Sponge.');
  assert.equal(no.ok, false);
  assert.match(no.refused[0].why, /cannot make Toma hold Sponge/);
});

const BED = `Night {
  Tuck Him In is a Story, has Text "Tuck him in", has Ending "He is asleep."
  Good Night is a Line, has Text "Time for bed, you."
      when { Toma is at the Front. Tuck Him In is not Played. }
      then { Tuck Him In is Begun. Toma says "Settle." Toma has Yawns 1 more. }
  Lights Out is a Beat of Tuck Him In, has Text "Put the lamp out" when { Lamp is not Lit. }
  Fed is a Beat of Tuck Him In, has Text "Feed him" when { Gotchii has Hunger less than 0.2. } then { Toma has Pride 1 more. }
  Sigh when { Tuck Him In is Resolved. } then { Toma has Sighs 1 more. }
  Sweep is a Story. Broom is a Line, has Text "Sweep." when { Lamp is Lit. } then { Sweep is Begun. }
  Swept is a Beat of Sweep when { Floor is Clean. }
}
French { Tuck Him In has Text "Le border", has Ending "Il dort." Lights Out has Text "Éteindre". }
French speaks "fr".`;
/** The pretend world with that story, the lamp lit. */
function bed() {
  const all = play();
  all.state.lit = true;
  all.tell(BED);
  const { engine } = all;
  return { ...all, names: () => engine.lines().map((l) => l.name), done: () => engine.act().beats.filter((b) => b.done).map((b) => b.name) };
}

check('act: open, then on stage; a beat happens once, only while its story is begun, and stays done', () => {
  const { engine, state, names, done } = bed();
  assert.deepEqual(engine.act(), { phase: 'open', story: null, text: '', ending: '', beats: [] });
  state.lit = false;
  assert.deepEqual(engine.update(), [], 'not begun');
  state.lit = true;
  engine.update();
  assert.deepEqual(names(), ['Good Night', 'Broom']);
  assert.deepEqual(engine.say('Good Night'), { ok: true, why: null, happened: ['Good Night'] });
  const beats = [{ name: 'Lights Out', text: 'Put the lamp out', done: false }, { name: 'Fed', text: 'Feed him', done: false }];
  assert.deepEqual(engine.act(), { phase: 'stage', story: 'Tuck Him In', text: 'Tuck him in', ending: 'He is asleep.', beats });
  assert.equal(engine.ask('Tuck Him In is Begun'), 'Tuck Him In is Begun.');
  assert.deepEqual(engine.update(), []);
  state.lit = false;
  assert.deepEqual([engine.update(), done(), engine.ask('Something is Done')], [['Lights Out'], ['Lights Out'], 'Lights Out is Done.']);
  state.lit = true;
  assert.deepEqual([engine.update(), done()], [[], ['Lights Out']]);
  state.lit = false;
  assert.deepEqual(engine.update(), [], 'once');
  state.lang = 'fr';
  assert.deepEqual([engine.act().text, engine.act().ending, engine.act().beats[0].text], ['Le border', 'Il dort.', 'Éteindre']);
});

check('act: a beat that is so already when its story begins happens at once', () => {
  const { engine, state, done } = bed();
  state.lit = false;
  engine.update();
  assert.deepEqual(engine.say('Good Night').happened, ['Good Night', 'Lights Out']);
  assert.deepEqual(done(), ['Lights Out']);
});

check('act: one story an act, resolved with its last beat; the end counts it as played', () => {
  const { engine, state, tell, names } = bed();
  engine.say('Good Night');
  assert.deepEqual(names(), [], 'no line that begins a story');
  assert.match(engine.say('Broom').why, /one story an act/);
  tell('Sweep is Begun.');
  assert.equal(engine.act().story, 'Tuck Him In', 'does nothing');
  assert.match(engine.endAct().why, /not resolved/);
  Object.assign(state, { lit: false, hunger: 0.1 });
  assert.deepEqual(engine.update(), ['Lights Out', 'Fed', 'Sigh']);
  assert.equal(engine.act().phase, 'epilogue');
  assert.equal(engine.ask('Tuck Him In').split('\n').filter((l) => /Begun|Resolved|Played/.test(l)).join(' '), 'Tuck Him In is Begun. Tuck Him In is Resolved.');
  state.lit = true;
  assert.deepEqual(names(), [], 'nor in the epilogue');
  assert.match(engine.begin('Sweep').why, /one story an act/);
  assert.match(engine.giveUp().why, /resolved already/);
  assert.equal(engine.endAct().ok, true);
  engine.update();
  assert.equal(engine.act().phase, 'open');
  assert.equal(engine.ask('Tuck Him In is Resolved. Something is Done. Something is Begun. Tuck Him In is Played. Tuck Him In has Plays.'), 'Tuck Him In is not Resolved.\nTuck Him In is Played.\nTuck Him In has Plays 1.');
  assert.deepEqual(names(), ['Broom']);
  assert.match(engine.endAct().why, /no story was played/);
  assert.equal(engine.begin('tuck him in').ok, true);
  assert.equal(engine.resolve().ok, true);
  engine.endAct();
  assert.deepEqual(engine.stories(), [{ name: 'Tuck Him In', text: 'Tuck him in', plays: 2 }, { name: 'Sweep', text: '', plays: 0 }]);
  assert.equal(engine.ask('Toma has Sighs'), 'Toma has Sighs 2.');
});

check('act: its end is a moment, heard while the story is still on the stage', () => {
  const { engine, tell } = bed();
  engine.bind('Act ends');
  engine.bind('Day ends');
  tell('Curtain when { Act ends. Tuck Him In is Begun. Tuck Him In is Resolved. Fed is Done. } then { Toma has Curtains 1 more. } Dusk when { Day ends. } then { Toma has Days 1 more. }');
  const end = (...moments) => {
    engine.begin('Tuck Him In');
    engine.resolve();
    return engine.endAct(moments).happened;
  };
  assert.deepEqual(end('Act ends.'), ['Curtain']);
  assert.deepEqual(engine.update(), []);
  assert.deepEqual(end('Act ends.', 'Day ends.'), ['Curtain', 'Dusk']);
  assert.equal(engine.ask('Toma has Curtains. Toma has Days. Tuck Him In has Plays. Act ends.'), 'Toma has Curtains 2.\nToma has Days 1.\nTuck Him In has Plays 2.\nAct does not end.');
});

check('act: given up, it is not played, and the act is open again', () => {
  const { engine, state, names } = bed();
  assert.match(engine.giveUp().why, /no story/);
  engine.say('Good Night');
  state.lit = false;
  engine.update();
  assert.equal(engine.giveUp().ok, true);
  state.lit = true;
  assert.deepEqual([engine.act().phase, names(), engine.ask('Something is Done')], ['open', ['Good Night', 'Broom'], '']);
  assert.equal(engine.ask('Tuck Him In is Played'), 'Tuck Him In is not Played.');
});

check('act: what a text may say of it, and what it may not', () => {
  const { engine, state, tell } = bed();
  for (const [text, why] of [['Lights Out is Done.', /cannot make Lights Out be Done/], ['Tuck Him In is Played.', /be Played/], ['Tuck Him In has Plays 3.', /have Plays/], ['Tuck Him In is not Begun.', /only the player/], ['Tuck Him In is not Resolved.', /only the player/]]) {
    assert.match(engine.tell(text).refused[0].why, why);
    assert.match(engine.tell(`Bad when { Lamp is Lit. } then { ${text} }`).refused[0].why, why);
  }
  assert.match(engine.tell('Lights Out is Begun.').refused[0].why, /not a Story/);
  assert.match(engine.tell('Sweep is Resolved.').refused[0].why, /not on the stage/);
  assert.match(engine.tell('Lonely when { Lamp is Lit. }').refused[0].why, /no `then/);
  assert.match(engine.load('Lonely when { Lamp is Lit. }').refused[0].why, /no `then/);
  assert.match(engine.tell('Hollow is a Beat of Sweep then { Bell is Loud. }').refused[0].why, /no `when`/);
  // A text that is refused has begun nothing.
  assert.equal(engine.tell('Dance is a Story. Dance is Begun. Gotchii has Hunger 5.').ok, false);
  assert.equal(engine.act().phase, 'open');
  // A story without beats is resolved by a rule only; a new one can begin in the text that tells it.
  tell('Dance is a Story. Dance is Begun. Enough when { Gotchii has Hunger 1. } then { Dance is Resolved. }');
  engine.update();
  assert.deepEqual([engine.act().phase, engine.act().story], ['stage', 'Dance']);
  state.hunger = 1;
  engine.update();
  assert.equal(engine.act().phase, 'epilogue');
  engine.load('Lamp is Old.');
  assert.deepEqual([engine.act().phase, engine.stories()], ['open', []], 'the story was taken away');
});

check('act: its words are free for whatever is neither a Story nor a Beat', () => {
  const { engine, state, tell, names } = bed();
  tell('Homework is Done. Moon is Begun. Match is not Resolved. Record is Played, has Plays 3.');
  assert.equal(engine.ask('Homework is Done. Moon is Begun. Match is Resolved. Record has Plays'), 'Homework is Done.\nMoon is Begun.\nMatch is not Resolved.\nRecord has Plays 3.');
  assert.deepEqual([engine.act().phase, engine.ask('Something is Done')], ['open', 'Homework is Done.']);
  // In rules too: they are asked, said, denied, and hold no line back.
  tell('Homework is not Done. Study is a Line, has Text "Study." when { Homework is not Done. } then { Homework is Done. Moon is not Begun. Match is Begun. }');
  engine.say('Good Night');
  assert.deepEqual(names(), ['Study'], 'its `Begun` begins no story');
  assert.equal(engine.say('Study').ok, true);
  assert.equal(engine.ask('Homework is Done. Moon is Begun. Match is Begun'), 'Homework is Done.\nMoon is not Begun.\nMatch is Begun.');
  assert.equal(engine.act().story, 'Tuck Him In');
  // They stay with the story, saved and restored.
  const other = play();
  other.engine.restore(JSON.parse(JSON.stringify(engine.save())));
  assert.equal(other.engine.ask('Homework is Done'), 'Homework is Done.');
  // Of what is a Story or a Beat, whichever comes first in the text, only the engine speaks.
  assert.match(engine.tell('Chore is Done. Chore is a Beat of Sweep when { Lamp is Lit. }').refused[0].why, /cannot make Chore be Done/);
  assert.match(engine.tell('New { Tale is Played. Tale is a Story. }').refused[0].why, /be Played/);
  tell('Homework is a Story.');
  assert.equal(engine.ask('Homework is Done'), 'Homework is not Done.', 'from then on');
  assert.equal(state.calls.some((call) => /Done|Begun/.test(call)), false);
});

const HANDS = `Shed {
  Hammer is a Tool. Saw is a Tool. Nail is Bent.
  Picking is an Action when { Toma takes Something. It is a Tool. Toma has Hands more than 0. }
      then { Toma carries It. It is Gone. Toma has Hands 1 less. }
  Laying is an Action when { Toma lays Something on the Bench. Toma carries It. } then { Toma does not carry It. Toma has Hands 1 more. }
  Open Door is an Action when { Toma pushes the Door. Door is not Open. } then { Door is Open. }
  Shut Door is an Action when { Toma pushes the Door. Door is Open. } then { Door is not Open. }
  Looking is an Action when { Toma looks around. }
  Creak when { Toma pushes the Door. Door is Open. } then { Toma has Creaks 1 more. }
  Heavy when { Toma lays the Hammer on the Bench. } then { Bench is Dented. }
  Elsewhere when { Toma lays the Hammer on the Floor. } then { Floor is Dented. }
  Toma has Hands 1.
}`;

check('actions: a sentence is done by its Action, or refused with what it needs', () => {
  const { engine, tell } = play();
  tell(HANDS);
  assert.deepEqual(engine.actions().map(({ sentence }) => sentence), ['Toma takes Hammer.', 'Toma takes Saw.', 'Toma pushes Door.', 'Toma looks around.']);
  assert.deepEqual(engine.perform('Toma takes the Hammer.'), { ok: true, why: null, action: 'Picking', missing: null, happened: ['Picking'] });
  assert.equal(engine.ask('Toma carries Something. Hammer is Gone. Toma has Hands. Toma takes Hammer'), 'Toma carries Hammer.\nHammer is Gone.\nToma has Hands 0.\nToma does not take Hammer.');
  const { ok, action, missing } = engine.perform('Toma takes the Saw.');
  assert.deepEqual([ok, action, missing], [false, 'Picking', 'Toma has Hands more than 0.']);
  assert.equal(engine.perform('Toma takes the Nail.').missing, 'Nail is Tool.');
  assert.match(engine.perform('Toma eats the Nail.').why, /no Action for `Toma eats Nail\.`/);
  assert.match(engine.perform('Toma lays the Hammer on the Floor.').why, /no Action/);
  for (const text of ['Toma does not take the Saw.', 'Toma takes Something.', 'Toma takes', 'Saw is a Tool. Nail is a Tool.', 'Saw', '']) assert.equal(engine.perform(text).ok, false, text);
  assert.deepEqual(engine.perform('Toma lays the Hammer on the Bench.').happened, ['Laying', 'Heavy'], 'where it is laid counts');
  assert.equal(engine.ask('Floor is Dented'), 'Floor is not Dented.');
});

check('actions: of two for one sentence the one that can happen does, once; a rule sees what it did', () => {
  const { engine, tell } = play();
  tell(HANDS);
  assert.deepEqual(engine.perform('Toma pushes the Door.').happened, ['Open Door', 'Creak']);
  assert.deepEqual(engine.perform('Toma pushes the Door.').happened, ['Shut Door']);
  assert.equal(engine.perform('Toma pushes the Door.', { by: 'Shut Door' }).missing, 'Door is Open.');
  // Said by a rule, it is only heard; switched off or used up, it is not there to be done.
  tell('Wind when { Bell is Loud. } then { Toma pushes the Door. }');
  engine.bind('Toma pushes Something');
  tell('Bell is Loud.');
  assert.equal(engine.ask('Door is Open'), 'Door is not Open.');
  tell('Open Door has Limit 1. Picking is Off.');
  assert.match(engine.perform('Toma pushes the Door.').why, /Limit/);
  assert.match(engine.perform('Toma takes the Saw.').why, /is Off/);
  assert.deepEqual(engine.actions().map(({ name }) => name), ['Looking']);
  assert.deepEqual(engine.deeds()[0], { name: 'Picking', deed: 'Toma takes Something.', needs: ['It is Tool.', 'Toma has Hands more than 0.'] });
});

check('act: ticked and unticked by hand, resolved at once', () => {
  const { engine, state, tell, done } = bed();
  assert.match(engine.tick('Fed').why, /no story/);
  engine.begin('Tuck Him In');
  assert.match(engine.tick('Swept').why, /not a beat of `Tuck Him In`/);
  assert.deepEqual(engine.tick('Fed').happened, ['Fed']);
  assert.deepEqual([engine.tick('Fed').happened, done(), engine.ask('Toma has Pride')], [[], ['Fed'], 'Toma has Pride 1.']);
  state.lit = false;
  engine.update();
  assert.equal(engine.act().phase, 'epilogue');
  engine.tick('Lights Out', false);
  assert.deepEqual([engine.update(), engine.act().phase, done()], [[], 'stage', ['Fed']], 'it waits for the next time');
  state.lit = true;
  engine.update();
  state.lit = false;
  assert.deepEqual(engine.update(), ['Lights Out', 'Sigh']);
  engine.tick('Fed', false);
  tell('Fed is Off.');
  engine.update();
  assert.deepEqual([engine.act().phase, engine.act().beats.length], ['epilogue', 1], 'a beat that is Off is not awaited');
  assert.match(engine.resolve().why, /already/);
});

check('act: saved in the middle, and an older saved game', () => {
  const a = bed();
  a.engine.begin('Sweep');
  a.engine.resolve();
  a.engine.endAct();
  a.engine.say('Good Night');
  a.state.lit = false;
  a.engine.update();
  const data = JSON.parse(JSON.stringify(a.engine.save()));
  const b = play();
  b.engine.restore(data);
  assert.deepEqual([b.engine.act(), b.engine.stories(), b.engine.save()], [a.engine.act(), a.engine.stories(), a.engine.save()]);
  assert.deepEqual(b.engine.update(), []);
  assert.equal(b.engine.rollback('line').ok, true, 'and what one can go back to');
  assert.deepEqual([b.engine.act().phase, b.engine.stories()[1].plays], ['open', 1]);
  for (const act of [{ story: 3 }, { story: null, resolved: true, done: [], plays: [] }, 'x']) assert.throws(() => b.engine.restore({ ...data, act }), /act is not in order/);
  const { act, marks, ...old } = data;
  b.engine.restore(old);
  assert.equal(b.engine.act().phase, 'open');
  a.engine.reset('played');
  assert.deepEqual([a.engine.act().phase, a.engine.stories()[1].plays], ['stage', 0]);
  a.engine.reset('session');
  assert.deepEqual([a.engine.act().phase, a.engine.ask('Toma has Yawns')], ['stage', 'Toma does not have Yawns.']);
  a.engine.reset();
  assert.equal(a.engine.act().phase, 'open');
});

check('rollback: before the last lines, one by one, and to the beginning of the act', () => {
  const { engine, state, tell, done } = bed();
  state.hour = 9;
  engine.reset();
  tell('Hum is a Line then { Toma has Hums 1 more. } Noise when { Toma has Hums 2. } then { Toma has Noise 1 more. }');
  assert.match(engine.rollback('line').why, /no line/);
  assert.match(engine.rollback('week').why, /`act` or/);
  engine.say('Good Night');
  state.lit = false;
  state.hour = 10;
  engine.say('Hum');
  assert.deepEqual(engine.say('Hum').happened, ['Hum', 'Noise']);
  state.hour = 11;
  assert.deepEqual(engine.rollback('line'), { ok: true, why: null, happened: [] });
  assert.equal(engine.ask('Toma has Hums. Toma has Noise.'), 'Toma has Hums 1.\nToma does not have Noise.');
  assert.deepEqual([state.hour, engine.say('Hum').happened], [10, ['Hum', 'Noise']]);
  engine.rollback('line');
  engine.rollback('line');
  assert.deepEqual([engine.ask('Toma has Hums'), engine.act().phase], ['Toma does not have Hums.', 'stage']);
  engine.rollback('line');
  assert.deepEqual([state.hour, engine.act().phase, engine.ask('Toma has Yawns'), engine.rollback('line').ok], [9, 'open', 'Toma does not have Yawns.', false]);

  engine.begin('Tuck Him In');
  engine.resolve();
  state.hour = 12;
  engine.endAct();
  state.hour = 15; // what ends the act moves the clock, and the next one begins there
  engine.update();
  engine.begin('Sweep');
  state.hour = 20;
  assert.equal(engine.rollback('act').ok, true);
  assert.deepEqual([engine.act().phase, state.hour, engine.stories().map((s) => s.plays), done()], ['open', 15, [1, 0], []]);
  assert.deepEqual(engine.update(), []);
});

check('why: the first sentence that is not so, and what else is in the way', () => {
  const { engine, state, tell } = bed();
  state.lit = false;
  const one = (name) => {
    const { ok, holds, missing, because, kind } = engine.why(name);
    return [kind, ok, holds, missing, because];
  };
  assert.deepEqual(one('Good Night'), ['line', true, true, null, null]);
  assert.deepEqual(one('Broom'), ['line', false, false, 'Lamp is Lit.', 'when']);
  assert.match(engine.why('Broom').why, /waits for `Lamp is Lit\.`/);
  assert.deepEqual(one('Fed'), ['beat', false, false, 'Gotchii has Hunger less than 0.2.', 'story']);
  assert.deepEqual(one('Lights Out'), ['beat', false, true, null, 'story']);
  assert.deepEqual(one('Sigh'), ['rule', false, false, 'Tuck Him In is Resolved.', 'when']);
  assert.deepEqual(one('Moon'), [null, false, false, null, 'unknown']);
  state.at = 'Desk';
  assert.equal(engine.why('Good Night').missing, 'Toma is at Front.', 'the first of them');
  engine.begin('Tuck Him In');
  assert.deepEqual(one('Good Night'), ['line', false, false, 'Toma is at Front.', 'stage']);
  assert.equal(one('Lights Out')[4], 'done');
  tell('Fed is Off. Good Night has Limit 0.');
  assert.deepEqual([one('Fed')[4], one('Good Night')[4]], ['off', 'limit']);
  assert.deepEqual(engine.why().map(({ name }) => name), ['Good Night', 'Lights Out', 'Fed', 'Broom', 'Swept']);
});

check('the ground under a story, and facts said as a rule says them', () => {
  const engine = createEngine();
  assert(engine.lay('Room { Lamp is On, has Text "the lamp". Bed is a Place. Bed Middle is a Mark of the Bed. Click when { Toma pokes the Lamp. } then { Lamp is Off. } }').ok);
  engine.bind('Toma pokes Something', {});
  assert(engine.load('Tale { Lamp is Old. }').ok);
  assert.deepEqual(engine.layers().map(({ name }) => name), ['World', 'Room', 'Tale', 'Session', 'Moment']);
  assert.equal(engine.layers()[1].kind, 'ground');
  assert(engine.tell('Door is Shut.').ok);
  assert.match(engine.export({ own: true }), /Tale \{[\s\S]*Door is Shut\./, 'what is told goes to the story');
  assert.doesNotMatch(engine.export({ own: true }), /Room/);
  assert.match(engine.export(), /Room \{/);
  assert.deepEqual(engine.facts(), ['Bed Middle is Mark of Bed.', 'Bed is Place.', 'Door is Shut.', 'Lamp is Old.', 'Lamp is On.']);
  assert.deepEqual(engine.texts(), { Lamp: { text: 'the lamp', description: '' } });
  const heard = [];
  engine.on((event) => event.type === 'moment' && heard.push(event.text));
  assert.deepEqual(engine.enact('Toma pokes the Lamp. Door is Open.'), { ok: true, why: null, refused: [], happened: ['Click'] });
  assert.deepEqual([heard, engine.ask('Lamp is Off')], [['Toma pokes Lamp.'], 'Lamp is Off.']);
  assert.equal(engine.enact('Door is Red. Lamp').ok, false);
  assert.doesNotMatch(engine.facts().join(), /Red/, 'all of it or none');
  const saved = engine.save({ own: true });
  const again = createEngine();
  again.lay('Room { Lamp is On. Window is Dark. }');
  again.restore(saved);
  assert.deepEqual([again.ask('Lamp is Off'), again.ask('Window is Dark'), again.ask('Lamp is Old')], ['Lamp is Off.', 'Window is Dark.', 'Lamp is Old.'], 'another ground lies under what was saved');
});

check('fast enough for every frame', () => {
  const { engine, tell } = play();
  for (let i = 0; i < 60; i++) engine.bind(`Thing${i} has Size`, { read: () => i });
  tell('Tale is a Story. Tale is Begun.');
  tell(Array.from({ length: 20 }, (_, i) => `Beat${i} is a Beat of Tale when { Thing${i} has Size more than 99. }`).join('\n'));
  tell(Array.from({ length: 60 }, (_, i) => `Rule${i} when { Thing${i} has Size more than 99. Something has Size 7. } then { Bell is Loud. }`).join('\n'));
  engine.update();
  const start = performance.now();
  for (let i = 0; i < 300; i++) engine.update();
  const each = (performance.now() - start) / 300;
  console.log(`    ${each.toFixed(3)} ms per update, 60 bindings, 60 rules and 20 beats`);
  assert(each < 3, `${each} ms`);
});

console.log(process.exitCode ? 'story engine: some checks FAILED' : `story engine: ${count} checks passed`);
