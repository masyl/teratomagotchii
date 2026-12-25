/**
 * The game played as text alone (docs/TOLD.md part 9, docs/VIEWS.md parts 4 and 5): the engine over a text world, what Toma does as sentences, and
 * what came of it. Nothing of the page nor of the picture, and no language of its own: what is told to the player is written in the world and in the story.
 *
 * What the picture knows by itself, a text world says, as facts and Actions; the few things that a text cannot
 * do are done here: numbers that stay from 0 to 1, the clock, which hand holds what, going where a story asks, the end of an act, letting time pass.
 */
import { PERIODS } from '../core/clock.js';
import { isDay, turnTo } from '../core/month.js';
import { createEngine } from './engine.js';
import { parse, sentence, thingId, verbId } from './lang.js';
import { bindToday, dayIn, nextCircled } from './today.js';

/** The hand that takes when none is said, first. */
const HANDS = [['right', 'Right Hand'], ['left', 'Left Hand']];
/** What happens and is gone, beside what the Actions of the world are. */
const MOMENTS = ['pokes', 'strokes', 'presses', 'grabs', 'releases', 'takes', 'looks at', 'goes to'].map((verb) => `Toma ${verb} Something`);
MOMENTS.push(...['washes', 'dries', 'feeds', 'brushes', 'flips'].map((verb) => `Toma ${verb} Gotchii`));
MOMENTS.push('Toma puts Something', 'Toma dips Something', 'Toma looks around', 'Toma turns Calendar', 'Toma waits', 'Toma stays', 'Gotchii flips', 'Something lands');
// The 3D view carries these out; elsewhere nothing comes of them.
MOMENTS.push('Toma looks Left', 'Toma looks Right', 'Toma looks Front', 'Gotchii goes Home');
MOMENTS.push('Toma tunes Radio');
MOMENTS.push('Toma tucks Something', 'Toma winds Something', 'Toma lifts Something', 'Toma pulls Something');
MOMENTS.push(...['mists', 'fans', 'studies', 'combs', 'trims', 'draws on'].map((verb) => `Toma ${verb} Gotchii`), ...['shakes', 'tears', 'changes', 'rolls', 'opens', 'cuts', 'draws on'].map((verb) => `Toma ${verb} Something`));
/** Whatever Toma did, after what came of it: for what goes on meanwhile. Not told to the views. */
const ACTS = 'Toma acts.';
MOMENTS.push('Toma acts');
MOMENTS.push('Act ends', 'Period ends', 'Day ends', 'Moment passes');
/** How a thing can be to Gotchii: laid on him, or beside him. */
const BESIDE = ['on', 'at'];
/** What a story hears of and cannot say, as in the browser (docs/STORY.md part 5). A null stands for any thing. */
const REPORTED = [
  ['toma', 'hold', null], ['left hand', 'hold', null], ['right hand', 'hold', null], ['toma', 'is asked to', null], ['clock', 'have', 'period'], ['gotchii', 'have', 'grossness'], ['gotchii', 'is', 'drawn on'], ['sponge', 'is', 'wet'], ['spoon', 'is', 'loaded'],
  ...['asleep', 'held', 'tucked in', 'fed', 'washed', 'dried', 'brushed'].map((word) => ['gotchii', 'is', word]),
];

/** The Action of the world that has the radio go to another station. */
const TUNING = 'Tuning';
const round = (value) => Math.round(value * 100) / 100;
const clamp = (value) => Math.min(1, Math.max(0, value));
const periodAt = (hour) => PERIODS.findLast(({ from }) => hour >= from)?.id ?? 'night';
const two = (number) => String(number).padStart(2, '0');
const all = (texts) => [texts].flat().join('\n\n');

/**
 * world: the text that lies under the story, or a list of them, lowest first; lang: 'en' or 'fr'.
 *
 * Everything that is done answers { ok, why, refusal, telling, changed, happened, action, hand, moments }. refusal: why not, in the words of the world,
 * '' when it has none. changed: the sentences that have become so, without the clock and the hands. action: the Action that happened or refused. hand: the
 * one that did it, or null. moments: what happened and is gone, as sentences. telling, in the order it came:
 *   { kind: 'place', name, text, things: [names], holds: [names], hands: how many he has }   what he sees around him: when he looks, and where he has just gone
 *   { kind: 'told', text, by }                                      what happens; by: 'Narrator' when a story says it, not a text of the world
 *   { kind: 'said', who, text }                                     somebody says something
 *   { kind: 'story', text, beats: [{ text, done }] }                a story takes the stage
 *   { kind: 'beat', text, done, of }                                a beat is done, the so manieth of so many
 *   { kind: 'resolved', text }                                      its ending
 *   { kind: 'ended', period }                                       the act is over
 *   { kind: 'asked', name, text }                                   the story asks him to go to a place: its name in the world, and in words
 *   { kind: 'trouble', text }                                       a rule asked for what cannot be here
 */
