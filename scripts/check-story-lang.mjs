#!/usr/bin/env bun
/** The story language (docs/STORY.md part 2): reading, the messages for mistakes, writing back. No browser. */
import assert from 'node:assert/strict';
import { nearest, parse, parseThing, sentence, serialize, thingId, verbId } from '../src/story/lang.js';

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

/** The statements of a text that has to be right. */
function read(text) {
  const { statements, errors } = parse(text);
  assert.deepEqual(errors, [], text);
  return statements;
}
/** A fact as [subject, verb, object, value], with `not` in front of a denied verb. */
const short = (f) => [f.subject, (f.not ? 'not ' : '') + f.verb, f.object, f.value];
const facts = (text) => read(text).map(short);
const only = (text) => {
  const all = facts(text);
  assert.equal(all.length, 1, text);
  return all[0];
};
/** Meaning alone: no places, no source, identities instead of labels. */
const meaning = (s) =>
  s.kind === 'fact'
    ? [thingId(s.subject), s.not, verbId(s.verb), s.object && thingId(s.object), s.compare, s.value, s.change]
    : s.kind === 'rule'
      ? [thingId(s.name), s.when.map(meaning), s.then.map(meaning)]
      : [thingId(s.name), s.statements.map(meaning)];
/** The mistakes of a text as `line:column message`. */
const wrong = (text) => parse(text).errors.map((e) => `${e.line}:${e.column} ${e.message}`);
function fails(text, at, message) {
  const all = wrong(text);
  assert.equal(all.length, 1, `${text}\n${all.join('\n')}`);
  assert(all[0].startsWith(`${at} `), `${text}\n${all[0]}, expected at ${at}`);
  assert.match(all[0], message);
}

check('1  a thing is a run of capitalised words', () => {
  assert.deepEqual(only('Hungry Letter is on Desk Lamp.'), ['Hungry Letter', 'is on', 'Desk Lamp', undefined]);
  assert.deepEqual(only('Tōma visits Café Été.'), ['Tōma', 'visits', 'Café Été', undefined]);
  assert.deepEqual(only('To\u0304ma sleeps.'), ['Tōma', 'sleeps', null, undefined]);
  assert.deepEqual(only('Room_2 is near Door7.'), ['Room_2', 'is near', 'Door7', undefined]);
  assert.equal(thingId('  Desk   LAMP '), thingId('Desk Lamp'));
});

check('1  a whole number belongs to a name before a verb or a brace only', () => {
  assert.deepEqual(only('Episode 2 is Off.'), ['Episode 2', 'not is', 'On', undefined]);
  assert.equal(read('Episode 2 { Lamp is Lit. }')[0].name, 'Episode 2');
  assert.equal(read('Letter 2 when { A Lamp is Lit. } then { Letter 2 sleeps. }')[0].name, 'Letter 2');
  assert.deepEqual(only('Toma has Money 5 more.'), ['Toma', 'has', 'Money', 5]);
  assert.deepEqual(only('Toma is in Room 2.'), ['Toma', 'is in', 'Room', 2]);
});

check('2  a verb is the lowercase words between', () => {
  assert.deepEqual(only('Letter belongs to Mother.'), ['Letter', 'belongs to', 'Mother', undefined]);
  assert.deepEqual(only('Toma\n   is   looking\nat Desk.'), ['Toma', 'is looking at', 'Desk', undefined]);
});

check('3  values: numbers, true, false, text', () => {
  assert.deepEqual(only('Gotchii has Hunger 0.7.'), ['Gotchii', 'has', 'Hunger', 0.7]);
  assert.deepEqual(only('Room has Warmth -3.'), ['Room', 'has', 'Warmth', -3]);
  assert.deepEqual(only('Toma has Money 0.'), ['Toma', 'has', 'Money', 0]);
  assert.deepEqual(only('Door has Lock true.'), ['Door', 'has', 'Lock', true]);
  assert.deepEqual(only('Bell rings false'), ['Bell', 'rings', null, false]);
  assert.deepEqual(only('Narrator says "Hello. You, there { }"'), ['Narrator', 'says', null, 'Hello. You, there { }']);
  assert.deepEqual(only(`Narrator says 'She said "no".'.`), ['Narrator', 'says', null, 'She said "no".']);
  assert.deepEqual(only(`Narrator says 'Don't go.'.`), ['Narrator', 'says', null, "Don't go."]);
  assert.deepEqual(only('Letter has Text "one\n\ntwo // three".'), ['Letter', 'has', 'Text', 'one\n\ntwo // three']);
  assert.deepEqual(only('Narrator says "".'), ['Narrator', 'says', null, '']);
});

