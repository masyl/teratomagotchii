#!/usr/bin/env bun
/** The game played as text (docs/TOLD.md part 9): the desk, a story from its line to its end, every choice of lines, in English and French. No browser. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse } from '../src/story/lang.js';
import { createPlay } from '../src/story/play.js';
import { createTeller, TOLD } from '../src/story/teller.js';
import { alone, stories } from './lib/texts.mjs';

let count = 0;
async function check(name, fn) {
  try {
    await fn();
    count += 1;
    console.log(`ok  ${name}`);
  } catch (err) {
    process.exitCode = 1;
    console.error(`FAIL  ${name}\n${err.stack}`);
  }
}

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const world = alone;
const { visitor } = stories;

/** A game at its first prompt; `type` gives what is answered as one text, `log` is all that was printed. */
function game({ story, lang = 'en' } = {}) {
  const play = createPlay({ world, lang });
  let opening = [];
  if (story) {
    const { ok, refused, telling } = play.open(story);
    assert.deepEqual([ok, refused], [true, []]);
    opening = telling;
  }
  const teller = createTeller(play, { lang });
  const log = [teller.start(opening)];
  const type = (text) => {
    log.push(teller.enter(text));
    return log.at(-1).join('\n');
  };
  const is = (text) => play.engine.ask(text) === text;
  return { play, teller, log, type, is, number: (what) => play.engine.ask(`Gotchii has ${what}`).match(/[\d.]+(?=\.$)/)?.[0] };
}

