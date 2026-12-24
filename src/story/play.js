/**
 * The game played as text alone (docs/TOLD.md part 9): the engine over a text world, what Toma does as sentences, and what came of it.
 * Nothing of the page nor of the picture, and no language of its own: what is told to the player is written in the world and in the story.
 *
 * What the browser game gives a story through bindings.js, a text world says itself, as facts and Actions; the few things that a text cannot
 * do are bound here under the same sentences: numbers that stay from 0 to 1, the clock, the places there are, and what only the code may say.
 */
import { PERIODS } from '../core/clock.js';
import { createEngine } from './engine.js';
import { parse, sentence, thingId, verbId } from './lang.js';

/** The time the first act is at: the evening. */
const HOUR = 20;
/** What happens and is gone, beside what the Actions of the world are. */
const MOMENTS = ['pokes', 'strokes', 'presses', 'grabs', 'releases', 'takes', 'looks at'].map((verb) => `Toma ${verb} Something`);
MOMENTS.push(...['washes', 'dries', 'feeds', 'brushes', 'flips'].map((verb) => `Toma ${verb} Gotchii`));
MOMENTS.push('Toma puts Something', 'Toma dips Something', 'Toma looks around', 'Gotchii flips', 'Something lands', 'Act ends', 'Day ends');
/** What a story hears of and cannot say, as in the browser (docs/STORY.md part 5). A null stands for any thing. */
const REPORTED = [
  ['toma', 'hold', null], ['toma', 'is asked to', null], ['clock', 'have', 'period'], ['gotchii', 'have', 'grossness'], ['sponge', 'is', 'wet'], ['spoon', 'is', 'loaded'],
  ...['asleep', 'held', 'tucked in', 'fed', 'washed', 'dried', 'brushed'].map((word) => ['gotchii', 'is', word]),
];

const round = (value) => Math.round(value * 100) / 100;
const clamp = (value) => Math.min(1, Math.max(0, value));
const periodAt = (hour) => PERIODS.findLast(({ from }) => hour >= from)?.id ?? 'night';

/**
 * world: the text that lies under the story; lang: 'en' or 'fr'.
 *
 * Everything that is done answers { ok, why, refusal, telling, changed, happened }. refusal: why not, in the words of the world, '' when it has none.
 * changed: the sentences that have become so. telling, in the order it came:
 *   { kind: 'place', name, text, things: [names], holds: [names] }   what he sees around him
 *   { kind: 'told', text }                                          what happens
 *   { kind: 'said', who, text }                                     somebody says something
 *   { kind: 'story', text, beats: [{ text, done }] }                a story takes the stage
 *   { kind: 'beat', text, done, of }                                a beat is done, the so manieth of so many
 *   { kind: 'resolved', text }                                      its ending
 *   { kind: 'ended', period }                                       the act is over
 *   { kind: 'trouble', text }                                       a rule asked for what cannot be here
 */