check('3  the second thing may be left out', () => assert.deepEqual(only('Gotchii sleeps.'), ['Gotchii', 'sleeps', null, undefined]));

check('4  a period or an empty line ends the sentence, a line break does not', () => {
  assert.equal(facts('Gotchii sleeps. Toma waits.').length, 2);
  assert.equal(facts('Gotchii sleeps\n\nToma waits').length, 2);
  assert.equal(facts('Gotchii sleeps\r\n  \r\nToma waits').length, 2);
  assert.deepEqual(only('Gotchii\nholds\nSpoon'), ['Gotchii', 'holds', 'Spoon', undefined]);
  assert.deepEqual(only('Toma holds // a comment is not an empty line\n// nor this\nSpoon'), ['Toma', 'holds', 'Spoon', undefined]);
  assert.deepEqual(facts('Toma has Money 5.Gotchii has Hunger 0.5.').map((f) => f[3]), [5, 0.5]);
});

check('4  a text that ends like a sentence ends the one it is in', () => {
  for (const end of ['.', '!', '?', '…']) assert.deepEqual(facts(`Toma says "Come on${end}" Lamp is Lit.`), [['Toma', 'says', null, `Come on${end}`], ['Lamp', 'is', 'Lit', undefined]]);
  fails('Toma says "Come on" Lamp is Lit.', '1:21', /is a period missing/);
});

check('4  a comma keeps the subject', () => {
  assert.deepEqual(facts('Letter is on the Desk, is from Mother,\n has Text "Call me, please.", is not Open.'), [
    ['Letter', 'is on', 'Desk', undefined],
    ['Letter', 'is from', 'Mother', undefined],
    ['Letter', 'has', 'Text', 'Call me, please.'],
    ['Letter', 'not is', 'Open', undefined],
  ]);
});

check('5  articles are never part of a name or of a verb', () => {
  assert.deepEqual(only('The Letter is on the Desk Lamp.'), ['Letter', 'is on', 'Desk Lamp', undefined]);
  assert.deepEqual(only('the Letter is a Secret.'), ['Letter', 'is', 'Secret', undefined]);
  assert.deepEqual(only('An Apple is in A Bowl.'), ['Apple', 'is in', 'Bowl', undefined]);
  assert.deepEqual(only('Theo has Vitamin A.'), ['Theo', 'has', 'Vitamin A', undefined]);
  fails('Toma holds A.', '1:12', /alone is not a name/);
});

check('6  a verb is the same however it is conjugated', () => {
  const same = (...forms) => assert.equal(new Set(forms.map(verbId)).size, 1, forms.map((f) => `${f}=${verbId(f)}`).join(' '));
  same('holds', 'hold', 'does not hold', 'do not hold', "doesn't hold", "don't hold");
  same('is', 'are', 'am', "isn't", "aren't", 'is not');
  same('has', 'have', 'does not have', "doesn't have", "hasn't", 'do not have');
  same('is on', 'are on the', 'is not on');
  same('washes', 'wash');
  same('carries', 'carry', 'does not carry');
  same('dies', 'die');
  same('plays with', 'play with');
  same('presses', 'press');
  same('closes', 'close');
  same('goes', 'go');
  same('does', 'do');
  same('can swim', "can't swim", 'cannot swim');
  for (const [a, b] of [['hops', 'hopes'], ['is on', 'is in'], ['looks at', 'looks'], ['cares', 'cars'], ['was', 'is']]) assert.notEqual(verbId(a), verbId(b));
  assert.deepEqual(only('You hold the Spoon.'), ['You', 'holds', 'Spoon', undefined]);
  assert.deepEqual(only('Toma held Spoon.'), ['Toma', 'held', 'Spoon', undefined]);
});