await check('the desk alone: looking', () => {
  const { log, type } = game();
  const first = log[0].join('\n');
  assert.match(first, /Toma's desk/);
  assert.match(first, /On the desk: Gotchii, the sponge, .*the radio\./);
  assert.match(first, /Your hand is free\.\nThe lamp is lit\./);
  assert.equal(type('look'), log[0].slice(0, -1).join('\n'), 'the same without the hint');
  for (const text of ['look at brush', 'LOOK AT THE BRUSH.', 'x brush', 'examine  the   Brush', 'look brush']) assert.match(type(text), /^A flat wooden brush/, text);
  assert.match(type('look at mush'), /^A bowl of mush/);
  assert.match(type('look at him'), /a little hungry\.\nHe is filthy.*\nHis hair hangs in knots/);
  type('take brush');
  assert.match(type('look'), /On the desk: Gotchii, the sponge, the towel, the spoon,.*\nYou hold the brush\./);
});

await check('the desk alone: the calendar', () => {
  const { log, type } = game();
  assert.match(log[0].join('\n'), /A calendar hangs on the wall/);
  assert.doesNotMatch(log[0].join('\n'), /On the desk: .*calendar/, 'it hangs there, and does not lie on it');
  assert.match(type('look at the calendar'), /^A calendar from the drugstore.*\nToday is \w+, December 24\.\nThe next day with a circle is \w+, December 25\.\nBeside it, in pen: “His bath”\.$/);
  assert.match(type('x date'), /Today is/);
  assert.equal(type('take calendar'), 'The calendar stays on its nail.');
  assert.match(game({ lang: 'fr' }).type('regarde le calendrier'), /Aujourd'hui, c'est le \S+ 24 décembre\./);
});

await check('the desk alone: another day on the calendar, typed', () => {
  const { type, play } = game();
  const day = () => play.time().date;
  assert.match(type('do'), /\d+\. Turn the calendar to …\n/);
  assert.match(type('calendar'), /^December 2026\. Today is Thursday, December 24\.\nCircled: 2 Rent, 6 Pills, .*25 His bath\.\nType a day of this month, 1 to 31, .*January 2027.*November 2026/);
  assert.equal(type('30'), 'You turn the calendar. It is Wednesday, December 30 now.');
  assert.match(type('next month'), /^January 2027\. Today is Wednesday, December 30\./);
  assert.match(type('next month'), /^February 2027.*\n.*\n.* 1 to 28,/);
  assert.equal(day(), '2026-12-30', 'a page that is turned is no other day');
  assert.match(type('last month'), /^January 2027/);
  assert.match(type('2'), /It is Saturday, January 2 now\.\nThe day is circled\. Beside it, in pen: “Rent”\.$/);
  for (const [typed, id] of [['turn the calendar to december 30', '2026-12-30'], ['set the date to January 5th', '2027-01-05'], ['12', '2027-01-12'], ['calendar 29 february 2028', '2028-02-29']]) {
    type(typed);
    assert.equal(day(), id, typed);
  }
  assert.match(type('calendar march 2030'), /^March 2030/);
  assert.match(type('april 3'), /April 3 now/);
  for (const none of ['calendar 31', 'calendar february 30', 'calendar 5 6', 'calendar to the moon']) assert.match(type(none), /^There is no “.+” on the calendar\.$/, none);
  assert.equal(day(), '2030-04-03');
  assert.match(type('use calendar'), /^April 2030/);
  type('go to bed');
  for (const typed of ['calendar', 'turn the calendar to 5', 'next month']) assert.equal(type(typed), 'You cannot get to the calendar from here.');
  const story = game({ story: visitor });
  for (const typed of ['calendar', 'turn the calendar to 5']) assert.equal(story.type(typed), "Not now. While there is a story, the day is the story's.");
  assert.doesNotMatch(story.type('do'), /calendar to/);
  const french = game({ lang: 'fr' });
  assert.match(french.type('calendrier'), /^Décembre 2026\. Aujourd’hui, c’est le jeudi 24 décembre\.\nEncerclés : 2 Loyer/);
  assert.match(french.type('mois suivant'), /^Janvier 2027/);
  assert.match(french.type('1'), /C'est maintenant le vendredi 1er janvier\.$/);
  french.type('mettre le calendrier au 14 février');
  assert.equal(french.play.time().date, '2027-02-14');
});

await check('the desk alone: washing him until he is clean, and drying him', () => {
  const { type, is, number } = game();
  assert.equal(number('Dirt'), '0.6');
  assert.match(type('wash gotchii'), /You need the sponge in your hand, and wet/);
  type('take the sponge');
  assert.match(type('wash gotchii'), /The sponge is dry\. Dip it in the basin first/);
  assert.equal(number('Dirt'), '0.6', 'a refusal changes nothing');
  type('use sponge on basin');
  assert.equal(is('Sponge is Wet.'), true);
  let washes = 0;
  while (number('Dirt') !== '0') {
    assert.match(type('wash gotchii'), /squelches/);
    assert((washes += 1) < 10);
  }
  assert.deepEqual([washes, is('Gotchii is Washed.'), number('Wetness')], [3, true, '0.75']);
  assert.match(type('wash him'), /The sponge is dry again/);
  assert.match(type('wash him'), /The sponge is dry\./);
  assert.match(type('put the sponge on the desk'), /You put the sponge on the desk/);
  assert.equal(is('Sponge is on Desk.'), true);
  type('take towel');
  while (number('Wetness') !== '0') type('dry gotchii');
  assert.match(type('look at gotchii'), /He is clean/);
});

await check('the desk alone: feeding, brushing, hands, the lamp and the radio', () => {
  const { type, is, number } = game();
  type('take spoon');
  type('dip spoon in bowl');
  assert.match(type('use spoon on gotchii'), /slurps/);
  assert.deepEqual([number('Hunger'), is('Spoon is Loaded.'), is('Gotchii is Fed.')], ['0.3', false, true]);
  assert.match(type('take brush'), /Your hand is full/);
  assert.match(type('stroke gotchii'), /Your hand is full/);
  type('put spoon');
  type('take brush');
  assert.match(type('brush gotchii'), /purrs/);
  assert.equal(number('Tangle'), '0.35');
  type('drop the brush');
  assert.match(type('stroke him'), /coos/);
  assert.match(type('poke gotchii'), /squeaks/);
  assert.match(type('turn off the lamp'), /The lamp is out/);
  assert.equal(is('Lamp is Off.'), true);
  assert.match(type('turn lamp off'), /It is so already/);
  assert.match(type('look'), /The lamp is out\. It is dim/);
  assert.match(type('use lamp'), /The lamp is lit/);
  assert.match(type('turn on the radio'), /music/);
  assert.match(type('turn gotchii inside out'), /smooth ball/);
  assert.equal(number('Fatigue'), '0');
  type('take brush');
  assert.match(type('brush gotchii'), /He is inside out/);
  assert.match(type('turn gotchii back'), /He blinks/);
});

await check('what cannot be done says why, and what is not understood shows what can be', () => {
  const { type, play } = game();
  assert.match(type('take the lamp'), /^The lamp stays on the desk\.$/);
  assert.match(type('take the kite'), /There is no “kite” here/);
  assert.match(type('put the brush'), /You do not hold the brush/);
  assert.equal(type('brush the lamp'), 'That would do nothing.');
  assert.match(type('sing a song'), /I do not know how to “sing a song”\.\nWhat you can do:\n1\. /);
  assert.match(type('99'), /There is no number 99/);
  assert.match(type(''), /^What you can do:/);
  const [, brush] = /(\d+)\. Take the brush/.exec(type('take'));
  assert.match(type(brush), /You take the brush/);
  assert.equal(type('end'), 'No story is under way.');
  assert.equal(type('say'), 'Toma has nothing to say just now.');
  const { ok, why, refusal } = play.do('Toma takes the Kite.');
  assert.deepEqual([ok, why, refusal], [false, 'there is no `Kite` here', '']);
  assert.match(play.do('Toma eats the Brush.').why, /no Action/);
  assert.match(type('take'), /^Your hand is full/);
  assert.match(type('put'), /You put the brush on the desk/, 'there is only that to put');
  assert.equal(type('put'), 'You cannot do that now.');
  assert.match(type('look at the towel'), /folded in four/);
  assert.match(type('take it'), /You take the towel/);
  assert.equal(type('quit'), 'Goodbye.');
  assert.equal(type('look'), '');
});

await check('actions(): sentences that all can be done; what changed comes back as sentences', () => {
  const { play } = game();
  const taken = play.do('Toma takes the Sponge.');
  assert.deepEqual([taken.ok, taken.telling, taken.changed], [true, [{ kind: 'told', text: 'You take the sponge.' }], ['Toma holds Sponge.', 'Sponge is not on Desk.']]);
  const inHand = play.actions();
  assert(inHand.some(({ text }) => text === 'Put the sponge on the desk') && !inHand.some(({ text }) => /^Take/.test(text)));
  for (const { sentence, text } of inHand) assert(text && !text.includes('…'), sentence);
  for (const { sentence, name } of game().play.actions()) assert.equal(game().play.do(sentence, { by: name }).ok, true, sentence);
});

const EN = [
  'say', '1', 'take sponge', 'dip sponge in basin', 'wash gotchii', 'wash gotchii', 'put sponge', 'say hold still', 'take spoon', 'fill spoon', 'feed gotchii', 'fill spoon', 'feed gotchii',
  'put spoon', 'take brush', 'brush gotchii', 'end', 'brush gotchii', 'beats', 'say sorry', 'end', 'say', 'quit',
];
const FR = [
  'dire', '1', 'prendre l’éponge', 'tremper l’éponge dans la bassine', 'laver gotchii', 'lave gotchii', 'poser l’éponge', 'dire mais tiens-toi', 'prends la cuillere', 'remplir la cuillère', 'nourrir gotchii',
  'remplis la cuillère', 'donner à manger à Gotchii', 'pose la cuillère', 'prendre la brosse', 'brosser gotchii', 'finir', 'utiliser la brosse sur Gotchii', 'étapes', 'dire pardon', 'finir', 'dire', 'quitter',
];

await check('a story from its line to its end, in English', () => {
  const { type, log, play, number, teller } = game({ story: visitor });
  const said = EN.map(type);
  const text = said.join('\n');
  assert.match(log[0].join('\n'), /What Toma can say:\n1\. Wait\. Is that somebody/);
  assert.match(said[1], /Story: Make him presentable\.\nTo do: Feed him.*\nTo do: Wash him clean\.\nTo do: Brush/);
  for (const [i, part] of [/Wash him clean\. 1 of 3/, /Feed him.*2 of 3/, /Brush.*3 of 3/].entries()) assert.match(text, part, String(i));
  assert.match(said[16], /not over yet/);
  assert.match(said[17], /He is fed, clean and combed.*\nThe steps go past.*\nToma: “…They didn't even come in\.”\nThe act can end when you want: `end`\.\nWhat Toma can say:\n1\. Sorry I snapped/s);
  assert.match(said[20], /The act is over\. Time moves on: night\./);
  assert.deepEqual([play.act().phase, play.engine.ask('Make Him Presentable has Plays'), number('Hunger')], ['open', 'Make Him Presentable has Plays 1.', '0.45']);
  assert.equal(play.engine.ask('Gotchii is Fed'), 'Gotchii is not Fed.', 'what lasts an Act is over');
  assert.equal(teller.isOver, true);
  assert.deepEqual(play.engine.report().refused.filter(({ rule }) => rule), []);
});

await check('the same story, in French: commands and texts', () => {
  const { type, log, play } = game({ story: visitor, lang: 'fr' });
  const said = FR.map(type);
  assert.match(log[0].join('\n'), /Sur le bureau : Gotchii, l'éponge, la serviette/);
  assert.match(said[1], /Histoire : Le rendre présentable\.\nÀ faire : Le nourrir/);
  assert.match(said[5], /Il est propre.*\nFait : Le laver pour de bon\. 1 sur 3\./s);
  assert.match(said[16], /pas finie/);
  assert.match(said[17], /Il est nourri, propre et coiffé/);
  assert.match(said[20], /L’acte est fini\. Le temps passe : nuit\./);
  assert.equal(play.engine.ask('Make Him Presentable has Plays'), 'Make Him Presentable has Plays 1.');
  assert.doesNotMatch(log.flat().join('\n'), /\b(the|you|your|hand)\b/i, 'no English in it');
  // The same in the engine, whatever the language.
  const english = game({ story: visitor });
  EN.forEach(english.type);
  assert.equal(play.engine.save().session, english.play.engine.save().session);
});

await check('the same story, by numbers alone', () => {
  const { teller, type, play } = game({ story: visitor });
  let shown = [];
  const enter = (text) => {
    const answer = type(text);
    if (/^1\. /m.test(answer)) shown = answer.split('\n').filter((line) => /^\d+\. /.test(line));
    return answer;
  };
  /** By the list of all that can be done, and the list that one of them opens. */
  const pick = (...labels) => {
    enter('0');
    for (const label of labels) {
      const line = shown.find((one) => one.includes(label));
      assert(line, `${label} in ${shown.join(' / ')}`);
      enter(line.match(/^\d+/)[0]);
    }
  };
  const care = [['Take …', 'the sponge'], ['Dip the sponge'], ['Wash'], ['Wash'], ['Put the sponge'], ['Take …', 'the spoon'], ['Dip the spoon'], ['Feed'], ['Dip the spoon'], ['Feed'], ['Put the spoon'], ['Take …', 'the brush'], ['Brush'], ['Brush']];
  for (const labels of [['Phew'], ['Look around'], ['Look at …', 'Gotchii'], ['Nearly there'], ...care, ['Hear where'], ['End the act'], ['Help'], ['Stop playing']]) pick(...labels);
  assert.equal(play.engine.ask('Make Him Presentable is Played'), 'Make Him Presentable is Played.');
  assert.equal(teller.isOver, true);
});

await check('every choice of lines, and every order of the beats', () => {
  const CARE = {
    wash: ['take sponge', 'dip sponge', 'wash gotchii', 'wash gotchii', 'put sponge'],
    feed: ['take spoon', 'fill spoon', 'feed gotchii', 'fill spoon', 'feed gotchii', 'put spoon'],
    brush: ['take brush', 'brush gotchii', 'brush gotchii', 'put brush'],
  };
  const { play, type: enter } = game({ story: visitor });
  /**
   * What a sentence costs, however busy the machine is: how often it has the World read, and how long it takes next to reading the text of the story,
   * done right after it (0.2 ms on this workstation when it is idle).
   */
  let reads = 0;
  play.engine.bind('Check has Reads', { read: () => void (reads += 1) });
  let cost = { reads: [], ms: [], text: [] };
  const timed = (fn) => {
    const from = performance.now();
    fn();
    return performance.now() - from;
  };
  const type = (text) => {
    const before = reads;
    let answer;
    cost.ms.push(timed(() => (answer = enter(text))));
    cost.reads.push(reads - before);
    cost.text.push(timed(() => parse(visitor)));
    return answer;
  };
  const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
  /** Tries every way from here: any line on offer, any care not given yet (or, `inOrder`, the next one only), and the end of the act. */
  function walk({ inOrder }) {
    const seen = { ways: 0, ended: 0, endings: new Set() };
    cost = { reads: [], ms: [], text: [] };
    (function go(way, left) {
      const here = play.mark();
      const step = (name, texts, rest = left) => {
        texts.forEach(type);
        go([...way, name], rest);
        play.back(here);
      };
      assert.equal(play.engine.report().refused.filter(({ rule }) => rule).length, 0, way.join(', '));
      const { phase } = play.act();
      const lines = play.lines();
      if (phase === 'open' && way.length) return;
      assert(phase !== 'open' || lines.length, 'there is a way in');
      for (const { text } of lines) step(text, [`say ${text}`]);
      if (phase === 'stage') for (const care of inOrder ? left.slice(0, 1) : left) step(care, CARE[care], left.filter((one) => one !== care));
      if (phase === 'epilogue') {
        seen.ways += 1;
        seen.endings.add(play.engine.ask('Toma feels Something'));
        assert.match(type('end'), /The act is over/);
        assert.equal(play.engine.ask('Make Him Presentable is Played'), 'Make Him Presentable is Played.', way.join(', '));
        play.back(here);
      }
    })([], Object.keys(CARE));
    return { ...seen, sentences: cost.ms.length, ms: middle(cost.ms), texts: middle(cost.ms) / middle(cost.text), reads: Math.max(...cost.reads) };
  }
  const before = play.engine.save();
  const say = (what, { ways, sentences, ms, texts, reads: most }) => console.log(`    ${what}: ${ways} ways to the end, ${sentences} sentences; one costs ${ms.toFixed(1)} ms, as much as reading the story ${texts.toFixed(1)} times, and has the World read ${most} times at most`);
  const lines = walk({ inOrder: true });
  say('every choice of lines', lines);
  const all = walk({ inOrder: false });
  say('with every order of the beats', all);
  assert.deepEqual([lines.ways, all.ways], [20, 120]);
  for (const { endings } of [lines, all]) assert.deepEqual([...endings].sort(), ['', 'Toma feels Cross.', 'Toma feels Kind.']);
  // Far less than a frame, so that no story makes the page stutter.
  for (const { texts, reads: most } of [lines, all]) assert(texts < 25 && most <= 32, `a sentence costs ${texts} texts, ${most} readings of the World`);
  assert.equal(play.engine.save().session, before.session, 'back where it began');
});

await check('giving up, and going where a story asks', () => {
  const { type } = game({ story: stories.bedtime });
  type('1');
  assert.match(type('turn off the lamp'), /Done: Put the lamp out\. 1 of 3\.\nToma: “Dark enough.*\nThe story asks you to come here: the bed\. You can go, or stay\./);
  assert.match(type('beats'), /To do: Take him to the bed/);
  assert.match(type('go to the bed'), /^You go to the bed, Gotchii with you\.\nToma's bed, .*\nOn the bed: .*Gotchii.*\.\nYour hand is free\.\nDone: Take him to the bed\. 2 of 3\.\nToma: “The blanket/s);
  assert.match(type('give up'), /You leave the story there/);
  assert.equal(type('give up'), 'No story is under way.');
  const other = game({ story: stories.example });
  other.type('1');
  assert.match(other.type('1'), /Sleep it off/);
  assert.match(other.type('look at gotchii'), /inside out/);
  assert.match(other.type('stroke gotchii'), /You're so warm/);
});

await check('what keeps him company at the bed, typed in both languages: the bottle, the rabbit, the pillow, the music box, the flashlight', () => {
  const typed = {
    en: [
      ['go to the bed', /the hot-water bottle, the plush rabbit, the pillow, the music box, the flashlight/], ['take the pillow', /You take the pillow/], ['take the bottle', /hand is full/], ['put the pillow', /pillow on the bed/], ['take the bottle', /hot-water bottle/],
      ['put the bottle beside him', /pink/], ['look at him', /warm and pink/], ['take the rabbit', /plush rabbit/], ['put the rabbit beside gotchii', /leans on it/], ['put him on the pillow', /sinks in/],
      ['lift him off the pillow', /back into the hollow/], ['wind the music box', /lullaby/], ['stop the music box', /middle of a bar/], ['touch the music box', /goes on/], ['turn on the flashlight', /in your hand first/],
      ['take the flashlight', /You take the flashlight/], ['turn on the flashlight', /Click.*before its last note/s], ['put the flashlight on the bed', /on the bed/], ['look at the flashlight', /It is on/],
    ],
    fr: [
      ['aller au lit', /la bouillotte, le lapin en peluche, l'oreiller, la boîte à musique, la lampe de poche/], ["prendre l'oreiller", /Tu prends l'oreiller/], ['prendre la bouillotte', /main est pleine/], ["mettre l'oreiller sur le lit", /l'oreiller sur le lit/], ['prendre la bouillotte', /bouillotte/],
      ['mettre la bouillotte contre lui', /rosit/], ['regarder gotchii', /tout rose/], ['prendre le lapin', /lapin/], ['mettre le lapin à côté de lui', /s'appuie/], ["mettre gotchii sur l'oreiller", /soupir/],
      ["enlever gotchii de l'oreiller", /creux de la couette/], ['remonter la boîte à musique', /berceuse/], ['arrêter la boîte à musique', /milieu d'une mesure/], ['toucher la boîte à musique', /reprend/], ['allumer la lampe de poche', /d'abord en main/],
      ['prendre la lampe de poche', /Tu prends la lampe de poche/], ['allumer la lampe de poche', /Clic.*dernière note/s], ['mettre la lampe de poche sur le lit', /sur le lit/], ['regarder la lampe de poche', /allumée/],
    ],
  };
  const ends = ['en', 'fr'].map((lang) => {
    const { type, play, log } = game({ lang });
    for (const [text, want] of typed[lang]) assert.match(type(text), want, `${lang}: ${text}`);
    if (lang === 'fr') assert.doesNotMatch(log.flat().join('\n'), /\b(the|you|your|hand|pillow)\b/i, 'no English in it');
    return play.engine.save().session;
  });
  assert.equal(...ends);
});

await check('he is put to bed, typed to the end of the act, with one hand, in both languages', () => {
  const typed = {
    en: ['1', 'turn off the lamp', 'go to the bed', 'tuck', 'take the blanket', 'put the blanket on him', 'tuck in the left end', 'tuck', 'look at him', 'end'],
    fr: ['1', 'éteindre la lampe', 'aller au lit', 'border', 'prendre la couverture', 'mettre la couverture sur lui', 'border à gauche', 'borde', 'regarder gotchii', 'finir'],
  };
  const wants = {
    en: [/The lamp first/, /1 of 3/, /On the bed: .*the blanket.*2 of 3/s, /has to be around him first/, /You take/, /Only his face looks out/, /left end/, /right end.*Tuck the blanket in, left and right\. 3 of 3.*He is warm and tucked in.*Sleep well.*`end`/s, /tucked in up to the chin/, /The act is over\. Time moves on/],
    fr: [/La lampe d'abord/, /1 sur 3/, /Sur le lit : .*la couverture.*2 sur 3/s, /Il faut d'abord/, /Tu prends/, /son visage qui dépasse/, /bout gauche/, /bout droit.*3 sur 3.*Il est au chaud, bien bordé.*Dors bien.*`finir`/s, /bordé jusqu'au menton/, /L’acte est fini/],
  };
  const ends = ['en', 'fr'].map((lang) => {
    const { type, play, log } = game({ story: stories.bedtime, lang });
    typed[lang].forEach((text, i) => assert.match(type(text), wants[lang][i], `${lang}: ${text}`));
    assert.equal(play.engine.ask('Tuck Him In is Played'), 'Tuck Him In is Played.');
    if (lang === 'fr') assert.doesNotMatch(log.flat().join('\n'), /\b(the|you|your|hand|blanket)\b/i, 'no English in it');
    return play.engine.save().session;
  });
  assert.equal(...ends);
  const { type } = game();
  type('go to the bed');
  assert.equal(type('turn off the bedside lamp'), 'Click. The lamp on the nightstand is out.');
  assert.match(type('turn on the lamp on the nightstand'), /is lit/);
});

await check('from place to place: what is typed, what is held, what is out of reach', () => {
  const { type, play } = game();
  assert.match(type('go'), /1\. Go to the bed\n2\. Go to the window\n3\. Go to the mirror\n4\. Go to the rug$/);
  assert.match(type('take the brush'), /You take/);
  assert.match(type('walk to the window'), /^You go to the window, .*\nOn the windowsill: the plant mister, .*Gotchii\.\nYou hold the brush\.$/s);
  assert.match(type('look at the window'), /^The window, with a sill/, 'the place, and not its glass');
  assert.match(type('look at the window glass'), /^Cold glass/);
  assert.equal(type('go to the windowsill'), 'You are there already.');
  assert.equal(type('put the brush on the desk'), 'You cannot get to the desk from here.');
  assert.equal(type('put the brush'), 'You put the brush on the windowsill.');
  assert.equal(type('put the brush'), 'You do not hold the brush.');
  assert.match(type('look'), /On the windowsill: .*Gotchii, the brush\./);
  assert.match(type('go to the desk'), /On the desk: Gotchii, the sponge, the towel, the spoon,/);
  for (const typed of ['take brush', 'look at the brush']) assert.equal(type(typed), 'You cannot get to the brush from here.', typed);
  assert.match(type('take'), /^What\? You can:\n(\d\. Take the (sponge|basin|towel|spoon|bowl|jar of candies)\n?){6}$/, 'what is here, and not the brush');
  const french = game({ lang: 'fr' });
  for (const typed of ['aller au lit', 'va à la fenêtre', 'aller sur le tapis', 'va au miroir', 'aller au bureau']) assert.match(french.type(typed), /^Tu vas .*Ta main est libre\.$/s, typed);
  assert.deepEqual([play.place(), french.play.place()], ['Desk', 'Desk']);
});

await check('what the browser refuses is refused here, and the names of the world stay its own', () => {
  const refused = (story) => game().play.open(story).refused.map(({ why }) => why).join();
  for (const text of ['Toma holds the Spoon.', 'You hold the Spoon.', 'Gotchii is Fed.', 'Cheat when { Lamp is On. } then { Sponge is Wet. }']) assert.match(refused(text), /cannot say this/, text);
  assert.equal(refused('Toma does not hold the Spoon. Desk is a Place. Lamp is Lit. Gotchii has Hunger 0.9. Homework is Done.'), '');
  assert.match(refused('Washing is a Beat of Tale when { Lamp is On. }'), /name of a rule of the world/);
  assert.match(refused('Tale is a Story. Tale is Played.'), /be Played/);
});

await check('a story can add an Action, and it can be typed at once', () => {
  const { type } = game({ story: 'Extra { Kissing is an Action, has Text "Kiss Gotchii", has Words "kiss, smooch", has Telling "Mwah." when { Toma kisses Gotchii. } then { Gotchii is Kissed. } }' });
  assert.equal(type('kiss gotchii'), 'Mwah.');
  assert.equal(type('smooch him'), 'Mwah.');
  assert.match(type('do'), /Kiss Gotchii/);
});

await check('both languages say everything', () => {
  const shape = (value) => (Array.isArray(value) ? value.length : typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)])) : 'text');
  assert.deepEqual(shape(TOLD.fr), shape(TOLD.en));
  for (const source of [...world.slice(0, -1), visitor]) {
    const [english, french] = parse(source).statements.filter(({ kind }) => kind === 'layer');
    const said = (layer, what) => layer.statements.filter((one) => one.object === what).map(({ subject }) => subject);
    for (const what of ['Text', 'Telling', 'Refusal', 'Description', 'Ending']) {
      assert.deepEqual(said(english, what).filter((name) => name !== 'Gotchii' && !said(french, what).includes(name)), [], what);
    }
    const speaking = (layer) => layer.statements.filter(({ kind, then }) => kind === 'rule' && then.some(({ verb }) => verb === 'says')).map(({ name }) => name);
    assert.deepEqual(speaking(french), speaking(english));
  }
});

/** scripts/tell.mjs with this typed into it → { code, out, err }. */
function run(args, input) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [at('scripts/tell.mjs'), ...args], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.setEncoding('utf8').on('data', (text) => (out += text));
    child.stderr.setEncoding('utf8').on('data', (text) => (err += text));
    child.on('close', (code) => done({ code, out, err }));
    child.stdin.end(input);
  });
}
const transcript = (log, typed) => log.map((lines, i) => `${i ? `> ${typed[i - 1]}\n` : ''}${lines.join('\n')}\n\n`).join('');

await check('driven through a pipe: the same transcript, line by line, and nothing but lines', async () => {
  for (const [lang, typed] of [['en', EN], ['fr', FR]]) {
    const { type, log } = game({ story: visitor, lang });
    typed.forEach(type);
    const { code, out, err } = await run(['visitor', '--lang', lang], `${typed.join('\n')}\n`);
    assert.deepEqual([code, err], [0, '']);
    assert.equal(out, transcript(log, typed));
    assert.doesNotMatch(out, /\x1b|\r/, 'nothing that moves the cursor');
  }
});

await check('through a pipe: the desk alone, a file, the end of the input, and mistakes', async () => {
  const { type, log } = game();
  type('take brush');
  assert.deepEqual(await run([], 'take brush'), { code: 0, out: transcript(log, ['take brush']), err: '' }, 'it ends with the input');
  assert.match((await run([at('src/story/stories/visitor.story')], '')).out, /Phew/);
  const nowhere = await run(['nowhere'], '');
  assert.deepEqual([nowhere.code, /There is no story "nowhere"/.test(nowhere.err)], [1, true]);
  assert.equal((await run(['--lang', 'xx'], '')).code, 1);
});

console.log(process.exitCode ? 'story told: some checks FAILED' : `story told: ${count} checks passed`);
