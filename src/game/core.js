/**
 * The game (docs/VIEWS.md part 4): the engine over the text world, time, hands and the save. It runs in a page and under Bun: no DOM, no three.js.
 * What comes out is JSON: a State, and a Turn for everything that was asked, whoever asked it. A view only ever sees these.
 */
import { parse, sentence, thingId, verbId } from '../story/lang.js';
import { createPlay } from '../story/play.js';
import { createOwnBody } from './body.js';
import { createHair } from './hair.js';
import { createInk } from './ink.js';
import { legacyOf } from './legacy.js';
import { createLies, liesOf } from './lies.js';
import { createPhotos } from './photos.js';
import { createSheet } from './sheet.js';
import { createGlass } from './pane.js';
import { createPlant } from './plant.js';
import { MOST_TUFTS, OWNS, paperOf, photosOf, PLACES, takenOver } from './takeover.js';
import { createTattoos } from './tattoos.js';
import { warmthAfter } from './warmth.js';

const FORMAT = 2;
const LANGS = ['en', 'fr'];
const MINUTE = 60000;
/** The seconds of a `Moment passes.` (docs/VIEWS.md part 5.1). */
const MOMENT = 15;

/** A fact without its value: what is compared from one turn to the next. */
function about(text) {
  const [{ subject, verb, object }] = parse(text).statements;
  return `${thingId(subject)}|${verbId(verb)}|${object ? thingId(object) : ''}`;
}
/** The facts that are not the same any more: [{ was, now }], either of them null. */
function differences(before, after) {
  const [had, has] = [new Set(before), new Set(after)];
  const changed = new Map();
  for (const was of before) if (!has.has(was)) changed.set(about(was), { was, now: null });
  for (const now of after) if (!had.has(now)) changed.set(about(now), { was: changed.get(about(now))?.was ?? null, now });
  return [...changed.values()];
}
function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}
/** A number of his, of these facts. */
const his = (facts, what) => Number(facts.find((fact) => fact.startsWith(`Gotchii has ${what} `))?.split(' ')[3].slice(0, -1) ?? 0);
/** How much cut hair lies at a place, of these facts. */
const tuftsAt = (facts, place) => Number(facts.find((fact) => fact.startsWith(`${place} has Tufts `))?.split(' ')[3].slice(0, -1) ?? 0);
/** A word that a thing has, of these facts. */
const wordOf = (facts, thing, what) => /"(.*)"\.$/.exec(facts.find((fact) => fact.startsWith(`${thing} has ${what} "`)) ?? '')?.[1] ?? null;
/** The markers, in the order of src/util/inks.js. */
const INK_NAMES = ['blue', 'red', 'green', 'black'];
const wholeMinute = (date) => Math.floor(date.getTime() / MINUTE) * MINUTE;

/**
 * world: [text, …] the text world, lowest first; stories: { name: text } that `open` knows by name; saved: what save() gave, or null for a new game (one
 * of the 3D game as it was before this, the record `story`, gives its story text and what was played); today: the device's date and time now, or
 * whatever a new game is to start at; random: what the tattoos are drawn with; before: { gotchii, objects }: the records of the pixel 3D from when it had
 * things of the game to itself (takeover.js), and { lies }: where the view from above had them (lies.js), for a save without them. Throws on a save it cannot read.
 */