check('7  not denies', () => {
  assert.deepEqual(only('Lamp is not Lit.'), ['Lamp', 'not is', 'Lit', undefined]);
  assert.deepEqual(only('Toma does not hold the Spoon.'), ['Toma', 'not holds', 'Spoon', undefined]);
  assert.deepEqual(only("They don't hold Spoon."), ['They', 'not holds', 'Spoon', undefined]);
  assert.deepEqual(only('They don’t sleep.'), ['They', 'not sleeps', null, undefined]);
  assert.deepEqual(only('Lamp is not on the Desk.'), ['Lamp', 'not is on', 'Desk', undefined]);
  assert.deepEqual(only('Toma does not do Magic.'), ['Toma', 'not does', 'Magic', undefined]);
});

check('8  Something and Nothing are things', () => {
  assert.deepEqual(only('Toma holds Something.'), ['Toma', 'holds', 'Something', undefined]);
  assert.deepEqual(only('Nothing is Lit.'), ['Nothing', 'is', 'Lit', undefined]);
});

check('9  numbers compare and change in words', () => {
  for (const compare of ['more than', 'less than', 'at least', 'at most']) {
    const [fact] = read(`Gotchii has Hunger ${compare} 0.7.`);
    assert.deepEqual([fact.verb, fact.object, fact.compare, fact.value], ['has', 'Hunger', compare, 0.7]);
  }
  const [bare] = read('Gotchii weighs at least 3.');
  assert.deepEqual([bare.verb, bare.object, bare.compare, bare.value], ['weighs', null, 'at least', 3]);
  assert.deepEqual([read('Toma has Money 5 more.')[0].change, read('Toma has Money 5 less, sleeps.')[0].change], ['more', 'less']);
  assert.equal(read('Toma is at least Happy.')[0].compare, undefined);
  fails('Toma has Money more than Gotchii.', '1:26', /number has to come after `more than`/);
  fails('Toma has Money more than 5 more.', '1:28', /cannot both compare/);
});

check('10  a rule has a name, a when and a then', () => {
  const text = `Hungry Letter
    when { Gotchii has Hunger more than 0.7. Toma holds Nothing. }
    then { Letter is on the Desk. Narrator says "Something slid under the door." }`;
  const [rule] = read(text);
  assert.deepEqual([rule.kind, rule.name, rule.when.length, rule.then.length, rule.text], ['rule', 'Hungry Letter', 2, 2, text]);
  assert.deepEqual(meaning(rule), meaning(read(text.replace(/\s+/g, ' ').replace('} then', '}, then'))[0]));
  assert.deepEqual(meaning(rule), meaning(read(text.replace(/\n/g, '\n\n'))[0]));
  assert.equal(read('Bedroom { Wake when { Toma sleeps } then { Lamp is Lit }. Lamp is Old. }')[0].statements.length, 2);
  fails('Wake when { Toma sleeps. }, Lamp is Lit.', '1:29', /no `then/);
  fails('Wake when { Toma sleeps. } them { Lamp is Lit. }', '1:28', /no `then/);
  fails('Wake when Toma sleeps.', '1:11', /after `when`/);
  fails('Wake when { } then { Lamp is Lit. }', '1:11', /`when` of `Wake` is empty/);
  fails('Wake when { Bed { Toma sleeps. } } then { Lamp is Lit. }', '1:13', /holds only sentences/);
});

check('11  a layer is a name and a group of sentences', () => {
  const [layer, fact] = read('Bedroom {\n Lamp is Lit, is Old\n}\nBedroom is Off.');
  assert.deepEqual([layer.kind, layer.name, layer.statements.length, fact.subject], ['layer', 'Bedroom', 2, 'Bedroom']);
  assert.deepEqual(read('Empty { }')[0].statements, []);
  fails('House { Bedroom { Lamp is Lit. } }', '1:9', /inside another/);
  fails('House {\n Lamp is Lit.', '1:7', /never closed/);
  fails('Lamp is Lit. }', '1:14', /closes nothing/);
});

check('12  comments', () => {
  assert.equal(facts('// one\nLamp is Lit. /* Lamp is Old.\n\n */ Lamp /* the big one */ is Warm. // end').length, 2);
  assert.deepEqual(only('Page has Address "http://here".'), ['Page', 'has', 'Address', 'http://here']);
  fails('Lamp is Lit. /* open', '1:14', /comment is never closed/);
});