export function createPlay({ world, lang = 'en' }) {
  let hour = HOUR;
  const engine = createEngine({ language: () => lang, outside: { take: () => hour, give: (value) => (hour = value) } });
  let telling = [];

  // ─── What the text cannot do by itself ───
  engine.alias('You', 'Toma');
  // A light that is lit is on (docs/STORY.md part 5).
  engine.alias('Lit', 'On');
  const facts = (text) => parse(engine.ask(text)).statements.filter((fact) => !fact.not);
  const valueOf = engine.value;
  for (const [verb, sign] of [['gains', 1], ['loses', -1]]) {
    engine.bind(`Gotchii ${verb} Something`, {
      run({ object, value }) {
        if (typeof value !== 'number') throw new Error(`\`${object}\` needs a number from 0 to 1`);
        engine.keep(`Gotchii has ${object} ${round(clamp((valueOf('Gotchii', object) ?? 0) + sign * Math.max(0, value)))}.`);
      },
    });
  }
  engine.bind('Something says', {
    run({ subject, value }) {
      if (typeof value !== 'string') throw new Error(`what ${subject} says has to follow, between quotes`);
      telling.push(thingId(subject) === 'narrator' ? { kind: 'told', text: value } : { kind: 'said', who: subject, text: value });
    },
  });
  engine.bind('Clock has Hour', {
    read: () => hour,
    set({ not, value }) {
      if (not || typeof value !== 'number' || value < 0 || value >= 24) throw new Error('`Hour` goes from 0 to 23');
      hour = Math.floor(value);
    },
  });
  engine.bind('Clock has Period', { read: () => periodAt(hour) });
  // They are about the picture alone.
  for (const text of ['Toma looks Left', 'Toma looks Right', 'Toma looks Front', 'Gotchii goes Home']) engine.bind(text, { run() {} });
  for (const text of MOMENTS) engine.bind(text);

  const laid = engine.load(world);
  if (!laid.ok) throw new Error(`the world cannot be read: line ${laid.refused[0].line}: ${laid.refused[0].why}`);

  engine.bind('Toma is at Something', {
    set({ object, not }) {
      if (not) throw new Error('say where Toma is instead');
      const places = facts('Something is a Place').map(({ subject }) => subject);
      if (!places.some((name) => thingId(name) === thingId(object))) throw new Error(`there is no place called \`${object}\` in this world: there is ${places.map((name) => `\`${name}\``).join(', ')}`);
    },
  });

  // ─── What came of it ───
  const text = (name, what = 'Text') => String(valueOf(name, what) ?? '');
  /** The name of a thing in the player's language, as in the middle of a sentence. */
  const nameOf = (name) => text(name) || name;
  const filled = (words, object) => (object ? words.replace('…', () => nameOf(object)) : words);
  const holds = () => facts('Toma holds Something').map(({ object }) => object);
  const place = () => facts('Toma is at Something')[0]?.object;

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
    if (type === 'act') followAct();
    if (type === 'line') telling.push({ kind: 'said', who: 'Toma', text: words });
    if (type === 'action' && deed === 'look around') telling.push(around());
    if (type === 'action' || type === 'rule') {
      const told = type === 'rule' && isAction(name) ? '' : filled(text(name, 'Telling'), object);
      if (told) telling.push({ kind: 'told', text: told });
    }
    if (type === 'action' && deed === 'look at') telling.push({ kind: 'told', text: text(object, 'Description') });
  });
  const isAction = (name) => facts(`${name} is an Action`).length > 0;

  function around() {
    const here = place();
    const things = facts(`Something is on ${here}`).map(({ subject }) => nameOf(subject));
    return { kind: 'place', name: nameOf(here), text: text(here, 'Description'), things, holds: holds().map(nameOf) };
  }

  /** Has something happen, and gathers what came of it. */
  function turn(happen) {
    telling = [];
    const session = () => engine.mark().session.split('\n').filter(Boolean);
    const was = new Set(session());
    const last = engine.report().refused.at(-1);
    const answer = happen();
    const refused = engine.report().refused;
    // What a rule asked for and could not have.
    for (const { rule, why } of refused.slice(refused.indexOf(last) + 1)) if (rule) telling.push({ kind: 'trouble', text: why });
    return { ok: answer.ok, why: answer.why ?? null, refusal: answer.refusal ?? '', telling, changed: session().filter((line) => !was.has(line)), happened: answer.happened };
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
  /** Does what a sentence says: `Toma takes the Brush.`, or `Toma says Good Night.` for a line. by: the name of the Action, when it matters which. */
  function act(asked, { by } = {}) {
    const [fact] = parse(asked).statements;
    if (fact?.kind === 'fact' && !fact.not && verbId(fact.verb) === 'say' && fact.object && thingId(fact.subject) === 'toma' && isLine(fact.object)) return say(fact.object);
    return turn(() => {
      deed = fact?.kind === 'fact' ? verbId(fact.verb) : null;
      const answer = engine.perform(asked, { by });
      if (answer.ok) return answer;
      const isHere = !answer.missing || !fact.object || valueOf(fact.object, 'Description') !== undefined;
      return isHere ? { ...answer, refusal: refusalOf(answer, fact.object) } : { ...answer, why: `there is no \`${fact.object}\` here` };
    });
  }
  const say = (name) => turn(() => engine.say(name));

  /** The player ends the act: the rules hear of it, the clock goes to the next period, and what lasts an Act is over. */
  function endAct() {
    return turn(() => {
      const next = (PERIODS.findIndex(({ id }) => id === periodAt(hour)) + 1) % PERIODS.length;
      const answer = engine.endAct(['Act ends.', ...(next === 0 ? ['Day ends.'] : [])]);
      if (!answer.ok) return answer;
      hour = PERIODS[next].at[0];
      for (const { subject: word } of facts('Something lasts an Act')) for (const { subject } of facts(`Something is ${word}`)) engine.keep(`${subject} is not ${word}.`);
      telling.push({ kind: 'ended', period: periodAt(hour) });
      return { ...answer, happened: [...answer.happened, ...engine.update()] };
    });
  }

  /** The rules of the world, by the identity of their names. */
  const own = new Set(parse(world).statements.flatMap((one) => (one.kind === 'layer' ? one.statements : [one])).filter(({ kind }) => kind === 'rule').map(({ name }) => thingId(name)));

  /** What the story cannot say, as the browser would refuse it; and a name of the world given by mistake to a Line, a Beat or a Story, which would take the Action away. */
  function reserved(story) {
    const said = parse(story).statements.flatMap((one) => (one.kind === 'layer' ? one.statements : [one])).flatMap((one) => (one.kind === 'rule' ? one.then : [one]));
    const who = (fact) => (thingId(fact.subject) === 'you' ? 'toma' : thingId(fact.subject));
    const isSo = (fact) => engine.ask(sentence({ ...fact, change: undefined })) === sentence(fact);
    const taken = said.filter((fact) => fact.kind === 'fact' && !fact.not && own.has(thingId(fact.subject)) && (verbId(fact.verb) === 'is beat of' || (verbId(fact.verb) === 'is' && ['line', 'story'].includes(thingId(fact.object ?? '')))));
    const unsaid = said
      .filter((fact) => fact.kind === 'fact' && fact.object && REPORTED.some(([s, v, o]) => who(fact) === s && verbId(fact.verb) === v && (!o || thingId(fact.object) === o)) && !isSo(fact))
      .map((fact) => ({ line: fact.line, column: fact.column, text: sentence(fact), why: 'the story cannot say this: only what is done makes it so' }));
    return [...unsaid, ...taken.map((fact) => ({ line: fact.line, column: fact.column, text: sentence(fact), why: `\`${fact.subject}\` is the name of a rule of the world: give this one another name` }))];
  }

  /** Lays a story over the world → the answer of a turn, with `refused`: what in it is wrong. */
  function open(story) {
    const wrong = reserved(story);
    if (wrong.length) return { ok: false, why: wrong[0].why, refusal: '', telling: [], changed: [], happened: [], refused: wrong };
    let refused = [];
    const answer = turn(() => {
      const told = engine.tell(story, { layer: 'Story' });
      refused = told.refused;
      return { ...told, why: refused[0]?.why ?? null };
    });
    return { ...answer, refused };
  }

  return {
    engine,
    open,
    do: act,
    say,
    endAct,
    giveUp: () => turn(engine.giveUp),
    /** How the game stands, and back to it: for a check that tries every way from one point. The story stays the same. */
    mark: engine.mark,
    back(past) {
      engine.back(past);
      before = engine.act();
    },
    /** What Toma can do now: { name (of the Action), sentence, object, text }. */
    actions: () => engine.actions().map((each) => ({ ...each, text: filled(text(each.name), each.object) || each.sentence })),
    /** The lines on offer now: { name, text }. */
    lines: engine.lines,
    act: engine.act,
    /** Every Action, doable now or not: { name, deed, needs, text, words }, with the blank `…` of an Action that is for any thing. */
    deeds: () => engine.deeds().map((each) => ({ ...each, text: text(each.name), words: text(each.name, 'Words') })),
    /** Whatever can be looked at: { name, text, words }. */
    things: () => facts('Something has Description').map(({ subject }) => ({ name: subject, text: nameOf(subject), words: text(subject, 'Words') })),
    nameOf,
  };
}