export function createCore({ world, stories = {}, lang = 'en', hands = 2, saved = null, today = new Date(), random = Math.random, before = null }) {
  const born = Date.now();
  /** The device's time, as `today` has it. */
  const device = () => new Date(today.getTime() + Date.now() - born);
  const ground = [...world, ...(hands === 2 ? [] : [`Hands { Toma has Hands ${hands}. }`])];
  const play = createPlay({ world: ground, lang: LANGS.includes(lang) ? lang : LANGS[0] });
  const { engine } = play;
  let language = LANGS.includes(lang) ? lang : LANGS[0];

  /** How far the clock is ahead of the device's, ms, while no story holds it. */
  let ahead = 0;
  /** The seconds of the minute, which the facts leave out. */
  let seconds = today.getSeconds();
  /** The seconds that passed and make no moment yet. */
  let lived = 0;
  function setTime(date) {
    play.setClock(date);
    seconds = date.getSeconds();
  }
  const measure = () => (ahead = play.now().getTime() - wholeMinute(device()));

  if (saved === null) setTime(today);
  else if (saved?.format === FORMAT) {
    const { tattoos: _, hair: __, ink: ___, owns: ____, body: _____, paper: ______, photos: _______, plant: ________, pane: _________, lies: __________, ...played } = saved;
    engine.restore({ ...played, format: 1 });
    ahead = Number.isFinite(saved.ahead) ? saved.ahead : 0;
    if (!play.hasStory()) setTime(new Date(today.getTime() + ahead));
  } else if (saved?.format === 1) {
    engine.restore({ format: 1, story: saved.story, session: '', rules: [], act: { story: null, resolved: false, done: [], plays: saved.act?.plays ?? [] } });
    setTime(today);
  } else throw new Error('the saved game cannot be read: its format is not known');
  // So that the first turn holds only what comes of it.
  engine.update();
  const tattoos = createTattoos({ saved: saved?.tattoos, date: play.time().date, random });
  tattoos.day(play.time().date);
  const hair = createHair({ saved: saved?.hair, before: before?.gotchii });
  const ink = createInk({ saved: saved?.ink, before: before?.gotchii?.ink });
  const paper = createSheet({ saved: saved?.paper === undefined ? null : (saved.paper ?? ''), before: paperOf(before?.objects) });
  const photos = createPhotos({ saved: saved?.photos ?? null, before: photosOf(before?.objects) });
  const plant = createPlant({ saved: saved?.plant, before: before?.plant });
  const glass = createGlass({ saved: saved?.pane === undefined ? null : (saved.pane ?? {}), before: before?.pane });
  const body = createOwnBody({ saved: saved?.body });
  /** What is plain to see of his hair is so for the text, whatever was forgotten, gone back to or said meanwhile → the rules that happened */
  function sayHair() {
    const facts = engine.facts();
    const news = Object.entries(hair.told()).flatMap(([what, so]) => {
      const now = facts.find((fact) => fact.startsWith(what === 'Hairstyle' ? 'Gotchii has Hairstyle ' : `Gotchii is ${what}.`)) ?? null;
      const wanted = !so ? null : what === 'Hairstyle' ? `Gotchii has Hairstyle "${so}".` : `Gotchii is ${what}.`;
      return now === wanted ? [] : [wanted ?? (what === 'Hairstyle' ? 'Gotchii does not have Hairstyle.' : `Gotchii is not ${what}.`)];
    });
    return news.length ? engine.enact(news.join(' ')).happened : [];
  }
  sayHair();
  /** The same of what is drawn on him. */
  function sayInk() {
    const so = ink.look().length > 0;
    return engine.facts().includes('Gotchii is Drawn On.') === so ? [] : engine.enact(`Gotchii is ${so ? '' : 'not '}Drawn On.`).happened;
  }
  sayInk();
  /** And of the paper. */
  const sayPaper = () => (engine.facts().includes('Paper is Drawn On.') === !paper.isBlank ? [] : engine.enact(`Paper is ${paper.isBlank ? 'not ' : ''}Drawn On.`).happened);
  sayPaper();
  /** And of the photos: each is somewhere, in every view. */
  const sayPhotos = () => ((owed) => (owed.length ? engine.enact(owed.join(' ')).happened : []))(photos.owed(engine.facts(), play.place()));
  sayPhotos();
  /** And of the geranium, which lives with the clock. */
  const sayPlant = () => sayOf(plant);
  /** And of the glass of the window, which dries with it. */
  const sayGlass = () => sayOf(glass);
  function sayOf(one) {
    one.live(play.now().getTime());
    const facts = engine.facts();
    const news = Object.entries(one.told()).filter(([fact, so]) => facts.includes(`${fact}.`) !== so).map(([fact, so]) => `${so ? fact : fact.replace(' is ', ' is not ')}.`);
    return news.length ? engine.enact(news.join(' ')).happened : [];
  }
  sayPlant();
  sayGlass();
  const old = takenOver(before, saved?.format === FORMAT ? saved.owns ?? 0 : 0, (thing) => Object.values(play.hands()).includes(thing));
  if (old.length) {
    const { ok, why } = engine.enact(old.join(' '));
    if (!ok) console.warn('[ttg] what the room in 3D had of the game cannot be taken over:', why);
  }

  const lies = createLies({ saved: saved?.lies ?? null, before: { ...before?.lies, ...liesOf(before?.objects, PLACES) } });
  /** And of what lies in what: of what is in a hand, or was taken to another place, nothing is known any more (lies.js). */
  function sayLies() {
    lies.agree(engine.facts(), play.place());
    const owed = lies.owed(engine.facts());
    return owed.length ? engine.enact(owed.join(' ')).happened : [];
  }
  sayLies();

  // ─── What comes out ───

  let turns = 0;
  const look = () =>
    freeze({
      turn: turns,
      lang: language,
      facts: engine.facts(),
      texts: play.texts(),
      here: play.place() ?? null,
      asked: play.asked(),
      hands: play.hands(),
      actions: play.actions(),
      lines: play.lines(),
      story: play.story(),
      tattoos: tattoos.look(),
      hair: hair.look(),
      ink: ink.look(),
      paper: paper.look(),
      photos: photos.look(),
      plant: plant.look(),
      pane: glass.look(),
      lies: lies.look(),
      body: body.look(),
      act: play.act(),
      time: { ...play.time(), device: !play.hasStory() && ahead === 0 },
    });
  let state = look();
  let last = null;
  /** Who is asking, while something is asked. */
  let who = null;
  /** What a control is given beside its name. */
  let given = null;
  /** Where the view that has something put down lays it (lies.js). */
  let laid = null;
  const listeners = new Set();
  /** Turns to tell: one that is asked for by a listener waits until everybody has heard the one before it. */
  const waiting = [];
  let telling = false;

  /** Where he was rubbed since he was last washed, when the view that did it knows. */
  const rubbed = [];

  play.on((answer) => {
    const before = state;
    turns += 1;
    // How far the clock is ahead counts from where somebody put it, or from where a story left it.
    const stands = play.time();
    const isPut = ['date', 'hour', 'minute'].some((word) => stands[word] !== before.time[word]);
    if (answer.sentence !== 'pulse' && !play.hasStory() && (isPut || before.story)) measure();
    tattoos.day(stands.date);
    const wet = (facts) => his(facts, 'Wetness');
    if (answer.moments.includes('Toma washes Gotchii.')) tattoos.wash(rubbed.splice(0));
    else if (tattoos.look().on.length) {
      const soaked = wet(engine.facts()) - wet(before.facts);
      if (soaked > 0) tattoos.soak(soaked);
    }
    const facts = engine.facts();
    if (answer.moments.includes('Toma brushes Gotchii.')) hair.brushed();
    if (answer.moments.includes('Toma washes Gotchii.')) {
      hair.washed(wet(facts));
      ink.washed(who);
    }
    const isDone = (what) => answer.moments.includes(what);
    if (isDone('Toma combs Gotchii.')) hair.combed(wordOf(facts, 'Comb', 'Style'));
    if (isDone('Toma trims Gotchii.')) hair.trimmed();
    // (What a view reports of its own scissors fell there, and it says how much.)
    if (isDone('Toma trims Gotchii.') && answer.kind !== 'report') engine.enact(`${play.place()} has Tufts ${Math.min(MOST_TUFTS, tuftsAt(facts, play.place()) + 3)}.`);
    const colour = Math.max(0, INK_NAMES.indexOf(wordOf(facts, 'Markers', 'Colour')));
    if (isDone('Toma draws on Gotchii.')) ink.star(colour);
    if (isDone('Toma draws on Paper.')) paper.draw(colour);
    if (isDone('Toma changes Paper.')) paper.clear();
    if (isDone('Toma pokes Camera.') && answer.action === 'Taking A Picture') photos.take(play.place());
    for (const said of answer.moments) if (said.startsWith('Toma tears Photo ')) photos.tear(said.slice(11, -1));
    if (answer.sentence === 'pulse') photos.develop();
    if (isDone('Toma mists Geranium.')) plant.drink();
    if (isDone('Toma mists Pane.')) glass.mist(play.now().getTime());
    if (isDone('Toma draws on Pane.')) glass.draw();
    hair.tangled(his(facts, 'Tangle'), his(before.facts, 'Tangle'));
    sayHair();
    sayInk();
    sayPaper();
    sayPhotos();
    sayPlant();
    sayGlass();
    if (play.place() !== before.here) ((news) => news.length && engine.enact(news.join(' ')))(lies.along(engine.facts(), play.place()));
    if (laid && answer.ok) {
      const has = Object.values(play.hands());
      const down = Object.values(before.hands).filter((thing) => thing && !has.includes(thing));
      // (Where he sits is the picture's.)
      if (down.length === 1 && down[0] !== 'Gotchii') lies.set({ [down[0]]: laid }, engine.facts());
    }
    laid = null;
    sayLies();
    state = look();
    const { kind, sentence: said, hand, ok, why, refusal, action, telling: told, moments, happened } = answer;
    const changed = differences(before.facts, state.facts);
    last = freeze({ turn: turns, kind, by: who, sentence: said, arg: given, hand, ok, why, refusal, action, telling: said === 'pulse' ? [] : told, moments, changed, happened, state });
    waiting.push(last);
    if (telling) return;
    telling = true;
    try {
      while (waiting.length) {
        const turn = waiting.shift();
        for (const fn of [...listeners]) {
          try {
            fn(turn);
          } catch (err) {
            console.error('[ttg] a listener of the game failed', err);
          }
        }
      }
    } finally {
      telling = false;
    }
  });

  /** Has something asked for by somebody → its Turn. */
  function asking(by, ask, arg = null) {
    const before = [who, given];
    [who, given] = [by ?? null, arg];
    try {
      ask();
    } finally {
      [who, given] = before;
    }
    return last;
  }
  const refuse = (kind, name, why) => play.apply(name, () => ({ ok: false, why }), kind);

  // ─── What can be asked beside what Toma does (part 4.5) ───

  /** Whether the story itself says what time it is. */
  function saysHour() {
    const said = parse(engine.export({ own: true })).statements.flatMap((one) => (one.kind === 'layer' ? one.statements : [one]));
    return said.some((one) => one.kind === 'fact' && thingId(one.subject) === 'clock' && one.object && thingId(one.object) === 'hour');
  }
  /**
   * How the things are that lie at another place than Toma, and belong at another one: nothing there starts over with his place (ARCHITECTURE.md part 4). All that is
   * said of them; under a story, which begins anew, only where they lie. → (once all is forgotten) → the facts to keep
   */
  function leftElsewhere() {
    const said = (all) => all.flatMap((text) => ((fact) => (fact.object ? [{ ...fact, text, s: thingId(fact.subject), v: verbId(fact.verb), o: thingId(fact.object) }] : []))(parse(text).statements[0]));
    const all = said(engine.facts());
    const named = (what) => new Set(all.filter(({ v, o }) => v === 'is' && o === what).map(({ s }) => s));
    const [places, props] = [named('place'), named('prop').add('jar')];
    const marks = new Map(all.filter(({ v }) => v === 'is mark of').map(({ s, o }) => [s, o]));
    const home = new Map(all.filter(({ v }) => v === 'belong at').map(({ s, o }) => [s, marks.get(o)]));
    const here = thingId(play.place() ?? '');
    const lies = ({ v, o }) => ['is on', 'is in', 'is at'].includes(v) && places.has(o);
    const things = new Set(all.filter((fact) => lies(fact) && fact.o !== here && home.get(fact.s) !== here && props.has(fact.s)).map(({ s }) => s));
    const theirs = all.filter((fact) => things.has(fact.s) && (!play.hasStory() || lies(fact)));
    // Cut hair too.
    theirs.push(...all.filter(({ v, s, o }) => v === 'have' && o === 'tufts' && s !== here));
    return () => {
      const had = new Set(theirs.map(({ text }) => text));
      const isNew = play.hasStory() ? () => false : (fact) => things.has(fact.s) && fact.v === 'is' && !had.has(fact.text);
      return [...said(engine.facts()).filter(isNew).map(({ subject, verb, object }) => sentence({ kind: 'fact', subject, verb, object, not: true })), ...had];
    };
  }
  const RESETS = {
    /** What was played and what happened are forgotten; the story stays, and begins where it began. Without one Toma stays where he is: it is that place that starts over. */
    scene(kept = [], left = () => [], isRoom = false) {
      const here = play.place();
      if (!play.hasStory() && (here === 'Floor' || engine.facts().includes(`Paper is on ${here}.`))) paper.clear();
      engine.reset();
      lies.reset(isRoom ? here : null);
      const all = [...kept, ...left()];
      const again = () => all.forEach((fact) => engine.keep(fact));
      again();
      if (!play.hasStory() && play.place() !== here) engine.keep(`Toma is at ${here}.`);
      const { hour, minute } = play.time();
      const now = device();
      if (saysHour()) now.setHours(hour, minute, 0, 0);
      setTime(now);
      ahead = 0;
      if (!play.hasStory() && here === 'Window') (plant.reset(play.now().getTime()), glass.reset());
      const happened = engine.update();
      // He slept already: it does him no good once more.
      again();
      return { ok: true, happened };
    },
    /** The same for the room alone: Gotchii stays as he is, and so does what lies at the other places. */
    room() {
      const all = engine.facts();
      const states = ['Inside Out', 'Asleep'].map((word) => (all.includes(`Gotchii is ${word}.`) ? `Gotchii is ${word}.` : `Gotchii is not ${word}.`));
      return RESETS.scene([...all.filter((fact) => /^Gotchii has (Hunger|Dirt|Tangle|Fatigue|Wetness|Warmth) /.test(fact)), ...states], leftElsewhere(), true);
    },
    gotchii() {
      hair.own();
      ink.clear();
      return engine.enact('Gotchii has Hunger 0, has Dirt 0, has Tangle 0, has Fatigue 0, has Wetness 0, has Warmth 0, is not Inside Out, is not Asleep, is not on Pillow.');
    },
  };
  /** A view said how warm he is since the last pulse: it goes by the second there. */
  let isWarmthSaid = false;
  const CONTROLS = {
    lang(to) {
      if (!LANGS.includes(to)) return { ok: false, why: `there is no language "${to}"` };
      language = to;
      play.setLang(to);
      return { ok: true };
    },
    reset: (what) => (Object.hasOwn(RESETS, what) ? RESETS[what]() : { ok: false, why: `there is no reset "${what}"` }),
    /**
     * Lets so many seconds pass, and a moment with every fifteen of them. A period that begins this way is no `Period ends`. The clock is never behind the
     * device's by it: what went by while nobody looked moves the clock alone.
     */
    pulse(given) {
      if (play.hasStory()) return { ok: false, why: 'time stands still while a story is loaded' };
      if (!(given >= 0)) return { ok: false, why: 'a number of seconds is missing' };
      setTime(new Date(Math.max(play.now().getTime() + (seconds + given) * 1000, device().getTime() + ahead)));
      lived += given;
      const moments = Math.round(lived / MOMENT);
      lived -= moments * MOMENT;
      hair.pass(given, { wet: his(engine.facts(), 'Wetness') });
      if (!isWarmthSaid) warm(warmthAfter(his(engine.facts(), 'Warmth'), given, (fact) => engine.facts().includes(`${fact}.`)));
      isWarmthSaid = false;
      const happened = Array.from({ length: moments }, () => engine.enact('Moment passes.').happened).flat();
      return { ok: true, happened: moments ? happened : engine.update() };
    },
    /** Plain facts, said as a rule says them whatever story is loaded: a tool of a view, that no sentence of Toma's stands for. */
    set: (text) => engine.enact(text),
    back: (to) => engine.rollback(to),
    /**
     * How his hair is now, by a view that did something to it: { patches, bald, cream }, whichever of them is another now, whole (hair.js); brushed: where the brush was is in
     * it. Of a stroke that goes on it is said about once a second. It is no part of a story, and only Reset › Gotchii starts it over.
     */
    hair(given) {
      const why = hair.set(given);
      return why ? { ok: false, why } : { ok: true, happened: sayHair() };
    },
    /** What is drawn on him now, by a view that has the marker or the sponge: { marks } (ink.js); washed: where the sponge was is in it. No part of a story; only Reset › Gotchii starts it over. */
    ink(given) {
      const why = ink.set(given, who);
      return why ? { ok: false, why } : { ok: true, happened: sayInk() };
    },
    /** What is drawn on the paper now, by a view that has the marker in its hand: all of the sheet (sheet.js). Without a story, a reset of the place where it lies or belongs gives a fresh one. */
    paper(given) {
      const why = paper.set(given);
      return why ? { ok: false, why } : { ok: true, happened: sayPaper() };
    },
    /** One photo as a view has it: { name, picture, marks, isDeveloped }, a new one at the place where Toma is; isGone: it is torn (photos.js). */
    photo(given) {
      const why = photos.set(given, play.place());
      return why ? { ok: false, why } : { ok: true, happened: sayPhotos() };
    },
    /** The geranium as a view has it that sprays by the second: { water, grown }, 0..1 (plant.js). A reset at the window is its beginning. */
    plant(given) {
      const why = plant.set(given);
      return why ? { ok: false, why } : { ok: true, happened: sayPlant() };
    },
    /** The glass of the window as a view has it that sprays and draws on it: { marks, isDrawn } (pane.js). A reset at the window wipes it. */
    pane(given) {
      const why = glass.set(given, play.now().getTime());
      return why ? { ok: false, why } : { ok: true, happened: sayGlass() };
    },
    /** Where things lie now, by a view in which they were put there: { Sponge: { at: [x, z, turn], slot }, … }, null for where it belongs (lies.js). A reset forgets it for the place that starts over. */
    lies(given) {
      const why = lies.set(given, engine.facts());
      return why ? { ok: false, why } : { ok: true, happened: sayLies() };
    },
    /** How warm his skin is, 0..1, by a view that knows it by the second; until the next pulse nobody else counts it (warmth.js). */
    warmth(given) {
      if (!(given >= 0 && given <= 1)) return { ok: false, why: 'a number from 0 to 1 is missing' };
      isWarmthSaid = true;
      return { ok: true, happened: warm(given) };
    },
    /** { recipe, name }: he is made by that one from now on, in every view that can draw it; 'back': by the one before (body.js). It is no part of a story, and nothing starts it over. */
    body(given) {
      const why = body.set(given);
      return why ? { ok: false, why } : { ok: true };
    },
    /** 'seen': the folder of tattoos was opened. { put: { design, at, turn, size, left } }: one of them is on Gotchii now. { rubbed: [[az, el], …] }: there he is washed next. It is no part of a story, and nothing starts it over. */
    tattoos(what) {
      if (what?.put) {
        const why = tattoos.put(what.put);
        return why ? { ok: false, why } : { ok: true };
      }
      if (Array.isArray(what?.rubbed)) {
        rubbed.push(...what.rubbed.filter((at) => Array.isArray(at) && at.length === 2 && at.every(Number.isFinite)).slice(0, 40));
        rubbed.splice(0, rubbed.length - 40);
        return { ok: true };
      }
      if (what !== 'seen') return { ok: false, why: `there is no "${what}" for the tattoos` };
      tattoos.seen();
      return { ok: true };
    },
  };

  function warm(to) {
    const now = Math.round(to * 100) / 100;
    return now === his(engine.facts(), 'Warmth') ? [] : engine.enact(`Gotchii has Warmth ${now}.`).happened;
  }

  const core = {
    state: () => state,
    /** Has Toma do what a sentence says. hand: which hand does it, 'left' or 'right'; at: where it is put down, { at: [x, z, turn], slot }, when the view knows (lies.js); by: the id of whoever asks. */
    do: (said, { hand = null, by, at = null } = {}) => asking(by, () => {
      if (typeof said !== 'string') return void refuse('do', String(said), 'a sentence is missing');
      laid = at;
      play.do(said, { hand });
    }),
    /** What the 3D says that only it knows: sentences, all of them or none. hand: the one that took what they say is held. */
    report: (sentences, { hand = null, by } = {}) =>
      asking(by, () => {
        const strange = sentences.find((each) => !legacyOf(each));
        if (strange === undefined && sentences.length) play.report(sentences, { hand });
        else refuse('report', sentences.join(' '), strange === undefined ? 'there is nothing in it' : `\`${strange}\` is not for a view to say: the text has it`);
      }),
    control: (name, arg, { by } = {}) =>
      asking(by, () => {
        if (name === 'close') play.close();
        else if (name === 'tell') play.tell(arg);
        else if (name !== 'open') play.apply(name, Object.hasOwn(CONTROLS, name) ? () => CONTROLS[name](arg) : () => ({ ok: false, why: `there is no control "${name}"` }));
        else if (Object.hasOwn(stories, arg)) play.open(stories[arg]);
        else if (/[{.]/.test(arg ?? '')) play.open(arg);
        else refuse('control', 'open', `there is no story called "${arg}"`);
      }, arg ?? null),
    /** fn(turn) for every turn, in order → off. */
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    save() {
      // A rule that never happened and does not wait is what an unknown one is.
      const lean = (part) => part && { ...part, rules: part.rules.filter(({ count, was }) => count || was) };
      const { marks, ...rest } = lean(engine.save({ own: true }));
      return { ...rest, format: FORMAT, marks: { act: lean(marks.act), lines: marks.lines.map(lean) }, ahead, tattoos: tattoos.save(), hair: hair.save(), ink: ink.save(), paper: paper.save(), photos: photos.save(), plant: plant.save(), pane: glass.save(), lies: lies.save(), body: body.save(), owns: OWNS };
    },
    play,
  };
  return core;
}