check('13  Off is not On, for anything', () => {
  for (const text of ['Radio is Off.', 'Radio is not On.', 'the Radio is Off', "Radio isn't On."]) assert.deepEqual(only(text), ['Radio', 'not is', 'On', undefined]);
  for (const text of ['Radio is On.', 'Radio is not Off.']) assert.deepEqual(only(text), ['Radio', 'is', 'On', undefined]);
  assert.deepEqual(only('Off is Old.'), ['Off', 'is', 'Old', undefined]);
  assert.deepEqual(only('Radio has Off.'), ['Radio', 'has', 'Off', undefined]);
  assert.equal(serialize(read('Radio is not On. Radio is not Off. Lamp is not on Desk.')), 'Radio is Off.\nRadio is On.\nLamp is not on Desk.\n');
  const [rule] = read('Hush when { Radio is Off. } then { Lamp is Off. }');
  assert.deepEqual([...rule.when, ...rule.then].map(short), [['Radio', 'not is', 'On', undefined], ['Lamp', 'not is', 'On', undefined]]);
});

check('15  what is said of a rule can stand before its when, and a when can be left out', () => {
  const text = `Not Looking Good
    is a Line,
    has Text "Oh, you don't look so good…"
    when { Gotchii has a Fever. Toma is at the Desk. }
    then { Toma says "…Let's see." Toma wants to go to the Nursery. }`;
  const apart = `Not Looking Good is a Line. Not Looking Good has Text "Oh, you don't look so good…".
    Not Looking Good when { Gotchii has a Fever. Toma is at the Desk. } then { Toma says "…Let's see.". Toma wants to go to the Nursery. }`;
  for (const same of [text, text.replace(/\n(?= *(when|then))/g, '\n\n'), text.replace('…"\n', '…",\n'), `Episode { ${text} }`]) {
    const all = read(same);
    assert.deepEqual((all[0].kind === 'layer' ? all[0].statements : all).map(meaning), read(apart).map(meaning), same);
  }
  const all = read(text);
  assert.equal(serialize(read(serialize(all))), serialize(all));
  const bare = read('Shrug is a Line, has Text "Oh well." then { Toma sighs. } Lamp is Lit.');
  assert.deepEqual([bare.length, bare[2].kind, bare[2].when, bare[2].then.length], [4, 'rule', [], 1]);
  assert.equal(serialize([bare[2]]), 'Shrug\n    then {\n        Toma sighs.\n    }\n');
  assert.deepEqual(read('Shrug then { Toma sighs. }')[0].when, []);
  assert.deepEqual(only('Toma leaves then.'), ['Toma', 'leaves then', null, undefined]);
  fails('Lamp is Lit\nWake when { Toma sleeps. } then { Lamp is Old. }', '2:1', /period missing before `Wake`/);
  fails('Wake when { Shrug is a Line then { Lamp is Lit. } } then { Lamp is Old. }', '1:13', /holds only sentences/);
});

check('mistakes are said with their place, and the rest is still read', () => {
  fails('gotchii sleeps.', '1:1', /start with a thing, written with a capital letter/);
  fails('Lamp is Lit.\n  5 is Lit.', '2:3', /start with a thing/);
  fails('Gotchii.', '1:1', /a verb has to follow/);
  fails('Gotchii "x".', '1:9', /a verb, in lowercase, has to come between/);
  fails('Gotchii the Spoon.', '1:13', /a verb is missing/);
  fails('Toma holds Spoon and Fork.', '1:18', /ended after `Spoon`/);
  fails('Toma has Money 5 Gotchii sleeps.', '1:18', /ended before `Gotchii`/);
  fails('Toma holds Spoon, Gotchii sleeps.', '1:19', /after a comma comes another verb/);
  fails('Toma holds Spoon, and sleeps.', '1:19', /leave out `and`/);
  fails('Gotchii has Hunger 0,7.', '1:21', /write 0\.7/);
  fails("Toma's Desk is Old.", '1:1', /apostrophe/);
  fails('Jean-Pierre sleeps.', '1:5', /hyphen/);
  fails('Narrator says “Hello”', '1:15', /straight quotes/);
  fails('Toma is Happy!', '1:14', /no meaning/);
  fails('Narrator says "Hello.\nLamp is Lit.', '1:15', /text is never closed/);
  const { statements, errors } = parse('Lamp is Lit. oops here. Toma sleeps.\n\nBad when { x. Toma waits. } then { Lamp is Old. }\nBowl is Full.');
  assert.deepEqual([statements.length, errors.map((e) => `${e.line}:${e.column}`)], [4, ['1:14', '3:12']]);
});