export function createPlay({ world, lang = 'en' }) {
  const engine = createEngine({ language: () => lang });
  let telling = [];
  let moments = [];
  const listeners = new Set();

  // ─── What the text cannot do by itself ───
  engine.alias('You', 'Toma');
  // A light that is lit is on (docs/STORY.md part 5).
  engine.alias('Lit', 'On');
  const facts = (text) => parse(engine.ask(text)).statements.filter((fact) => !fact.not);
  const valueOf = engine.value;
  /** His numbers are whole hundredths. What was less than one is left here and counts the next time, so that small steps add up to what they say. */
  const left = new Map();
  for (const [verb, sign] of [['gains', 1], ['loses', -1]]) {
    engine.bind(`Gotchii ${verb} Something`, {
      run({ object, value }) {
        if (typeof value !== 'number') throw new Error(`\`${object}\` needs a number from 0 to 1`);
        const to = clamp((valueOf('Gotchii', object) ?? 0) + (left.get(thingId(object)) ?? 0) + sign * Math.max(0, value));
        left.set(thingId(object), to - round(to));
        engine.keep(`Gotchii has ${object} ${round(to)}.`);
      },
    });
  }
  // His numbers: a number, or it is refused.
  for (const what of ['Hunger', 'Dirt', 'Tangle', 'Fatigue', 'Wetness', 'Warmth']) {
    engine.bind(`Gotchii has ${what}`, {
      set({ not, value }) {
        if (not || typeof value !== 'number') throw new Error(`\`${what}\` needs a number from 0 to 1`);
      },
    });
  }
  engine.bind('Something says', {
    run({ subject, value }) {
      if (typeof value !== 'string') throw new Error(`what ${subject} says has to follow, between quotes`);
      telling.push(thingId(subject) === 'narrator' ? { kind: 'told', text: value, by: 'Narrator' } : { kind: 'said', who: subject, text: value });
    },
  });
  // The clock is facts like others: Date, Hour, Minute. Another hour begins at its beginning, or as far in it as was said: 10.25 is a quarter past ten.
  const within = (word, least, below) => ({
    set({ not, value }) {
      if (not || typeof value !== 'number' || value < least || value >= below) throw new Error(`\`${word}\` goes from ${least} to ${below - 1}`);
      if (word === 'Hour') engine.keep(`Clock has Minute ${Math.floor(round(value % 1) * 60)}.`);
    },
  });
  engine.bind('Clock has Hour', within('Hour', 0, 24));
  engine.bind('Clock has Minute', within('Minute', 0, 60));
  engine.bind('Clock has Date', {
    set({ not, value }) {
      if (not || !/^\d{4}-\d\d-\d\d$/.test(value) || Number.isNaN(Date.parse(value))) throw new Error('`Date` is a day in quotes, as in "2026-12-24"');
    },
  });
  engine.bind('Clock has Period', { read: (now) => periodAt(now.value('Clock', 'Hour') ?? 0) });

  // The radio: a rule of the world says "next", the code says which one that is, or the one that was asked for with `Toma tunes the Radio "funk".`
  const stations = () => facts('Something is a Station').map(({ subject }) => thingId(subject));
  let wantedStation = null;
  engine.bind('Radio has Station', {
    keeps: (rule) => rule !== TUNING,
    set({ not, value }, rule) {
      const all = stations();
      if (rule === TUNING) return void engine.keep(`Radio has Station "${wantedStation ?? all[(all.indexOf(valueOf('Radio', 'Station')) + 1) % all.length]}".`);
      if (not || (all.length && !all.includes(value))) throw new Error(`the radio has no such station: there is ${all.map((id) => `"${id}"`).join(', ')}`);
    },
  });

  bindToday(engine, () => lang);

  // Which hand holds what: `Toma holds the Sponge.` is said by the rules, the hand by the code, with it.
  const handsOf = (count) => HANDS.slice(0, count ?? 1);
  const inHand = (name) => facts(`${name} holds Something`)[0]?.object ?? null;
  /** What he holds, by hand: { left, right }. */
  const hands = () => engine.reading(() => Object.fromEntries(HANDS.map(([id, name]) => [id, inHand(name)]).reverse()));
  /** The hands that could take something, the first one first. */
  const freeHands = () => handsOf(valueOf('Toma', 'Hands')).filter(([, name]) => !inHand(name)).map(([id]) => id);
  const holder = (thing) => HANDS.find(([, name]) => thingId(inHand(name) ?? '') === thingId(thing));
  /** The hand that was asked for, and the one that took or let go. */
  let wanted = null;
  let used = null;
  engine.bind('Toma holds Something', {
    set({ object, not }) {
      const has = holder(object);
      if (not) {
        if (!has) return;
        engine.keep(`${has[1]} does not hold ${object}.`);
        [used] = has;
      } else if (!has) {
        const free = freeHands();
        const id = free.includes(wanted) ? wanted : free[0];
        if (!id) return;
        engine.keep(`${Object.fromEntries(HANDS)[id]} holds ${object}.`);
        // What is in a hand lies nowhere.
        for (const { subject, verb, object: at } of lying()) if (thingId(subject) === thingId(object)) engine.keep(`${subject} is not ${verb.slice(3)} ${at}.`);
        for (const prep of BESIDE) for (const { subject } of facts(`${object} is ${prep} Gotchii`)) engine.keep(`${subject} is not ${prep} Gotchii.`);
        used = id;
      }
    },
  });
  // What is laid on him or beside him lies where he is, too.
  for (const prep of BESIDE) engine.bind(`Something is ${prep} Gotchii`, { set: ({ subject, not }) => void (not || engine.keep(`${subject} is on ${place()}.`)) });
  engine.bind('Toma has Free Hands', { read: (now) => handsOf(now.value('Toma', 'Hands')).filter(([, name]) => !now.things(name, 'holds').length).length });

  for (const text of MOMENTS) engine.bind(text);

  const laid = engine.lay(all(world));
  if (!laid.ok) throw new Error(`the world cannot be read: line ${laid.refused[0].line}: ${laid.refused[0].why}`);

  /** The rules of the world, by the identity of their names; and its layers. */
  const written = parse(all(world)).statements;
  const own = new Set(written.flatMap((one) => (one.kind === 'layer' ? one.statements : [one])).filter(({ kind }) => kind === 'rule').map(({ name }) => thingId(name)));
  const ground = new Set(written.filter(({ kind }) => kind === 'layer').map(({ name }) => thingId(name)));

  // Going there is what a rule of the world does. What a story says of it only asks: Toma goes, or stays (docs/STORY.md part 4b).
  const asked = () => facts('Toma is asked to Something')[0]?.object ?? null;
  const unask = () => asked() && engine.keep(`Toma is not asked to ${asked()}.`);
  const isOwn = (rule) => Boolean(rule) && own.has(thingId(rule));
  engine.bind('Toma is at Something', {
    keeps: isOwn,
    set({ object, not }, rule) {
      if (not) throw new Error('say where Toma is instead');
      const isThere = (name) => thingId(name) === thingId(object);
      const places = facts('Something is a Place').map(({ subject }) => subject);
      if (!places.some(isThere)) throw new Error(`there is no place called \`${object}\` in this world: there is ${places.map((name) => `\`${name}\``).join(', ')}`);
      if (isOwn(rule) || isThere(place())) {
        // What he wears goes along.
        for (const { subject } of facts('Something is Clothing')) if (facts(`${subject} is on Gotchii`).length) engine.keep(`${subject} is on ${object}.`);
        return void unask();
      }
      const leads = engine.deeds().some(({ deed }) => ((fact) => verbId(fact.verb) === 'go to' && isThere(fact.object))(parse(deed).statements[0]));
      if (!leads) throw new Error(`there is no place called \`${object}\` that Toma can go to in this world`);
      if (asked() && isThere(asked())) return;
      unask();
      engine.keep(`Toma is asked to ${object}.`);
      telling.push({ kind: 'asked', name: object, text: nameOf(object) });
    },
  });

  // ─── What is within reach ───

  /** What lies where: the facts that put a thing in, on or at a place. */
  function lying() {
    const places = new Set(facts('Something is a Place').map(({ subject }) => thingId(subject)));
    return ['on', 'in', 'at'].flatMap((prep) => facts(`Something is ${prep} Something`)).filter(({ object }) => places.has(thingId(object)));
  }
  /**
   * What keeps a deed from being done from where Toma is: the thing in it that lies at another place, or the other place that something is put on. A place
   * itself can be seen from anywhere, and gone to. → (its sentence, taken apart) → the name of that thing, or null
   */
  function reach() {
    const [here, places, far] = engine.reading(() => {
      const at = thingId(place() ?? '');
      // A photo that was not taken yet is nowhere (src/game/photos.js).
      const untaken = facts('Something is a Snapshot').filter(({ subject }) => !facts(`${subject} is a Prop`).length);
      return [at, new Set(facts('Something is a Place').map(({ subject }) => thingId(subject))), new Set([...lying().filter(({ object }) => thingId(object) !== at), ...untaken].map(({ subject }) => thingId(subject)))];
    });
    return ({ object, where }) => {
      if (object && far.has(thingId(object))) return object;
      return where && (far.has(thingId(where)) || (places.has(thingId(where)) && thingId(where) !== here)) ? where : null;
    };
  }
  const deedOf = (said) => parse(said).statements[0];

  // ─── What came of it ───
  const text = (name, what = 'Text') => String(valueOf(name, what) ?? '');
  /** The name of a thing in the player's language, as in the middle of a sentence. */
  const nameOf = (name) => text(name) || name;
  const filled = (words, object) => (object ? words.replace('…', () => nameOf(object)) : words);
  const holds = () => facts('Toma holds Something').map(({ object }) => object);
  const place = () => facts('Toma is at Something')[0]?.object;
  /** Where things lie at a place, in words: the windowsill of the window. */
  const surfaceOf = (name) => text(`${name} Middle`) || nameOf(name);

  let before = engine.act();
  const beatsOf = ({ beats }) => beats.map(({ name, text: label, done }) => ({ text: label || name, done }));
  /** The act has moved: what is new of it. */
  function followAct() {
    const act = engine.act();
    const last = before;
    before = act;
    if (act.phase === 'open') return;
    const isNew = last.story !== act.story || last.phase === 'open';
    if (isNew) telling.push({ kind: 'story', text: act.text || act.story, beats: beatsOf(act) });
    const wasDone = (name) => !isNew && last.beats.some((beat) => beat.name === name && beat.done);
    act.beats.forEach(({ name, text: label, done }) => {
      if (done && !isNew && !wasDone(name)) telling.push({ kind: 'beat', text: label || name, done: act.beats.filter((beat) => beat.done).length, of: act.beats.length });
    });
    if (act.phase === 'epilogue' && last.phase !== 'epilogue') telling.push({ kind: 'resolved', text: act.ending || act.text || act.story });
  }

  /** The verb of what Toma is doing. */
  let deed = null;
  engine.on(({ type, name, text: words, object }) => {
    if (type === 'moment' && words !== ACTS) moments.push(words);
    if (type === 'act') followAct();
    if (type === 'line') telling.push({ kind: 'said', who: 'Toma', text: words });
    if (type === 'action' && deed === 'look around') telling.push(around());
    if (type === 'action' || type === 'rule') {
      const told = type === 'rule' && isAction(name) ? '' : filled(text(name, 'Telling'), facts(`${name} tells of Something`)[0]?.object ?? object);
      if (told) telling.push({ kind: 'told', text: told });
    }
    // What he sees there is looked at once all that comes of it has happened.
    if (type === 'action' && deed === 'go to') telling.push({ kind: 'place' });
    if (type === 'action' && deed === 'look at') telling.push({ kind: 'told', text: text(object, 'Description') });
  });
  const isAction = (name) => facts(`${name} is an Action`).length > 0;

  function around() {
    const here = place();
    const things = facts(`Something is on ${here}`).map(({ subject }) => nameOf(subject));
    return { kind: 'place', name: surfaceOf(here), text: text(here, 'Description'), things, holds: holds().map(nameOf), hands: handsOf(valueOf('Toma', 'Hands')).length };
  }

  /** The clock and the hands are told apart from what changed. */
  const isAside = (line) => /^(Clock has|(Left|Right) Hand) /.test(line);

  /** Has something happen, gathers what came of it, and tells whoever listens. asked: { kind: 'do' | 'report' | 'control', sentence }. */
  function turn(happen, asked) {
    telling = [];
    moments = [];
    used = null;
    const session = () => engine.mark().session.split('\n').filter((line) => line && !isAside(line));
    const was = new Set(session());
    const last = engine.report().refused.at(-1);
    const answer = happen();
    for (const each of telling) if (each.kind === 'place' && !each.name) Object.assign(each, around());
    const refused = engine.report().refused;
    // What a rule asked for and could not have.
    for (const { rule, why } of refused.slice(refused.indexOf(last) + 1)) if (rule) telling.push({ kind: 'trouble', text: why });
    const { ok, why = null, refusal = '', happened = [], action = null, hand = null } = answer;
    const told = { ...answer, ok, why, refusal, telling, changed: session().filter((line) => !was.has(line)), happened, action, hand, moments };
    for (const fn of [...listeners]) fn({ ...asked, ...told });
    return told;
  }

  /**
   * Why not, for the player. When the thing should be something it is not (`Sponge is Wet`), the word for it answers, or else the thing; and else the Action.
   */
  function refusalOf({ action, missing }, object) {
    const fact = missing && parse(missing).statements[0];
    const asked = [...(fact && verbId(fact.verb) === 'is' ? [fact.object, fact.subject] : []), action].filter(Boolean);
    for (const name of asked) {
      const words = text(name, 'Refusal');
      if (words) return filled(words, object);
    }
    return '';
  }

  const isLine = (name) => facts(`${name} is a Line`).length > 0;
  /** What the code does itself, under a name whose texts are in the world: when it can be done, and what comes of it. */
  const OWN = [
    { name: 'Waiting', sentence: 'Toma waits.', can: () => (engine.act().phase === 'open' ? null : 'time waits for the story to end'), run: wait },
    { name: 'Staying', sentence: 'Toma stays.', can: () => (asked() ? null : 'nobody asks Toma to go anywhere'), run: stay },
    { name: 'Ending The Act', sentence: 'Toma ends Act.', run: finish },
    { name: 'Giving Up', sentence: 'Toma gives up.', run: leave },
  ];
  /** Done by the code too, but for the day that comes with it: `Toma turns the Calendar "2026-12-30".` */
  const TURNING = { name: 'Turning The Calendar', sentence: 'Toma turns Calendar.' };
  const isTurning = (fact) => verbId(fact.verb) === 'turn' && thingId(fact.object ?? '') === 'calendar' && !fact.where && text(TURNING.name) !== '';
  /** The date becomes that day, and nothing else does: neither the hour, nor what a period or a night would do. Not while a story holds the time. */
  function turnCalendar(fact, said) {
    return turn(() => {
      const { name } = TURNING;
      const away = reach()(fact);
      if (away) return { ok: false, why: `\`${away}\` is not where Toma is`, action: name, refusal: filled(text('Out Of Reach', 'Refusal'), away) };
      if (hasStory()) return { ok: false, why: 'time stands still while a story is loaded', action: name, refusal: text(name, 'Refusal') };
      if (!isDay(fact.value)) return { ok: false, why: 'the day it is turned to has to follow, in quotes, as in "2026-12-24"', action: name };
      engine.keep(`Clock has Date "${fact.value}".`);
      return { ...engine.enact(turnTo(fact.value)), action: name };
    }, { kind: 'do', sentence: said });
  }
  /** What stands for all the days it can be turned to: the next circled one, and `day`, the name of the deed with a blank for any other. */
  function turning() {
    if (!text(TURNING.name) || hasStory() || reach()(deedOf(TURNING.sentence))) return [];
    const id = nextCircled(time().date);
    const day = text(TURNING.name);
    return [{ name: TURNING.name, sentence: turnTo(id), object: null, with: null, text: day.replace('…', () => dayIn(lang, id)), day }];
  }

  const canDo = { 'Ending The Act': () => engine.act().phase === 'epilogue', 'Giving Up': () => engine.act().phase === 'stage' };
  const doable = ({ name, can }) => (can ? can() === null : canDo[name]());

  function perform({ name, sentence: said, can, run }) {
    return turn(() => {
      const why = can?.();
      const answer = why ? { ok: false, why } : run(name);
      return { ...answer, action: name, ...(!answer.ok && { refusal: text(name, 'Refusal') }) };
    }, { kind: 'do', sentence: said });
  }
  /** What is told of one of them, before what comes of it. */
  const announce = (name) => text(name, 'Telling') && telling.push({ kind: 'told', text: text(name, 'Telling') });

  /** Does what a sentence says: `Toma takes the Brush.`, or `Toma says Good Night.` for a line. by: the name of the Action, when it matters which; hand: 'left' or 'right'. */
  function act(said, { by, hand = null } = {}) {
    const { statements, errors } = parse(said);
    const [fact] = statements;
    const isPlain = fact?.kind === 'fact' && !fact.not && !errors.length && statements.length === 1;
    const plain = isPlain ? sentence(fact) : String(said).trim();
    if (isPlain && verbId(fact.verb) === 'say' && fact.object && thingId(fact.subject) === 'toma' && isLine(fact.object)) return say(fact.object);
    if (isPlain && thingId(fact.subject) === 'toma' && isTurning(fact) && (by === undefined || by === TURNING.name)) return turnCalendar(fact, plain);
    const mine = OWN.find((each) => thingId(plain) === thingId(each.sentence));
    if (mine && (by === undefined || by === mine.name)) return perform(mine);
    return turn(() => {
      deed = fact?.kind === 'fact' ? verbId(fact.verb) : null;
      wanted = hand;
      wantedStation = null;
      if (isPlain && deed === 'tune' && fact.value !== undefined) {
        if (!stations().includes(fact.value)) return { ok: false, why: `there is no station "${fact.value}": there is ${stations().map((id) => `"${id}"`).join(', ')}`, hand };
        wantedStation = fact.value;
      }
      const before = hands();
      const isDeed = (each) => (by === undefined || each.name === by) && ((one) => verbId(one.verb) === deed && [thingId(fact.object ?? ''), 'something'].includes(thingId(one.object ?? '')) && thingId(one.where ?? '') === thingId(fact.where ?? ''))(deedOf(each.deed));
      const away = isPlain ? reach()(fact) : null;
      const action = away && engine.deeds().find(isDeed)?.name;
      if (action) return { ok: false, why: `\`${away}\` is not where Toma is`, action, hand, refusal: filled(text('Out Of Reach', 'Refusal'), away) };
      const isFree = (need) => /^Toma has Free Hands\b/.test(need);
      const answer = engine.perform(said, { by, against: (needs) => (hand && before[hand] && needs.find(isFree)) || null });
      wanted = null;
      if (answer.ok) {
        const { happened } = engine.enact(ACTS);
        answer.happened = [...answer.happened, ...happened];
        const { needs } = engine.deeds().find(({ name }) => name === answer.action);
        const tool = needs.map(toolOf).find(Boolean);
        const free = needs.some(isFree) ? (hand ?? handsOf(valueOf('Toma', 'Hands')).find(([id]) => !before[id])?.[0]) : null;
        return { ...answer, hand: used ?? (tool && Object.keys(before).find((id) => before[id] && thingId(before[id]) === thingId(tool))) ?? free ?? hand };
      }
      const isHere = !answer.missing || !fact?.object || valueOf(fact.object, 'Description') !== undefined;
      return isHere ? { ...answer, hand, refusal: refusalOf(answer, fact?.object) } : { ...answer, hand, why: `there is no \`${fact.object}\` here` };
    }, { kind: 'do', sentence: plain });
  }
  const say = (name) => turn(() => engine.say(name), { kind: 'do', sentence: `Toma says ${name}.` });
  /** The thing that this need of an Action wants in the hand, or null: `Toma holds Sponge.` */
  const toolOf = (need) => /^Toma holds (?!Nothing\.|Something\.|It\.)(.+)\.$/.exec(need)?.[1] ?? null;

  // ─── Time ───

  /** The clock as it stands: { date, hour, minute, period }. */
  function time() {
    const hour = Math.floor(valueOf('Clock', 'Hour') ?? 0);
    return { date: String(valueOf('Clock', 'Date') ?? ''), hour, minute: Math.floor(valueOf('Clock', 'Minute') ?? 0), period: periodAt(hour) };
  }
  /** The same as a Date, local; and the clock set to one. */
  function now() {
    const { date, hour, minute } = time();
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day, hour, minute);
  }
  function setClock(date) {
    engine.keep(`Clock has Date "${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}".`);
    engine.keep(`Clock has Hour ${date.getHours()}.`);
    engine.keep(`Clock has Minute ${date.getMinutes()}.`);
  }
  /** The next period: what is said as this one ends, and go(), which has the clock there; from the night, at the dawn that follows. */
  function nextPeriod() {
    const { at } = PERIODS[(PERIODS.findIndex(({ id }) => id === time().period) + 1) % PERIODS.length];
    const from = now();
    const to = new Date(from);
    to.setHours(...at, 0, 0);
    if (to <= from) to.setDate(to.getDate() + 1);
    return { ends: ['Period ends.', ...(at === PERIODS[0].at ? ['Day ends.'] : [])], go: () => setClock(to) };
  }

  function wait(name) {
    announce(name);
    const { ends, go } = nextPeriod();
    const { happened } = engine.enact(ends.join(' '));
    go();
    return { ok: true, happened: [...happened, ...engine.enact('Toma waits.').happened] };
  }
  function stay(name) {
    announce(name);
    unask();
    return engine.enact('Toma stays.');
  }
  /** The act ends: the rules hear of it, the clock goes to the next period, and what lasts an Act is over. */
  function finish() {
    const { ends, go } = nextPeriod();
    const answer = engine.endAct(['Act ends.', ...ends]);
    if (!answer.ok) return answer;
    unask();
    go();
    for (const { subject: word } of facts('Something lasts an Act')) for (const { subject } of facts(`Something is ${word}`)) engine.keep(`${subject} is not ${word}.`);
    telling.push({ kind: 'ended', period: time().period });
    return { ...answer, happened: [...answer.happened, ...engine.update()] };
  }
  function leave(name) {
    if (canDo[name]()) announce(name);
    const answer = engine.giveUp();
    if (answer.ok) unask();
    return answer;
  }

  /** What the story cannot say, as the browser would refuse it; and a name of the world given by mistake to a Line, a Beat or a Story, which would take the Action away. */
  function reserved(story) {
    const layers = parse(story).statements.filter((one) => one.kind === 'layer' && ground.has(thingId(one.name)));
    const said = parse(story).statements.flatMap((one) => (one.kind === 'layer' ? one.statements : [one])).flatMap((one) => (one.kind === 'rule' ? one.then : [one]));
    const who = (fact) => (thingId(fact.subject) === 'you' ? 'toma' : thingId(fact.subject));
    const isSo = (fact) => engine.ask(sentence({ ...fact, change: undefined })) === sentence(fact);
    const taken = said.filter((fact) => fact.kind === 'fact' && !fact.not && own.has(thingId(fact.subject)) && (verbId(fact.verb) === 'is beat of' || (verbId(fact.verb) === 'is' && ['line', 'story'].includes(thingId(fact.object ?? '')))));
    const unsaid = said
      .filter((fact) => fact.kind === 'fact' && fact.object && REPORTED.some(([s, v, o]) => who(fact) === s && verbId(fact.verb) === v && (!o || thingId(fact.object) === o)) && !isSo(fact))
      .map((fact) => ({ line: fact.line, column: fact.column, text: sentence(fact), why: 'the story cannot say this: only what is done makes it so' }));
    const laidOver = layers.map(({ line, column, name }) => ({ line, column, text: name, why: `\`${name}\` is a layer of the world: a story layer needs another name` }));
    return [...laidOver, ...unsaid, ...taken.map((fact) => ({ line: fact.line, column: fact.column, text: sentence(fact), why: `\`${fact.subject}\` is the name of a rule of the world: give this one another name` }))];
  }

  /** Lays a story over the world, in the place of the one there was → the answer of a turn, with `refused`: what in it is wrong. */
  function open(story) {
    return turn(() => {
      const wrong = reserved(story);
      if (wrong.length) return { ok: false, why: wrong[0].why, refused: wrong };
      const before = engine.save({ own: true });
      close();
      const told = engine.tell(story, { layer: 'Story' });
      if (!told.ok) engine.restore(before);
      return { ...told, why: told.refused[0]?.why ?? null };
    }, { kind: 'control', sentence: 'open' });
  }
  /** What is told by an agent: with no story to put them in, plain facts are said as a rule says them. options: of `engine.tell`. */
  function tell(text, options) {
    return turn(() => {
      const wrong = reserved(text);
      if (wrong.length) return { ok: false, why: wrong[0].why, refused: wrong };
      const { statements, errors } = parse(text);
      const isPlain = !options && !errors.length && statements.length > 0 && statements.every(({ kind }) => kind === 'fact');
      const answer = isPlain && !hasStory() ? engine.enact(text) : engine.tell(text, options);
      return { ...answer, why: answer.refused[0]?.why ?? null };
    }, { kind: 'control', sentence: 'tell' });
  }
  /** Whether a story is loaded: a layer of the world is none. */
  const hasStory = () => engine.layers().some(({ kind }) => kind === 'story');
  function close() {
    for (const { name } of engine.layers().filter(({ kind }) => kind === 'story')) engine.remove(name);
    unask();
  }

  return {
    engine,
    open,
    close: () => turn(() => (close(), { ok: true, happened: engine.update() }), { kind: 'control', sentence: 'close' }),
    hasStory,
    tell,
    /** The story that is loaded: { lines: how many it has, on offer or not }, or null. */
    story: () => (hasStory() ? { lines: facts('Something is a Line').length } : null),
    do: act,
    say,
    endAct: () => perform(OWN[2]),
    giveUp: () => perform(OWN[3]),
    /** Whatever else has something happen through the engine, told to those who listen like all the rest: name, and a function that gives { ok, why, happened }. */
    apply: (name, happen, kind = 'control') => turn(happen, { kind, sentence: name }),
    /** Carries out what a package of the picture says is so (docs/VIEWS.md part 6.2). */
    report: (sentences, { hand = null } = {}) =>
      turn(() => {
        wanted = hand;
        try {
          return engine.enact(sentences.join('\n'));
        } finally {
          wanted = null;
        }
      }, { kind: 'report', sentence: sentences.join(' ') }),
    /** fn(the answer, with `kind` and `sentence`) after everything that was asked → off. */
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setLang: (to) => void (lang = to),
    time,
    now,
    setClock,
    hands,
    place,
    /** The place a story asks him to go to, or null; and that offer taken back. */
    asked,
    unask,
    /** How the game stands, and back to it: for a check that tries every way from one point. The story stays the same. */
    mark: engine.mark,
    back(past) {
      engine.back(past);
      before = engine.act();
    },
    /** The words of every thing: name → { text, description }. What the code does itself is no thing. */
    texts() {
      const found = engine.texts();
      for (const { name } of [...OWN, TURNING]) delete found[name];
      return found;
    },
    /** What Toma can do now: { name (of the Action), sentence, object (when it is for any thing), with (what has to be held for it), text }, and day for what can be done with any day (`turning`). */
    actions: () => engine.reading(() => {
      const far = reach();
      const tools = new Map(engine.deeds().map(({ name, needs }) => [name, needs.map(toolOf).find(Boolean) ?? null]));
      return [...engine.actions().filter(({ sentence: said }) => !far(deedOf(said))).map((each) => ({ ...each, with: tools.get(each.name) })), ...OWN.filter(doable).map(({ name, sentence: said }) => ({ name, sentence: said, object: null, with: null }))].map((each) => ({ ...each, text: filled(text(each.name), each.object) || each.sentence })).concat(turning());
    }),
    /** Whether what a sentence names is where Toma is, or in his hands. */
    reaches: (said) => reach()(deedOf(said)) === null,
    /** The lines on offer now: { name, text }. */
    lines: engine.lines,
    act: engine.act,
    /** Every Action, doable now or not: { name, deed, needs, text, words }, with the blank `…` of an Action that is for any thing. */
    deeds: () => engine.reading(() => [...engine.deeds(), ...[...OWN, TURNING].filter(({ name }) => name !== TURNING.name || text(name)).map(({ name, sentence: said }) => ({ name, deed: said, needs: [] }))].map((each) => ({ ...each, text: text(each.name), words: text(each.name, 'Words') }))),
    /** Whatever can be looked at: { name, text, words }. */
    things: () => engine.reading(() => facts('Something has Description').map(({ subject }) => ({ name: subject, text: nameOf(subject), words: text(subject, 'Words') }))),
    nameOf,
  };
}