check('parse never throws', () => {
  const bits = ['Lamp', 'is', 'Lit', '.', ',', '{', '}', 'when', 'then', '"', "'", '5', '-', '\n\n', 'The', 'the', 'not', 'more', 'than', '/*', '//', '!', '2nd', '\\', ' '];
  let seed = 7;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 20000; i++) {
    const text = Array.from({ length: 1 + random(14) }, () => bits[random(bits.length)]).join(random(2) ? ' ' : '');
    const { statements, errors } = parse(text);
    if (errors.length) continue;
    assert.deepEqual(read(serialize(statements)).map(meaning), statements.map(meaning), text);
  }
  for (const odd of [undefined, null, 5, '', '\0', '😀 is Lit.']) parse(odd);
});

check('places and source', () => {
  const [a, b] = read('\n  Lamp is Lit, is Old.');
  assert.deepEqual([a.line, a.column, a.text, b.line, b.column, b.text], [2, 3, 'Lamp is Lit', 2, 16, 'is Old']);
});

const SAMPLE = `
// everything at once
the Lamp isn't Lit, is on the Desk, has Weight 1.50, has Label 'The "big" one'.
You hold the Spoon. They do not hold the Bowl. Toma cannot swim. Toma held Fork. Toma did not wait.
Gotchii has Hunger more than 0.70. Toma has Money 5 more. Toma has Debt -0.0000001.
Narrator says "Two
   lines, and it's \\"fine\\" \\\\". Door has Lock false.
Episode 2 { A Lamp is not on the Desk.
  Hungry Letter when { Something is Lit. Toma does not have Money at least 3. } then { Toma carries Letter, washes Bowl, goes Home. }
}
Empty { }
Alone when { Toma sleeps } then { Lamp is not Lit }
Episode 2 is Off. French speaks "fr".`;

check('16  a beat is of a story, its facts before its `when`, with or without a `then`', () => {
  const text = `Tuck Him In is a Story, has Text "Tuck him in", has Ending "Asleep."
    Lights Out
        is a Beat of the Tuck Him In,
        has Text "Put the lamp out"
        when { Lamp is Off. }

    Hush is a Beat of Tuck Him In when { Radio is Off. } then { Toma says "Hush." }`;
  const all = read(text);
  assert.deepEqual(all.map((s) => s.kind), ['fact', 'fact', 'fact', 'fact', 'fact', 'rule', 'fact', 'rule']);
  assert.deepEqual(short(all[3]), ['Lights Out', 'is Beat of', 'Tuck Him In', undefined]);
  assert.deepEqual([all[5].name, all[5].when.length, all[5].then, all[7].then.length], ['Lights Out', 1, [], 1]);
  assert.deepEqual(read(`Night { ${text} }`)[0].statements.map(meaning), all.map(meaning));
  const written = serialize(all);
  assert.deepEqual(read(written).map(meaning), all.map(meaning));
  assert.equal(serialize(read(written)), written);
  assert.deepEqual(only('Hush is not a Beat of Tuck Him In.'), ['Hush', 'not is Beat of', 'Tuck Him In', undefined]);
  assert.equal(sentence(read('Hush isn\'t a Beat of Tuck Him In')[0]), 'Hush is not Beat of Tuck Him In.');
  assert.deepEqual(only('This is a Beat.'), ['This', 'is', 'Beat', undefined]);
  assert.equal(verbId('is Beat of'), verbId('are a beat of'));
  assert.deepEqual(read('Hush when { Radio is Off. } Lamp is Lit.').map((s) => s.kind), ['rule', 'fact']);
  assert.deepEqual(read('Hush when { Radio is Off. } the Lamp is Lit.').map((s) => s.kind), ['rule', 'fact']);
  fails('Hush is a Beat of.', '1:18', /name of a story/);
  fails('Hush is a Cat of Mother.', '1:15', /should have ended after `Cat`/);
});

check('round trip', () => {
  const first = read(SAMPLE);
  const text = serialize(first);
  assert.deepEqual(read(text).map(meaning), first.map(meaning));
  assert.equal(serialize(read(text)), text, 'canonical text stays as it is');
});

check('canonical text', () => {
  const again = (text) => serialize(read(text));
  assert.equal(again('the Lamp is not Lit'), 'Lamp is not Lit.\n');
  assert.equal(again("Toma don't hold the Spoon"), 'Toma does not hold Spoon.\n');
  assert.equal(again('You hold Spoon, have Money 5.50'), 'You holds Spoon.\nYou has Money 5.5.\n');
  assert.equal(again('Toma does not carry Bowl, isn’t near Desk, does not have Money.'), 'Toma does not carry Bowl.\nToma is not near Desk.\nToma does not have Money.\n');
  assert.equal(again(`Toma says 'a "b"'. Toma says 'c'.`), `Toma says 'a "b"'.\nToma says "c".\n`);
  assert.equal(
    again('Bedroom { Lamp is Lit. Wake when { Toma sleeps. } then { Lamp is Old. } }'),
    'Bedroom {\n    Lamp is Lit.\n\n    Wake\n        when {\n            Toma sleeps.\n        }\n        then {\n            Lamp is Old.\n        }\n}\n',
  );
  const number = (value) => sentence({ subject: 'It', verb: 'has', object: 'Size', value });
  assert.deepEqual([1e21, 1.5e-7, -2e-9, -0, 0.1].map(number).map((s) => s.slice(12, -1)), ['1000000000000000000000', '0.00000015', '-0.000000002', '0', '0.1']);
});

check('any text comes back as it was', () => {
  for (const value of ['\\', '\\\\"', `a'b"c`, `'"`, `"it's"`, `"\\'`, 'x\\', '\\n', `"' '`, `é'é"`]) {
    const line = sentence({ subject: 'Narrator', verb: 'says', object: null, value });
    assert.equal(read(`${line} Lamp is Lit.`)[0].value, value, line);
  }
});

check('a thing alone, and did you mean', () => {
  assert.deepEqual(['the Desk Lamp', 'Episode 2.', 'Lamp is Lit', 'lamp', '', 'A'].map(parseThing), ['Desk Lamp', 'Episode 2', null, null, null, null]);
  const words = ['Kitchen', 'Desk', 'Toma', 'Gotchii'];
  assert.deepEqual(['Kichen', 'Dekk', 'Tōma', 'Gotchi', 'Moon', 'Kitchen'].map((w) => nearest(w, words)), ['Kitchen', 'Desk', 'Toma', 'Gotchii', undefined, undefined]);
});

check('rule 17: where, after the second thing', () => {
  const [fact] = read('Toma puts the Brush on the Desk.');
  assert.deepEqual([fact.verb, fact.object, fact.prep, fact.where, sentence(fact)], ['puts', 'Brush', 'on', 'Desk', 'Toma puts Brush on Desk.']);
  assert.equal(serialize(read('Toma does not put the Hot Sponge in the Tin Basin, sees Mother at the Door "today".')), 'Toma does not put Hot Sponge in Tin Basin.\nToma sees Mother at Door "today".\n');
  assert.equal(read('Toma puts Something on the Desk.')[0].where, 'Desk');
  assert.equal('where' in read('Toma puts the Brush.')[0], false);
  assert.equal(parse('Brush is a Tool on the Desk.').errors.length, 1, 'not after `is`');
  assert.equal(parse('Toma puts the Brush on the desk.').errors.length, 1);
});

check('rule 19: a mark of a place', () => {
  const [fact] = read('Desk Left is a Mark of the Desk.');
  assert.deepEqual([fact.verb, fact.object, sentence(fact)], ['is Mark of', 'Desk', 'Desk Left is Mark of Desk.']);
  assert.deepEqual(read(sentence(fact)).map(sentence), [sentence(fact)]);
  assert.match(parse('Desk Left is a Mark of desk.').errors[0].message, /the name of a place/);
});

console.log(process.exitCode ? 'story language: some checks FAILED' : `story language: ${count} checks passed`);
