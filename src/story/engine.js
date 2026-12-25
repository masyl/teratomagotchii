/**
 * The story engine (docs/STORY.md parts 3, 4, 4b, 6 and 9): layers of facts, rules, what the code offers, the door.
 * Pure JavaScript: the game is reached only through `bind`, and stories come in and go out only as text.
 *
 * What was decided where the document leaves room:
 *
 * Facts
 * - What nothing says is not so: `not` is true of what is denied and of what is unknown.
 * - A condition without a value accepts any value. Text is compared exactly, capitals included.
 * - A sentence replaces the one about the same thing, verb and thing in its layer, and keeps its place there.
 * - `is Off` is the denial of `is On`, for anything: one fact, kept as `is On` denied and written `is Off`.
 *   So `X is Off` is also true when nothing says that X is On.
 * Places
 * - Saying that a thing is in, on or at a Place takes away every other such sentence about it, the same Place with
 *   another of the three verbs included. Its own layer loses them; those of lower layers are denied in its layer.
 * - A higher story layer that puts the thing elsewhere still wins: it gets the denial of the new sentence. So the
 *   order of telling does not matter, only the pile; `move` settles the places again.
 * - Whether something is a Place is looked at once the whole text is read. Calling it a Place later changes nothing
 *   that was said before.
 * - What the World reads is left alone on both sides: saying it takes nothing away, and it is never taken away.
 * Bindings
 * - The most precise pattern wins (`Toma is at Desk` before `Toma is at Something`). What a binding reads is never
 *   looked up in a layer. What can be set but not read is set and also kept, since the World cannot answer for it.
 * - In a layer that does not count when it is told (off, or in another language), `set` and `run` are not called;
 *   the sentence is kept (a command is not), and nothing is called when the layer counts again.
 * - `true` and `false` from read() are said and denied; a number or a text is a value. A read() that throws, or
 *   that names a thing the language cannot write, is reported once and says nothing.
 * Telling
 * - A sentence the code only reports is refused, unless the World says the same now: then it is kept, and changes nothing.
 * - The default layer is the highest story layer that counts now, not one that is off or in another language
 *   (when none counts, the highest of all). It is chosen before the new text is added.
 * - `5 more` told directly is worked out once and kept as its result. In a rule, it is worked out each time.
 * - `Something`, `Nothing` and comparisons only ask: they are refused outside a `when`, as `5 more` is inside one.
 * - The name of a rule or of a layer is not a new word where it is defined.
 * - When a `set` refuses, the ones already made are set back to what the World said before (what cannot be read
 *   cannot be set back). Commands run last, and cannot be taken back.
 * Rules
 * - All rules of a pass are looked at before any of them acts; then again, until nothing happens.
 * - A rule that is off, or that has reached its Limit, still follows its `when`: switched on again, it waits for
 *   the next time it becomes true. Its memory goes by name: telling it again changes it without making it new,
 *   forgetting it does. `load` keeps the memory of the rules that are still there.
 * - A rule without a `when` is refused by `tell` unless it is a Line; one that got there otherwise never happens.
 * - A moment is gone after the update, so the same moment raised for the next update makes its rules happen again.
 * - A moment that is told, or said in a `then`, is there until the rules have come to rest, then gone. The same moment
 *   said twice in that time is one. It cannot be denied. In a layer that does not count it does nothing.
 * - A rule that says a layer `is On`, `is Off` or `speaks` a language says it in Session: a reset undoes it, the
 *   exported story does not change, and telling the same thing directly takes over again.
 * - Telling or forgetting a sentence takes it out of Session, even in a layer that does not count.
 * - A command in a `when` is refused, since nothing keeps it. A saved game is restored without these checks.
 * Lines
 * - `X says <Name of a rule>` is a moment, wherever it comes from (`say`, `tell`, a `then`, the code). It makes the
 *   line happen when it is on offer; when it is not, only `say` refuses, and the others are heard and nothing more.
 * - The line acts first, alone; then the other rules are looked at. It happens once at most until they come to rest.
 * - `line` is emitted before its `then` (what he says comes before what follows), `rule` after, as for any rule.
 * The act
 * - `is Begun`, `is Done`, `is Resolved`, `is Played` and `has Plays` are bound here, over what a layer, Session or the text being
 *   told calls a Story or a Beat: the World says them. Of any other thing they are words like others.
 *   Begun and Resolved can be said, not denied. In the epilogue the story is both.
 * - A beat happens as soon as its `when` holds while its story is begun, also when it held before. One that is Off is not awaited.
 * - A story is resolved with all its beats done: those that had not happened are ticked, and their `then` is left out.
 * - Unticked by hand, a beat waits for its `when` to become true again; in the epilogue that puts the story back on the stage.
 * - A story that is in no layer any more leaves the stage, and is not remembered as played.
 * - What can be gone back to: the beginning of the act, and before each of its last lines. Going back makes no rule happen:
 *   what holds then counts as having held.
 * Actions (rule 18)
 * - The first sentence of the `when` of an Action is what is done; the others are what it needs. It happens only through `perform`:
 *   the same moment said by a rule or by the game is heard by the other rules, and does not do it.
 * - `Something` in that first sentence is whatever is named; `It` is that thing in the rest of the rule. Elsewhere `It` is a name like others.
 * - Of several Actions for the same sentence, the first that can happen now does, alone; then the other rules are looked at.
 * - One whose needs do not speak of `It` can be done to anything, so `actions` does not list it.
 * The ground (docs/VIEWS.md part 4.6)
 * - The layers of the text world, laid with `lay`, are under every story and are no story: `load`, `export({ own: true })` and the saved game
 *   leave them where they are, and what is told without naming a layer never goes into one of them.
 * - `enact` says plain facts as the `then` of a rule would: kept in Session, raised, or carried out. All of them or none.
 */
import { nearest, parse, parseThing, sentence, serialize, thingId, verbBase, verbId } from './lang.js';

const FORMAT = 1;
const PASSES = 20;
const KEPT = 50;
const DEFAULT = 'Story';
const ANY = 'something';
const NONE = 'nothing';
/** The verbs of rule 14, by identity. */
const PLACED = new Set(['is in', 'is on', 'is at']);
const RESERVED = new Set(['world', 'session', 'moment']);
const BEAT = 'is beat of';
/** What the `…` in the texts of a rule stands for (docs/STORY.md rule 20). */
const ABOUT = verbId('tells of');
/** The thing an Action is done to, in the rest of its rule. */
const IT = 'it';
/** How many lines of an act can be taken back. */
const LINES_BACK = 10;
/** What is told of a thing or a rule in words: no fact of the game. */
const WORDY = new Set(['text', 'description', 'words', 'refusal', 'telling', 'ending']);
/** What a rule is. */
const KINDS = new Set(['action', 'line']);

/** Facts by verb, then by the two things. An entry is { s, v, o, subject, verb, object, not, value }; o is '' for none. */
function createIndex() {
  const verbs = new Map();
  const pair = (s, o) => `${s}|${o}`;
  return {
    get: (s, v, o) => verbs.get(v)?.get(pair(s, o)),
    put(entry) {
      if (!verbs.has(entry.v)) verbs.set(entry.v, new Map());
      verbs.get(entry.v).set(pair(entry.s, entry.o), entry);
    },
    drop: (s, v, o) => verbs.get(v)?.delete(pair(s, o)),
    of: (v) => verbs.get(v)?.values() ?? [],
    all: () => [...verbs.values()].flatMap((facts) => [...facts.values()]),
  };
}

const wild = (id) => id === ANY || id === NONE;
const cut = (list) => list.splice(0, Math.max(0, list.length - KEPT));
/** 0.1 more, three times, is 0.3. */
const round = (number) => Number(number.toPrecision(12));

/** outside: what goes back with the story and is not in it (the clock): { take() → plain data, give(data) }. */
export function createEngine({ language = () => 'en', outside = { take: () => null, give() {} } } = {}) {
  const bindings = new Map();
  const aliases = new Map();
  const listeners = new Set();
  /** Words given by the code: id → label. */
  const declared = { things: new Map(), verbs: new Map() };
  /** Every word known now; remade with the layers. */
  let known = { things: new Map(), verbs: new Map() };

  /** The story layers, lowest first: { id, name, on, language, items, index, ground }. ground: it is of the text world, not of a story. */
  let story = [];
  let session = createIndex();
  let moments = createIndex();
  let world = createIndex();
  /** What the layers' own state says (`Episode One is Off`), for whoever asks about them by name. */
  let about = createIndex();
  let counting = [];
  /** What those say together, the highest one winning. */
  let merged = createIndex();
  let rules = [];
  let signature = null;
  /** Per rule: how often it happened and whether its `when` was true when last looked at. */
  let memory = new Map();

  let dirty = true;
  let stale = true;
  let evaluating = false;
  /** Moments that end with the evaluation, each with the one it stood over: { fact, before }. */
  let passing = [];
  /** The lines said in this evaluation. */
  let spoken = new Set();
  /** The Action that is to happen in the next evaluation: { id, rule, then, object }. */
  let doing = null;
  const log = { happened: [], refused: [], fresh: [] };
  /** The act: the id and the name of the story on the stage, its beats that are done (id → name), and what was played (id → { name, count }). */
  let playing = { story: null, name: null, resolved: false, done: new Map(), plays: new Map() };
  /** What can be gone back to: the act is null until its first evaluation. */
  let marks = { act: null, lines: [] };
  /** Beats ticked by hand, until they have happened. */
  const forced = new Set();
  /** The layers of a text that is being carried out, before they are the story's. */
  let writing = null;
  /** The ids that the text being read calls a Story or a Beat. */
  let coming = new Set();
  const complained = new Set();
  const writable = new Map();
  const momentsRead = new Map();

  const emit = (event) => [...listeners].forEach((fn) => fn(event));
  const note = (list, ...entries) => {
    list.push(...entries);
    cut(list);
  };
  /** Something wrong on the side of the code: said once. */
  const complain = (text, why) => {
    if (complained.has(text + why)) return;
    complained.add(text + why);
    note(log.refused, { line: 0, column: 0, text, why });
  };

  // ─── Words ──────────────────────────────────────────────────────────────────────────────────────

  const key = (label) => {
    const id = thingId(label);
    return aliases.get(id) ?? id;
  };
  const keys = (fact) => ({ s: key(fact.subject), v: verbId(fact.verb), o: fact.object ? key(fact.object) : '', ...(fact.where && { w: key(fact.where) }) });
  const entry = (fact) => ({ ...keys(fact), ...fact, object: fact.object ?? null, not: Boolean(fact.not) });
  const thingLabel = (id, label) => known.things.get(id) ?? label;
  /** A fact with every word as it was first written. */
  const tidy = (fact) => ({
    ...fact,
    subject: thingLabel(fact.s, fact.subject),
    verb: known.verbs.get(fact.v) ?? fact.verb,
    object: fact.object ? thingLabel(fact.o, fact.object) : null,
    ...(fact.where && { where: thingLabel(fact.w, fact.where) }),
  });

  const learnThing = (words, label) => {
    const id = key(label);
    if (!wild(id) && !words.things.has(id)) words.things.set(id, label);
  };
  const learnFact = (words, fact) => {
    learnThing(words, fact.subject);
    if (fact.object) learnThing(words, fact.object);
    if (fact.where) learnThing(words, fact.where);
    const v = fact.v ?? verbId(fact.verb);
    if (!words.verbs.has(v)) words.verbs.set(v, fact.verb);
  };
  const learnItem = (words, item) => {
    if (item.kind === 'fact') return learnFact(words, item);
    learnThing(words, item.name);
    for (const fact of [...item.when, ...item.then]) learnFact(words, fact);
  };
  const declare = (fact) => {
    learnFact(declared, fact);
    learnFact(known, fact);
  };

  // The words the rules of the language themselves use.
  for (const text of ['Something is On', 'Something has Limit', 'Something speaks', 'Something is Place', 'Something is Line', 'Something has Text', 'Something says', 'Something is a Story', 'Something is a Beat of Story', 'Something has Ending', 'Something is an Action', 'Something has Description', 'Something has Telling', 'Something has Refusal', 'Something has Words']) declare(parse(text).statements[0]);
  learnThing(declared, 'Off');
  learnThing(declared, 'Beat');
  learnThing(declared, 'Mark');
  learnFact(declared, parse('Something is a Mark of Something').statements[0]);
  learnThing(declared, 'It');

  /** The one plain sentence a caller of the code gives; a mistake there is the developer's, so it throws. */
  function one(text) {
    const { statements, errors } = parse(text);
    if (errors.length) throw new Error(`[story] "${text}": ${errors[0].message}`);
    if (statements.length !== 1 || statements[0].kind !== 'fact' || statements[0].compare || statements[0].change) throw new Error(`[story] "${text}" is not one plain sentence`);
    return statements[0];
  }

  // ─── What the code offers ───────────────────────────────────────────────────────────────────────

  const slot = (s, v, o) => `${v}|${s}|${o}`;

  /** The binding of this pattern, unless it is not for the thing `s`. */
  function offered(s, subject, v, object) {
    const binding = bindings.get(slot(subject, v, object));
    return binding && (!binding.over || wild(s) || binding.over(s)) ? binding : null;
  }
  /** The most precise binding for a fact that can do this (`read`, `set` or `run`). */
  function bound({ s, v, o }, able) {
    for (const subject of [s, ANY]) {
      for (const object of o ? [o, ANY] : ['']) {
        const binding = offered(s, subject, v, object);
        if (binding?.[able]) return binding;
      }
    }
    return null;
  }

  /** What happens and is gone: a pattern of the code that cannot be read, set or run, or `X says <Name of a rule>`. */
  function isMoment(fact, named = isRule) {
    if (fact.v === 'say' && fact.o && named(fact.o)) return true;
    if (bound(fact, 'read') || bound(fact, 'set') || bound(fact, 'run')) return false;
    return [fact.s, ANY].some((s) => (fact.o ? [fact.o, ANY] : ['']).some((o) => offered(fact.s, s, fact.v, o)));
  }

  /** over(id): for a pattern of the engine's own, which things it is about. keeps(name of the rule, if any): whether what was `set` is kept as well; by default it is. */
  function bind(pattern, { read, set, run, over, keeps = () => true } = {}) {
    const fact = one(pattern);
    const ids = keys(fact);
    if (fact.not || fact.value !== undefined || ids.s === NONE || ids.o === NONE) throw new Error(`[story] "${pattern}": a pattern has no \`not\`, no value and no \`Nothing\``);
    if (read && ids.s === ANY && ids.o === ANY) throw new Error(`[story] "${pattern}": a pattern that is read can have \`Something\` in one place only`);
    bindings.set(slot(ids.s, ids.v, ids.o), { ...ids, fact, read, set, run, over, keeps });
    declare(fact);
    // From now on the World says it, not what a rule once said.
    for (const said of session.all()) if (bound(said, 'read')) session.drop(said.s, said.v, said.o);
    dirty = stale = true;
  }

  /** Whether the language can write this name in this place (`Room 2` cannot be a second thing: 2 would be its value). */
  function canWrite(label, second) {
    const id = `${second}${label}`;
    if (!writable.has(id)) writable.set(id, typeof label === 'string' && parseThing(label) !== null && !(second && /\s\d+$/.test(label)));
    return writable.get(id);
  }

  function readBinding(binding, into) {
    const { fact, s, o } = binding;
    let found;
    try {
      found = binding.read(within);
    } catch (err) {
      return complain(sentence(fact), `the game could not say it: ${err.message}`);
    }
    if (found === undefined || found === null) return;
    const put = (ids, value) => {
      if (typeof value === 'number' ? !Number.isFinite(value) : !['string', 'boolean'].includes(typeof value)) return;
      into.put({ s, v: binding.v, o, ...fact, ...ids, not: value === false, value: typeof value === 'boolean' ? undefined : value });
    };
    if (s !== ANY && o !== ANY) return put({}, found);
    if (!Array.isArray(found)) return complain(sentence(fact), 'the game has to answer with a list of names');
    for (const each of found) {
      const [label, value = true] = Array.isArray(each) ? each : [each];
      if (!canWrite(label, s !== ANY)) {
        complain(sentence(fact), `the game speaks of "${label}", which the language cannot write as a name here`);
        continue;
      }
      const id = key(label);
      learnThing(declared, label);
      learnThing(known, label);
      put(s === ANY ? { s: id, subject: label } : { o: id, object: label }, value);
    }
  }

  /** What a read() may ask while the World is being read: the value of `<thing> has <what>`, and the things of `<thing> <verb> …`. */
  const within = {
    value(thing, what) {
      const fact = resolve({ s: key(thing), v: 'have', o: key(what) });
      return fact && !fact.not ? fact.value : undefined;
    },
    things: (thing, verb) => fitting({ s: key(thing), v: verbId(verb), o: ANY }).map(({ object }) => object),
  };

  let isReading = false;
  /** Asks many things of the game as it is now, and has the World read once for all of them. Nothing may be said in `ask`. */
  function reading(ask) {
    if (isReading) return ask();
    refresh();
    readWorld();
    isReading = true;
    try {
      return ask();
    } finally {
      isReading = false;
    }
  }

  function readWorld() {
    if (isReading) return;
    world = createIndex();
    for (const binding of bindings.values()) if (binding.read) readBinding(binding, world);
    stale = false;
  }

  /** What `set` and `run` are given. */
  const given = (fact) => {
    const { subject, verb, object, not, value, prep, where } = tidy(fact);
    return { subject, verb, object, not, value, ...(where && { prep, where }) };
  };

  // ─── The pile ───────────────────────────────────────────────────────────────────────────────────

  function isOn(layer) {
    const said = session.get(layer.id, 'is', 'on');
    return said ? !said.not : layer.on;
  }
  function tongue(layer) {
    const said = session.get(layer.id, 'speak', '');
    return said ? (said.not ? null : said.value) : layer.language;
  }
  const counts = (layer) => {
    const own = tongue(layer);
    return isOn(layer) && (!own || own === language());
  };

  /** Brings the indexes, the words and the rules in force up to date with the layers. */
  function refresh() {
    if (dirty) {
      known = { things: new Map(declared.things), verbs: new Map(declared.verbs) };
      for (const layer of story) {
        learnThing(known, layer.name);
        layer.index = createIndex();
        for (const item of layer.items) {
          learnItem(known, item);
          if (item.kind !== 'fact') continue;
          const fact = entry(item);
          if (!bound(fact, 'read')) layer.index.put(fact);
        }
      }
      for (const fact of session.all()) {
        learnFact(known, fact);
        // Of what has become a Story or a Beat, the World speaks from now on.
        if (bound(fact, 'read')) session.drop(fact.s, fact.v, fact.o);
      }
    }
    const now = story.map((layer) => `${layer.id}:${isOn(layer)}:${tongue(layer)}:${counts(layer)}`).join('|');
    if (!dirty && now === signature) return;
    dirty = false;
    signature = now;
    counting = story.filter(counts);
    about = createIndex();
    for (const layer of story) {
      const state = { s: layer.id, subject: layer.name, not: false };
      const own = tongue(layer);
      about.put({ ...state, v: 'is', o: 'on', verb: 'is', object: 'On', not: !isOn(layer) });
      if (own) about.put({ ...state, v: 'speak', o: '', verb: 'speaks', object: null, value: own });
    }
    const byName = new Map();
    for (const layer of counting) {
      for (const item of layer.items) {
        if (item.kind === 'rule') byName.set(key(item.name), { id: key(item.name), rule: item, when: item.when.map(entry), then: item.then.map(entry) });
      }
    }
    rules = [...byName.values()];
    merged = createIndex();
    for (const layer of counting) for (const fact of layer.index.all()) merged.put(fact);
  }

  /** The indexes from the top down. */
  const pile = () => [moments, session, about, merged, world];

  function resolve({ s, v, o }) {
    for (const index of pile()) {
      const found = index.get(s, v, o);
      if (found) return found;
    }
    return undefined;
  }

  /** Every fact that wins and passes the test, lowest layer first, but for the state of the layers. `v` narrows it to one verb. */
  function facts(test, v) {
    const found = new Map();
    for (const index of [world, ...(v === undefined ? counting.map((layer) => layer.index) : [merged]), session, moments]) {
      for (const fact of v === undefined ? index.all() : index.of(v)) found.set(slot(fact.s, fact.v, fact.o), fact);
    }
    return [...found.values()].filter(test);
  }

  // ─── Asking ─────────────────────────────────────────────────────────────────────────────────────

  function agrees(fact, { value, compare, w, prep }) {
    if (w !== undefined && (!fact.w || (w !== ANY && (fact.w !== w || fact.prep !== prep)))) return false;
    if (value === undefined) return true;
    if (!compare) return fact.value === value || (typeof value === 'boolean' && fact.value === undefined && value);
    if (typeof fact.value !== 'number') return false;
    if (compare === 'more than') return fact.value > value;
    if (compare === 'less than') return fact.value < value;
    return compare === 'at least' ? fact.value >= value : fact.value <= value;
  }

  /** The facts said that fit a sentence with `Something` or `Nothing` in it. */
  const fitting = (asked, not = false) =>
    facts((fact) => fact.not === not && (wild(asked.s) || fact.s === asked.s) && (wild(asked.o) ? fact.o !== '' : fact.o === asked.o) && agrees(fact, asked), asked.v);

  function holds(asked) {
    let so;
    if (wild(asked.s) || wild(asked.o)) {
      const none = asked.s === NONE || asked.o === NONE;
      so = fitting(asked).length > 0 !== none;
    } else {
      const fact = resolve(asked);
      so = Boolean(fact) && !fact.not && agrees(fact, asked);
    }
    return so !== asked.not;
  }

  /** The value of `<thing> has <what>` when it is so, for the code. */
  function valueOf(thing, what) {
    refresh();
    const [s, o] = [key(thing), key(what)];
    // Every text on the page is asked for here: the World is read anew only for what it can say.
    if ([s, ANY].some((subject) => [o, ANY].some((object) => bindings.get(slot(subject, 'have', object))?.read))) readWorld();
    const fact = resolve({ s, v: 'have', o });
    return fact && !fact.not ? fact.value : undefined;
  }

  function ask(text) {
    refresh();
    readWorld();
    const lines = (list) => list.map((fact) => sentence(tidy(fact))).join('\n');
    const name = parseThing(text);
    if (name) {
      const id = key(name);
      const own = ['on', ''].map((o) => about.get(id, o ? 'is' : 'speak', o)).filter(Boolean);
      const rest = facts((fact) => fact.s === id || fact.o === id).filter((fact) => !own.some((mine) => mine.v === fact.v && mine.o === fact.o));
      return lines([...own, ...rest]);
    }
    const { statements, errors } = parse(text);
    if (errors.length) return errors.map(({ line, column, message }) => `// line ${line}, column ${column}: ${message}`).join('\n');
    return statements
      .map((statement) => {
        if (statement.kind !== 'fact') return `// \`${statement.name}\`: only things and sentences can be asked about`;
        if (statement.change) return `// \`${statement.change}\` changes a number: it cannot be asked about`;
        const asked = entry(statement);
        const { s, o, not } = asked;
        if (s === NONE || o === NONE) return holds(asked) ? lines([asked]) : lines(fitting(asked, false));
        if (s === ANY || o === ANY) return lines(fitting(asked, not));
        const fact = resolve(asked);
        // `Toma holds`: the second thing is left open, unless the sentence is complete without it.
        if (!fact && !o && asked.value === undefined) {
          const open = fitting({ ...asked, o: ANY }, not);
          if (open.length) return lines(open);
        }
        if (holds(asked)) return lines([asked.value === undefined && !not ? fact : asked]);
        return lines([not ? fact : { ...asked, not: true }]);
      })
      .filter(Boolean)
      .join('\n');
  }

  // ─── Rules ──────────────────────────────────────────────────────────────────────────────────────

  const refusal = ({ line, column }, text, why) => ({ line, column, text, why });

  /** Why the code cannot take this fact, or null. */
  function objection(fact, named) {
    if (fact.v === 'is' && (fact.o === 'begun' || fact.o === 'resolved') && (fact.not || fact.value === false) && inAct(fact.s)) return `a story can say that a story is ${fact.object}, not that it is not: only the player ends an act or gives a story up`;
    if (isMoment(fact, named)) return fact.not ? 'what happens for a moment can be said, not denied' : null;
    if (bound(fact, 'set')) return null;
    if (bound(fact, 'run')) return fact.not ? 'a command can be given, not denied' : null;
    if (!bound(fact, 'read')) return null;
    // What the world already says may be said: `Desk is a Place.` in a story is no mistake.
    const now = world.get(fact.s, fact.v, fact.o || '');
    if (now ? Boolean(now.not) === Boolean(fact.not) && (fact.value === undefined || now.value === fact.value) : fact.not) return null;
    const { subject, verb, object, not } = tidy(fact);
    return `the story cannot make ${[subject, ...(not ? ['not'] : []), verbBase(verb), ...(object ? [object] : [])].join(' ')}`;
  }

  /** `5 more` → the number it comes to, from what is so now. */
  function amount(fact, now = resolve(fact)) {
    if (!fact.change) return fact.value;
    const from = now && !now.not && typeof now.value === 'number' ? now.value : 0;
    return round(fact.change === 'more' ? from + fact.value : from - fact.value);
  }

  const isRule = (id) => story.some((layer) => layer.items.some((item) => item.kind === 'rule' && key(item.name) === id));

  /** Keeps in Session what a rule said. */
  function keep(fact) {
    learnFact(known, fact);
    session.put(fact);
    // The words of the act mean something else for a Story and a Beat.
    if ((fact.v === 'is' && fact.o === 'story') || fact.v === BEAT) dirty = true;
    if (!places(fact) || !isPlace(fact.o)) return;
    for (const v of PLACED) {
      for (const other of facts((it) => elsewhere(it, fact) && isPlace(it.o), v)) {
        session.drop(other.s, other.v, other.o);
        const under = resolve(other);
        if (under && !under.not) session.put({ ...other, not: true, value: undefined });
      }
    }
  }

  // Rule 14: a thing is in one Place at a time.

  const isPlace = (id) => holds({ s: id, v: 'is', o: 'place', not: false });
  /** Whether this puts a thing somewhere, by the story's word. */
  const places = (fact) => !fact.not && Boolean(fact.o) && PLACED.has(fact.v) && !bound(fact, 'read');
  const elsewhere = (other, fact) => other.s === fact.s && places(other) && (other.v !== fact.v || other.o !== fact.o);

  /** The same in layers that are being written, for a sentence of one of them. `live` tells the layers that count, `taken` what leaves Session. */
  function settle(layers, layer, item, live, taken) {
    const fact = entry(item);
    if (!places(fact)) return;
    const isTaken = (it) => taken.some(({ s, v, o }) => s === it.s && v === it.v && o === it.o);
    const placeFor = (id, ...also) => {
      const asked = { s: id, v: 'is', o: 'place' };
      const said = isTaken(asked) ? undefined : session.get(id, 'is', 'place');
      if (said) return !said.not;
      const found = lookUp(layers, asked, (it) => live(it) || also.includes(it)) ?? world.get(id, 'is', 'place');
      return Boolean(found) && !found.not;
    };
    if (!placeFor(fact.o, layer)) return;
    const others = (it) => it.items.filter((other) => other.kind === 'fact' && elsewhere(entry(other), fact) && placeFor(key(other.object), layer, it));
    const deny = (it, said) => {
      if (!lookUp([it], entry(said), () => true)) it.items.push({ ...said, not: true, value: undefined });
    };
    const gone = others(layer);
    layer.items = layer.items.filter((it) => !gone.includes(it));
    const at = layers.indexOf(layer);
    for (const lower of layers.slice(0, at)) for (const other of others(lower)) deny(layer, other);
    for (const higher of layers.slice(at + 1)) if (others(higher).length) deny(higher, item);
    if (live(layer)) taken.push(...session.all().filter((it) => elsewhere(it, fact) && placeFor(it.o, layer)));
  }

  /** One sentence of a `then` → why it could not be, or nothing. */
  function act(fact, rule) {
    try {
      const why = objection(fact);
      if (why) throw new Error(why);
      if (stale) readWorld();
      const { change, compare, ...plain } = fact;
      const result = { ...plain, value: amount(fact) };
      if (isMoment(fact)) return void raise(result);
      const setter = bound(fact, 'set');
      if (setter) setter.set(given(result), rule.name);
      else if (bound(fact, 'run')) return void bound(fact, 'run').run(given(result));
      if (!setter || (!bound(fact, 'read') && setter.keeps(rule.name))) keep(result);
    } catch (err) {
      note(log.refused, { ...refusal(fact, sentence(fact), err.message), rule: rule.name });
      return err.message;
    } finally {
      if (bound(fact, 'set') || bound(fact, 'run')) stale = true;
    }
  }

  const isOff = (id) => Boolean(resolve({ s: id, v: 'is', o: 'on' })?.not);
  function isSpent(id) {
    const limit = resolve({ s: id, v: 'have', o: 'limit' });
    return Boolean(limit) && !limit.not && typeof limit.value === 'number' && (memory.get(id)?.count ?? 0) >= limit.value;
  }
  const isLine = (id) => holds({ s: id, v: 'is', o: 'line', not: false });
  const isAction = (id) => holds({ s: id, v: 'is', o: 'action', not: false });
  /** What keeps a rule from happening whatever its `when` says, or null: 'off', 'limit', 'story' or 'done' (a beat), 'stage' (a line that begins a story). */
  function obstacle({ id, then }, beats = beatsNow()) {
    if (isOff(id)) return 'off';
    if (isSpent(id)) return 'limit';
    if (beats.all.has(id) && !beats.open.has(id)) return playing.done.has(id) ? 'done' : 'story';
    return playing.story && then.some(begins) && isLine(id) ? 'stage' : null;
  }
  const onOffer = (each, beats) => obstacle(each, beats) === null && each.when.every(holds);
  const isSaid = (id) => [...moments.of('say')].some((fact) => fact.o === id && !fact.not);
  function textOf(id, what = 'text') {
    const text = resolve({ s: id, v: 'have', o: what });
    return text && !text.not && text.value !== undefined ? String(text.value) : '';
  }

  /** Has something happen until the rules have come to rest. */
  function raise(fact) {
    learnFact(known, fact);
    passing.push({ fact, before: moments.get(fact.s, fact.v, fact.o) });
    moments.put(fact);
    emit({ type: 'moment', text: sentence(tidy(fact)) });
  }
  /** What was true only for a moment that is over can become true again at the next one. */
  function forgetWas() {
    for (const { id, when } of rules) {
      const past = memory.get(id);
      if (past?.was) past.was = when.every(holds);
    }
  }
  function fade() {
    if (!passing.length) return;
    for (const { fact, before } of passing.reverse()) {
      if (before) moments.put(before);
      else moments.drop(fact.s, fact.v, fact.o);
    }
    passing = [];
    forgetWas();
  }

  /** Lets the rules happen until none does. */
  function evaluate() {
    if (evaluating) return []; // told from inside a rule: the passes under way will see it
    refresh();
    marks.act ??= snapshot();
    evaluating = true;
    spoken = new Set();
    const names = [];
    try {
      for (let pass = 0; ; pass++) {
        refresh();
        if (isComplete()) resolveStory();
        if (stale) readWorld();
        const beats = beatsNow();
        // What Toma does or says comes first, alone.
        const done = doing;
        doing = null;
        const due = done ? [done] : rules.filter(({ id }) => !spoken.has(id) && isSaid(id) && isLine(id)).filter((each) => onOffer(each, beats));
        for (const each of due.length ? [] : rules) {
          const { id } = each;
          const now = (!beats.all.has(id) || beats.open.has(id)) && each.when.every(holds);
          const past = memory.get(id) ?? { name: each.rule.name, count: 0, was: false };
          memory.set(id, past);
          if (forced.has(id) ? beats.open.has(id) : now && !past.was && each.when.length && !isLine(id) && !isAction(id) && obstacle(each, beats) === null) due.push(each);
          past.was = now;
        }
        if (!due.length) forced.clear();
        if (!due.length) break;
        if (pass === PASSES) {
          const text = due.map(({ rule }) => rule.name).join(', ');
          complain(text, `these rules set each other off without end: stopped after ${PASSES} rounds`);
          break;
        }
        for (const { id, rule, then, object } of due) {
          if (isLine(id)) {
            marks.lines.push(snapshot());
            if (marks.lines.length > LINES_BACK) marks.lines.shift();
          }
          if (!memory.has(id)) memory.set(id, { name: rule.name, count: 0, was: false });
          memory.get(id).count += 1;
          names.push(rule.name);
          note(log.happened, rule.name);
          if (forced.delete(id) || beats.open.has(id)) {
            playing.done.set(id, rule.name);
            stale = true;
            emit({ type: 'act' });
          }
          if (isLine(id)) {
            spoken.add(id);
            emit({ type: 'line', name: rule.name, text: textOf(id) });
          }
          if (done) emit({ type: 'action', name: rule.name, object });
          for (const fact of then) act(fact, rule);
          emit({ type: 'rule', name: rule.name });
        }
      }
    } finally {
      evaluating = false;
      doing = null;
      forced.clear();
      fade();
    }
    return names;
  }

  function update() {
    stale = true;
    const names = evaluate();
    if (moments.all().length) {
      moments = createIndex();
      forgetWas();
    }
    return names;
  }

  function moment(text) {
    if (!momentsRead.has(text)) {
      if (momentsRead.size > 500) momentsRead.clear();
      momentsRead.set(text, one(text));
    }
    const fact = entry(momentsRead.get(text));
    if (wild(fact.s) || wild(fact.o)) throw new Error(`[story] "${text}": a moment names its things`);
    declare(fact);
    moments.put(fact);
  }

  /** The lines on offer now. */
  function lines() {
    refresh();
    readWorld();
    const beats = beatsNow();
    return rules.filter((each) => isLine(each.id) && onOffer(each, beats)).map(({ id, rule }) => ({ name: rule.name, text: textOf(id) }));
  }

  /** Somebody, Toma unless told otherwise, says a line. */
  function say(name, { by = 'Toma' } = {}) {
    refresh();
    readWorld();
    const id = key(String(name));
    const line = rules.find((each) => each.id === id);
    const why = () => {
      if (parseThing(by) === null || wild(key(by))) return `\`${by}\` is not the name of somebody who can say a line`;
      if (!line) return `there is no line called \`${name}\`${isRule(id) ? ' in the layers that count now' : ''}`;
      if (!isLine(id)) return `\`${line.rule.name}\` is a rule, not a Line: it happens by itself`;
      const because = obstacle(line);
      if (because) return explain(line, because);
      if (evaluating && (spoken.has(id) || isSaid(id))) return `\`${line.rule.name}\` is being said already`;
      const missing = line.when.find((fact) => !holds(fact));
      return missing ? `\`${line.rule.name}\` is not on offer now: it waits for \`${sentence(tidy(missing))}\`` : null;
    };
    const refused = why();
    if (refused) {
      note(log.refused, { line: 0, column: 0, text: `${by} says ${name}.`, why: refused });
      return { ok: false, why: refused, happened: [] };
    }
    raise(entry({ kind: 'fact', subject: parseThing(by), verb: 'says', object: line.rule.name, not: false }));
    return { ok: true, why: null, happened: evaluate() };
  }

  // ─── Actions ────────────────────────────────────────────────────────────────────────────────────

  /** The rules that are an Action, each with what is done, whether to any thing, and what it needs. */
  const deeds = () => rules.filter(({ id, when }) => when.length && isAction(id)).map((each) => ({ ...each, deed: each.when[0], open: each.when[0].o === ANY, needs: each.when.slice(1) }));
  /** A sentence of an Action with the thing it is done to in the place of `It`. */
  const filled = (fact, it) => (it ? { ...fact, ...(fact.s === IT && { s: it.id, subject: it.label }), ...(fact.o === IT && { o: it.id, object: it.label }) } : fact);
  /** What keeps an Action from happening to this thing: { because } or { missing }, or null. */
  function hindrance(each, it) {
    const because = obstacle(each);
    if (because) return { because };
    const missing = lacking(each, it);
    return missing ? { missing } : null;
  }
  const lacking = ({ needs }, it) => needs.map((fact) => filled(fact, it)).find((fact) => !holds(fact));

  /**
   * Does what one sentence says (`Toma takes the Brush.`), by the Action there is for it → { ok, why, action, missing, happened }: the name of the
   * Action, and the sentence that is not so and that it needs, each null when there is none. by: that Action and no other, by its name.
   * against(needs): what else stands in the way of an Action that could happen, as the one of its needs that is not met, or null.
   */
  function perform(text, { by, against: also = () => null } = {}) {
    refresh();
    readWorld();
    const refuse = (why, action = null, missing = null) => {
      note(log.refused, { line: 0, column: 0, text: String(text).trim(), why });
      return { ok: false, why, action, missing, happened: [] };
    };
    const { statements, errors } = parse(text);
    if (errors.length) return refuse(errors[0].message);
    if (statements.length !== 1 || statements[0].kind !== 'fact') return refuse('one sentence says one thing to do');
    const asked = entry(statements[0]);
    if (asked.not || misplaced(asked, false) || wild(asked.w)) return refuse('what is done has to be said plainly, with its things named');
    if (evaluating) return refuse('the rules are happening just now');
    const it = asked.o ? { id: asked.o, label: thingLabel(asked.o, asked.object) } : null;
    const able = deeds().filter(({ id, deed, open }) => (by === undefined || id === key(by)) && deed.s === asked.s && deed.v === asked.v && (open ? asked.o : deed.o === asked.o) && deed.w === asked.w && deed.prep === asked.prep);
    if (!able.length) return refuse(`there is no Action for \`${sentence(tidy(asked))}\``);
    const barred = (each) => {
      const missing = also(each.needs.map((fact) => sentence(tidy(fact))));
      return missing ? { missing: entry(parse(missing).statements[0]) } : null;
    };
    const found = able.map((each) => ({ each, against: hindrance(each, each.open ? it : null) ?? barred(each) }));
    const { each, against } = found.find(({ against: none }) => !none) ?? found[0];
    const { name } = each.rule;
    if (against?.because) return refuse(explain(each, against.because), name);
    if (against) {
      const missing = sentence(tidy(against.missing));
      return refuse(`\`${name}\` needs \`${missing}\``, name, missing);
    }
    const thing = each.open ? it : null;
    raise(asked);
    doing = { id: each.id, rule: each.rule, then: each.then.map((fact) => filled(fact, thing)), object: thing?.label ?? null };
    return { ok: true, why: null, action: name, missing: null, happened: evaluate() };
  }

  /** What can be done now, in the order of the rules: { name, sentence, object }, `object` being the thing when the Action is for any. */
  function actions() {
    refresh();
    readWorld();
    const beats = beatsNow();
    const offer = (each, it = null) => {
      if (lacking(each, it)) return [];
      const deed = it ? { ...each.deed, o: it.id, object: it.label } : each.deed;
      return [{ name: each.rule.name, sentence: sentence(tidy(deed)), object: it?.label ?? null }];
    };
    return deeds().flatMap((each) => {
      if (obstacle(each, beats)) return [];
      if (!each.open) return offer(each);
      const ofIt = each.needs.filter(({ s, o }) => s === IT || o === IT);
      // What it needs whatever the thing is comes first, once: a hand that is free.
      if (!ofIt.length || lacking({ needs: each.needs.filter((need) => !ofIt.includes(need)) })) return [];
      return [...known.things].flatMap(([id, label]) => offer({ ...each, needs: ofIt }, { id, label }));
    });
  }

  /** Every fact that is so now, as sentences, sorted. Left out: what is denied, the texts, what a rule is (a Line, an Action, a Beat of something), the state of the layers. */
  function allFacts() {
    refresh();
    readWorld();
    const isWord = ({ v, o }) => (v === 'have' && WORDY.has(o)) || (v === 'is' && KINDS.has(o)) || v === BEAT || v === ABOUT;
    return facts((fact) => !fact.not && !isWord(fact)).map((fact) => sentence(tidy(fact))).sort();
  }
  /** The words of every thing that has some, in the language of now: name → { text, description }. A rule is no thing. */
  function texts() {
    refresh();
    const named = new Set(rules.map(({ id }) => id));
    const found = {};
    for (const { s, o, subject, value } of facts((fact) => !fact.not && (fact.o === 'text' || fact.o === 'description') && !named.has(fact.s), 'have')) {
      const name = thingLabel(s, subject);
      found[name] ??= { text: name, description: '' };
      found[name][o] = String(value);
    }
    return found;
  }

  /** Every Action in force, whether it can be done now or not, as sentences: { name, deed, needs }. */
  function allDeeds() {
    refresh();
    return deeds().map(({ rule, deed, needs }) => ({ name: rule.name, deed: sentence(tidy(deed)), needs: needs.map((fact) => sentence(tidy(fact))) }));
  }

  /** The code says a fact as a rule would: it is kept in Session. For a world without packages, whose state is there. */
  function keepSaid(text) {
    refresh();
    keep(entry(one(text)));
    stale = true;
  }

  // ─── The act ────────────────────────────────────────────────────────────────────────────────────

  const begins = ({ s, v, o, not, value }) => v === 'is' && o === 'begun' && !not && value !== false && isStory(s);
  /** Whether anything still calls this a Story, in a layer that counts or not. */
  const isStory = (id) => {
    const asked = { s: id, v: 'is', o: 'story' };
    const said = session.get(id, 'is', 'story') ?? lookUp(writing ?? story, asked, () => true);
    return Boolean(said) && !said.not;
  };
  const isBeat = (id) => [...session.of(BEAT), ...(writing ?? story).flatMap(({ items }) => items)].some((item) => item.kind !== 'rule' && !item.not && verbId(item.verb) === BEAT && key(item.subject) === id);
  /** Whether the words of the act (`Begun`, `Done`, `Resolved`, `Played`, `Plays`) belong to the engine for this thing. */
  const inAct = (id) => coming.has(id) || isStory(id) || isBeat(id);
  /** The beats of a story, in the order they are written. */
  const beatsOf = (story) => {
    const own = new Set(facts((fact) => !fact.not && fact.o === story, BEAT).map(({ s }) => s));
    return own.size ? rules.filter(({ id }) => own.has(id) && !isOff(id)) : [];
  };
  /** The ids of every beat, and of those that can happen now. */
  const beatsNow = () => ({
    all: new Set(facts((fact) => !fact.not, BEAT).map(({ s }) => s)),
    open: new Set(playing.story && !playing.resolved ? beatsOf(playing.story).filter(({ id }) => !playing.done.has(id)).map(({ id }) => id) : []),
  });
  const phase = () => (!playing.story ? 'open' : playing.resolved ? 'epilogue' : 'stage');
  const changed = () => {
    stale = true;
    emit({ type: 'act' });
  };

  function leaveStage() {
    Object.assign(playing, { story: null, name: null, resolved: false, done: new Map() });
  }
  function isComplete() {
    if (phase() !== 'stage') return false;
    const beats = beatsOf(playing.story);
    return beats.length > 0 && beats.every(({ id }) => playing.done.has(id));
  }
  function resolveStory() {
    for (const { id, rule } of beatsOf(playing.story)) playing.done.set(id, rule.name);
    playing.resolved = true;
    changed();
  }

  bind('Something is Begun', {
    over: inAct,
    read: () => (playing.story ? [playing.name] : []),
    set({ subject }) {
      const id = key(subject);
      if (!isStory(id)) throw new Error(`\`${subject}\` is not a Story, so it cannot begin`);
      // One story an act. One that the text being told takes away is no longer in the way.
      if (playing.story && isStory(playing.story)) return;
      Object.assign(playing, { story: id, name: subject, resolved: false, done: new Map() });
      changed();
    },
  });
  bind('Something is Resolved', {
    over: inAct,
    read: () => (playing.resolved ? [playing.name] : []),
    set({ subject }) {
      if (key(subject) !== playing.story) throw new Error(`\`${subject}\` is not on the stage, so it cannot be resolved`);
      if (!playing.resolved) resolveStory();
    },
  });
  bind('Something is Done', { over: inAct, read: () => [...playing.done.values()] });
  bind('Something is Played', { over: inAct, read: () => [...playing.plays.values()].map(({ name }) => name) });
  bind('Something has Plays', { over: inAct, read: () => [...playing.plays.values()].map(({ name, count }) => [name, count]) });

  /** In plain English, what `obstacle` found. */
  function explain({ rule: { name } }, because) {
    if (because === 'off') return `\`${name}\` is Off`;
    if (because === 'limit') return `\`${name}\` has reached its Limit`;
    if (because === 'done') return `\`${name}\` is Done already`;
    if (because === 'story') return `\`${name}\` is a beat of a story that is not on the stage`;
    return `\`${name}\` begins a story, and \`${playing.name}\` is on the stage: there is one story an act`;
  }

  /** Where the act is. */
  function where() {
    refresh();
    const { story: id, name, done } = playing;
    return {
      phase: phase(),
      story: name,
      text: id ? textOf(id) : '',
      ending: id ? textOf(id, 'ending') : '',
      beats: id ? beatsOf(id).map((beat) => ({ name: beat.rule.name, text: textOf(beat.id), done: done.has(beat.id) })) : [],
    };
  }

  /** Every story the text declares now. */
  function stories() {
    refresh();
    return facts((fact) => fact.o === 'story' && !fact.not, 'is').map(({ s, subject }) => ({ name: subject, text: textOf(s), plays: playing.plays.get(s)?.count ?? 0 }));
  }

  /** What was asked of the act: refused with the reason, or done, and then the rules. */
  function answerTo(asked, why, then) {
    const refused = evaluating ? 'the rules are happening just now' : why;
    if (refused) {
      note(log.refused, { line: 0, column: 0, text: asked, why: refused });
      return { ok: false, why: refused, happened: [] };
    }
    then();
    return { ok: true, why: null, happened: evaluate() };
  }
  const onStage = () => (phase() === 'stage' ? null : phase() === 'open' ? 'no story is on the stage' : `\`${playing.name}\` is resolved already`);

  /** Begins a story whatever its line asks for. */
  function begin(name) {
    refresh();
    readWorld();
    const id = key(String(name));
    const found = stories().find((each) => key(each.name) === id);
    const why = !found ? `there is no story called \`${name}\`${isStory(id) ? ' in the layers that count now' : ''}` : playing.story ? `\`${playing.name}\` is on the stage: there is one story an act` : null;
    return answerTo(`${name} is Begun.`, why, () => bound({ s: id, v: 'is', o: 'begun' }, 'set').set({ subject: found.name }));
  }
  const resolveNow = () => answerTo('The story is Resolved.', onStage(), resolveStory);

  /** Has a beat happen now, its `then` included, or takes its tick away. */
  function tick(name, done = true) {
    refresh();
    readWorld();
    const id = key(String(name));
    const beat = playing.story ? beatsOf(playing.story).find((each) => each.id === id) : null;
    const why = !playing.story ? 'no story is on the stage' : beat ? null : `\`${name}\` is not a beat of \`${playing.name}\``;
    return answerTo(`${name} is ${done ? '' : 'not '}Done.`, why, () => {
      if (done === playing.done.has(id)) return;
      if (done) return void forced.add(id);
      playing.done.delete(id);
      playing.resolved = false;
      memory.set(id, { name: beat.rule.name, count: memory.get(id)?.count ?? 0, was: beat.when.every(holds) });
      changed();
    });
  }

  /**
   * The player ends the act. First `moments` happen (`Act ends.`), while the story is still Begun and Resolved and its beats Done; then the story is
   * played, of which the rules hear at the next update, once the game has moved its clock.
   */
  function endAct(moments = []) {
    const why = phase() === 'epilogue' ? null : phase() === 'open' ? 'no story was played in this act' : `\`${playing.name}\` is not resolved yet`;
    if (why || evaluating) return answerTo('The act ends.', why);
    for (const text of moments) raise(entry(one(text)));
    const happened = evaluate();
    const { story: id, name, plays } = playing;
    plays.set(id, { name, count: (plays.get(id)?.count ?? 0) + 1 });
    leaveStage();
    marks = { act: null, lines: [] };
    changed();
    return { ok: true, why: null, happened };
  }
  const giveUp = () =>
    answerTo('The story is given up.', onStage(), () => {
      leaveStage();
      changed();
    });

  /** Whether a line, a beat or another rule can happen now, and what it waits for; without a name, of every line and beat. */
  function why(name) {
    refresh();
    readWorld();
    const beats = beatsNow();
    const tell = (each) => {
      const because = obstacle(each, beats);
      const missing = each.when.find((fact) => !holds(fact));
      const waits = missing ? sentence(tidy(missing)) : null;
      return {
        name: each.rule.name,
        kind: beats.all.has(each.id) ? 'beat' : isLine(each.id) ? 'line' : 'rule',
        ok: !because && !missing,
        holds: !missing,
        missing: waits,
        because: because ?? (missing ? 'when' : null),
        why: because ? explain(each, because) : missing ? `\`${each.rule.name}\` waits for \`${waits}\`` : null,
      };
    };
    if (name === undefined) return rules.filter(({ id }) => beats.all.has(id) || isLine(id)).map(tell);
    const id = key(String(name));
    const found = rules.find((each) => each.id === id);
    if (found) return tell(found);
    return { name: String(name), kind: null, ok: false, holds: false, missing: null, because: 'unknown', why: `there is no line, beat or rule called \`${name}\`${isRule(id) ? ' in the layers that count now' : ''}` };
  }

  // Going back.

  const sessionText = () => serialize(session.all().map((fact) => ({ ...fact, kind: 'fact' })));
  const remembered = () => [...memory.values()].map(({ name, count, was }) => ({ name, count, was }));
  const played = () => ({ story: playing.name, resolved: playing.resolved, done: [...playing.done.values()], plays: [...playing.plays.values()].map(({ name, count }) => ({ name, count })) });
  const snapshot = () => ({ session: sessionText(), rules: remembered(), act: played(), outside: outside.take() });

  /** The data of a snapshot, or of a saved game, as the engine keeps it; throws on what it does not know. */
  function readBack({ session: text, rules: list, act = { story: null, resolved: false, done: [], plays: [] } }) {
    const unknown = (what) => new Error(`the saved story cannot be read: ${what}`);
    if (typeof text !== 'string' || !Array.isArray(list)) throw unknown('a part is missing');
    for (const rule of list) {
      if (typeof rule?.name !== 'string' || !Number.isInteger(rule.count) || rule.count < 0 || typeof rule.was !== 'boolean') throw unknown('a rule is not in order');
    }
    const fine =
      (act?.story === null || typeof act?.story === 'string') && typeof act.resolved === 'boolean' && (act.story || !act.resolved) &&
      Array.isArray(act.done) && act.done.every((name) => typeof name === 'string') &&
      Array.isArray(act.plays) && act.plays.every((one) => typeof one?.name === 'string' && Number.isInteger(one.count) && one.count > 0);
    if (!fine) throw unknown('its act is not in order');
    const said = parse(text);
    if (said.errors.length) throw unknown(said.errors[0].message);
    if (said.statements.some((fact) => fact.kind !== 'fact' || misplaced(entry(fact), false) || fact.change)) throw unknown('its session holds more than plain sentences');
    const index = createIndex();
    for (const fact of said.statements.map(entry)) if (!bound(fact, 'read')) index.put(fact);
    return {
      session: index,
      memory: new Map(list.map(({ name, count, was }) => [key(name), { name, count, was }])),
      playing: {
        story: act.story && key(act.story),
        name: act.story,
        resolved: act.resolved,
        done: new Map(act.done.map((name) => [key(name), name])),
        plays: new Map(act.plays.map(({ name, count }) => [key(name), { name, count }])),
      },
    };
  }

  /** Back to how the story stood when the act began ('act'), or before the last line said ('line'). The World stays as it is. */
  function rollback(to) {
    const why = to !== 'act' && to !== 'line' ? 'one can go back to the `act` or to the `line`' : to === 'line' && !marks.lines.length ? 'no line was said in this act' : null;
    return answerTo(`Back to the ${to}.`, why, () => {
      const past = to === 'act' ? marks.act : marks.lines.at(-1);
      marks.lines = to === 'act' ? [] : marks.lines.slice(0, -1);
      if (past) goBack(past); // else the act has only just begun
    });
  }
  function goBack(past) {
    ({ session, memory, playing } = readBack(past));
    moments = createIndex();
    outside.give(past.outside);
    dirty = stale = true;
    refresh();
    prune();
    readWorld();
    const beats = beatsNow();
    for (const { id, rule, when } of rules) {
      const was = (!beats.all.has(id) || beats.open.has(id)) && when.every(holds);
      memory.set(id, { name: rule.name, count: memory.get(id)?.count ?? 0, was });
    }
    changed();
  }
  /** For whoever tries several ways from one point: how the story stands, and back to it. The story's text has to be the same. */
  const mark = () => ({ ...snapshot(), marks: { act: marks.act, lines: [...marks.lines] } });
  function back(past) {
    goBack(past);
    marks = { act: past.marks.act, lines: [...past.marks.lines] };
  }

  // ─── The door ───────────────────────────────────────────────────────────────────────────────────

  /** Whether a sentence is about a layer itself: `is On`, `is Off`, `speaks "fr"`. */
  const isAbout = ({ v, o, value, not }) => (v === 'is' && o === 'on') || (v === 'speak' && !o && (typeof value === 'string' || (not && value === undefined)));

  /** Why a `when` cannot wait for this, or null. */
  function unheard(fact, named) {
    if (isMoment(fact, named) || bound(fact, 'read') || bound(fact, 'set') || !bound(fact, 'run')) return null;
    return `\`${sentence(bound(fact, 'run').fact).slice(0, -1)}\` is a command: it is done at once and nothing remembers it, so a \`when\` cannot wait for it`;
  }

  /** What is wrong with the form of a sentence, in a `when` or outside one. */
  function misplaced(fact, asking) {
    if (asking) return fact.change ? `\`${fact.change}\` after a number changes it: compare with \`more than\` or \`less than\`` : null;
    if (fact.compare) return `\`${fact.compare}\` only asks: it belongs in a \`when\``;
    if (wild(fact.s) || wild(fact.o)) return `\`${wild(fact.s) ? fact.subject : fact.object}\` only asks: name the thing, or put the sentence in a \`when\``;
    if (wild(fact.w)) return `\`${fact.where}\` only asks: name the thing, or put the sentence in a \`when\``;
    return fact.change && fact.not ? 'a change cannot be denied' : null;
  }

  /** The layer of what is told without naming one: the highest of the story's that counts now, else its highest. */
  function homeOf(layers) {
    const own = layers.filter(({ ground }) => !ground).reverse();
    return own.find(counts) ?? own[0];
  }

  /** Reads a text against a copy of the layers. Nothing of the engine changes here. */
  function stage(text, { base, layer: wanted, bindingsApply = true }) {
    const { statements, errors } = parse(text);
    const lines = String(text ?? '').split('\n');
    const refused = errors.map((error) => refusal(error, (lines[error.line - 1] ?? '').trim(), error.message));
    const refuse = (statement, why) => refused.push(refusal(statement, statement.kind === 'fact' ? sentence(statement) : statement.name, why));
    const layers = base.map((layer) => ({ ...layer, items: layer.items.map((item) => ({ ...item })) }));
    const find = (id) => layers.find((layer) => layer.id === id);
    const add = (name) => {
      const layer = { id: key(name), name, on: true, language: null, items: [], index: createIndex() };
      layers.push(layer);
      return layer;
    };
    const badName = (name) => {
      if (RESERVED.has(key(name))) return `\`${name}\` is a layer of the game itself: a story layer needs another name`;
      return wild(key(name)) ? `\`${name}\` stands for other things: it cannot be a name` : null;
    };

    const groups = statements.filter((statement) => statement.kind === 'layer');
    const flat = statements.flatMap((statement) => (statement.kind === 'layer' ? statement.statements : [statement]));
    const layerIds = new Set([...layers.map(({ id }) => id), ...groups.map(({ name }) => key(name))]);
    const ruleIds = new Set([...layers.flatMap(({ items }) => items), ...flat].filter(({ kind }) => kind === 'rule').map(({ name }) => key(name)));

    const named = (id) => ruleIds.has(id);

    let home = homeOf(layers);
    if (wanted !== undefined) {
      const name = parseThing(wanted);
      const why = name ? badName(name) : 'the name of a layer is a thing, written with a capital letter';
      if (why) refused.push({ line: 0, column: 0, text: String(wanted), why });
      else {
        layerIds.add(key(name));
        home = find(key(name)) ?? { name };
      }
    }
    /** The layer for the sentences outside any group, made when the first of them comes. */
    const target = () => {
      if (!home?.items) home = find(key(home?.name ?? DEFAULT)) ?? add(home?.name ?? DEFAULT);
      return home;
    };

    /** The words of a text that nothing used before it. */
    function freshWords() {
      const fresh = [];
      const seen = new Set();
      const meet = (kind, id, word, statement) => {
        const words = kind === 'thing' ? known.things : known.verbs;
        if (!id || wild(id) || words.has(id) || seen.has(kind + id) || (kind === 'thing' && (layerIds.has(id) || ruleIds.has(id)))) return;
        seen.add(kind + id);
        const labels = kind === 'thing' ? [...words.values(), ...aliasLabels.values()] : words.values();
        fresh.push({ word, kind, near: nearest(word, labels), statement });
      };
      for (const item of flat) {
        for (const fact of item.kind === 'rule' ? [...item.when, ...item.then] : [item]) {
          const { s, v, o, w } = keys(fact);
          meet('thing', s, fact.subject, fact);
          meet('verb', v, fact.verb, fact);
          meet('thing', o, fact.object, fact);
          meet('thing', w, fact.where, fact);
        }
      }
      return fresh;
    }

    /** Walks the text: each(statement, layer) for facts and rules, layer being a function that gives it. */
    function walk(each) {
      for (const statement of statements) {
        if (statement.kind !== 'layer') {
          each(statement, target);
          continue;
        }
        const why = badName(statement.name);
        if (why) {
          refuse(statement, why);
          continue;
        }
        const layer = find(key(statement.name)) ?? add(statement.name);
        for (const inner of statement.statements) each(inner, () => layer);
      }
    }

    function checkRule(rule) {
      const why = badName(rule.name);
      if (why) refuse(rule, why);
      for (const fact of rule.when) {
        const ids = entry(fact);
        const wrong = misplaced(ids, true) ?? (bindingsApply ? unheard(ids, named) : null);
        if (wrong) refuse(fact, wrong);
      }
      for (const fact of rule.then) {
        const ids = entry(fact);
        const wrong = misplaced(ids, false) ?? (bindingsApply ? objection(ids, named) : null);
        if (wrong) refuse(fact, wrong);
      }
    }

    return { layers, refused, refuse, find, add, layerIds, named, freshWords, walk, checkRule };
  }

  /** Labels of the other names, for did-you-mean. */
  const aliasLabels = new Map();

  /** Forgets what is remembered of rules and stories that are in no layer any more. */
  function prune() {
    for (const id of [...memory.keys()]) if (!isRule(id)) memory.delete(id);
    for (const id of [...playing.done.keys()]) if (!isRule(id)) playing.done.delete(id);
    for (const id of [...playing.plays.keys()]) if (!isStory(id)) playing.plays.delete(id);
    if (playing.story && !isStory(playing.story)) leaveStage();
    stale = true;
  }

  const answer = (refused, fresh, accepted = [], happened = []) => ({
    ok: !refused.length,
    accepted: refused.length ? [] : accepted,
    refused,
    fresh: fresh.map(({ word, kind, near }) => ({ word, kind, near })),
    happened,
  });
  const reject = (refused, fresh) => {
    refused.sort((a, b) => a.line - b.line || a.column - b.column);
    note(log.refused, ...refused);
    return answer(refused, fresh);
  };

  /** Adds a text to a copy of `base`, layers and the state of layers and rules included, without touching the game. */
  function compose(text, options) {
    const { bindingsApply = true, base } = options;
    const work = stage(text, options);
    const { refuse } = work;
    const accepted = [];
    /** What the code has to do, in order: { fact, layer, item }. */
    const orders = [];
    /** Layers whose state is told: Session no longer speaks for them. */
    const retold = [];
    /** What is said of a layer before the layer itself is written, further down the same text. */
    const later = [];
    /** What Session no longer says, now that it is told. */
    const taken = [];
    /** The sentences kept, in order, with their layer. */
    const kept = [];
    /** What is told to happen once: { layer, item }. */
    const passed = [];

    const put = (layer, item) => {
      const same =
        item.kind === 'rule'
          ? (other) => other.kind === 'rule' && key(other.name) === key(item.name)
          : (other) => {
              if (other.kind !== 'fact') return false;
              const a = keys(other);
              const b = keys(item);
              return a.s === b.s && a.v === b.v && a.o === b.o;
            };
      const at = layer.items.findIndex(same);
      if (at < 0) layer.items.push(item);
      else layer.items[at] = item;
    };

    work.walk((statement, where) => {
      if (statement.kind === 'rule') {
        const before = work.refused.length;
        work.checkRule(statement);
        if (work.refused.length > before) return;
        put(where(), { ...statement });
        accepted.push({ rule: statement });
        return;
      }
      const fact = entry(statement);
      const wrong = misplaced(fact, false);
      if (wrong) return void refuse(statement, wrong);
      if (work.layerIds.has(fact.s) && isAbout(fact)) {
        const layer = work.find(fact.s);
        retold.push({ s: fact.s, v: fact.v, o: fact.o });
        accepted.push({ fact });
        const apply = (it) => {
          if (fact.v === 'speak') it.language = fact.not ? null : fact.value;
          else it.on = (fact.o === 'on') !== fact.not;
        };
        if (layer) apply(layer);
        else later.push({ id: fact.s, name: fact.subject, apply });
        return;
      }
      const why = bindingsApply ? objection(fact, work.named) : null;
      if (why) return void refuse(statement, why);
      const now = () => below(work.layers, fact, taken);
      const command = bindingsApply && !bound(fact, 'set') && bound(fact, 'run');
      const layer = where();
      const item = { ...statement };
      accepted.push({ fact: item });
      if (isMoment(fact, work.named)) {
        if (item.change) item.value = amount(fact, now());
        delete item.change;
        return void passed.push({ layer, item });
      }
      if (command) return void orders.push({ layer, item, command });
      const setter = bindingsApply && bound(fact, 'set');
      if (setter) orders.push({ layer, item, setter });
      if (item.change && !(setter && bound(fact, 'read'))) {
        item.value = amount(fact, now());
        delete item.change;
      }
      if (setter && !setter.keeps()) return;
      put(layer, item);
      taken.push(fact);
      kept.push({ layer, item });
    });
    for (const { id, name, apply } of later) apply(work.find(id) ?? work.add(name));
    /** Whether a layer will count once this is told. */
    const live = (layer) => {
      const told = (v) => retold.some((it) => it.s === layer.id && it.v === v);
      const own = told('speak') ? layer.language : tongue(layer);
      return work.layers.includes(layer) && (told('is') ? layer.on : isOn(layer)) && (!own || own === language());
    };
    // A saved story is already settled.
    if (bindingsApply) for (const { layer, item } of kept) if (layer.items.includes(item)) settle(work.layers, layer, item, live, taken);
    return { ...work, accepted, orders, retold, taken, passed, live };
  }

  /** What the highest of these layers says for a fact. */
  function lookUp(layers, { s, v, o }, among) {
    for (const layer of [...layers].reverse()) {
      if (!among(layer)) continue;
      const found = layer.items.find((item) => {
        if (item.kind !== 'fact') return false;
        const ids = keys(item);
        return ids.s === s && ids.v === v && ids.o === o;
      });
      if (found) return found;
    }
    return undefined;
  }

  /** What wins for a fact in layers that are being written. */
  function below(layers, { s, v, o }, taken) {
    const told = taken.some((it) => it.s === s && it.v === v && it.o === o);
    return moments.get(s, v, o) ?? (told ? undefined : session.get(s, v, o)) ?? lookUp(layers, { s, v, o }, counts) ?? world.get(s, v, o);
  }

  /** Sets back what a refused text had already set. */
  function undo(done, before) {
    const differs = (a, b) => !b || a.not !== b.not || a.value !== b.value;
    for (const { s, v, o, setter } of [...done].reverse()) {
      const mine = (fact) => fact.v === v && (setter.s === ANY || fact.s === s) && (setter.o === ANY || fact.o === o);
      const attempt = (fact) => {
        try {
          setter.set(given(fact));
        } catch {
          // It refuses the way back too: the World keeps what it has.
        }
        readWorld();
      };
      readWorld();
      for (const fact of before.all().filter(mine)) if (differs(fact, world.get(fact.s, fact.v, fact.o))) attempt(fact);
      for (const fact of world.all().filter(mine)) if (!fact.not && !before.get(fact.s, fact.v, fact.o)) attempt({ ...fact, not: true, value: undefined });
    }
  }

  /** Has the game do what the text asks; returns false, with everything set back, when something is refused. */
  function carryOut({ layers, orders, refuse, live }) {
    const before = world;
    const stood = { ...playing, done: new Map(playing.done) };
    writing = layers;
    const done = [];
    let fine = true;
    for (const { layer, item, setter } of orders.filter((order) => order.setter)) {
      if (item.change) {
        const { s, v, o } = entry(item);
        item.value = amount(entry(item), world.get(s, v, o));
        delete item.change;
      }
      if (!live(layer)) continue;
      try {
        setter.set(given(entry(item)));
        done.push({ ...entry(item), setter });
      } catch (err) {
        refuse(item, err.message);
        fine = false;
      }
      readWorld();
    }
    for (const { layer, item, command } of fine ? orders.filter((order) => order.command) : []) {
      if (!live(layer)) continue;
      const fact = entry(item);
      try {
        command.run(given({ ...fact, value: amount(fact) }));
      } catch (err) {
        refuse(item, err.message);
        fine = false;
        break;
      }
    }
    if (!fine) undo(done, before);
    if (!fine) playing = stood;
    writing = null;
    stale = true;
    return fine;
  }

  /** Makes these the layers, and takes out of Session what they now say themselves. */
  function commit(layers, taken = []) {
    story = layers;
    complained.clear();
    for (const { s, v, o } of taken) session.drop(s, v, o);
    dirty = true;
    refresh();
    prune();
  }

  const written = ({ rule, fact }) => (rule ? serialize([rule]).trim() : sentence(fact));

  function receive(text, { base, layer, strict = false, type }) {
    refresh();
    readWorld();
    coming = inTheAct(text);
    try {
      return accept(compose(text, { base, layer }), { strict, type });
    } finally {
      coming = new Set();
    }
  }

  /** The ids that a text calls a Story or a Beat, wherever in it. */
  function inTheAct(text) {
    const flat = parse(text).statements.flatMap((statement) => (statement.kind === 'layer' ? statement.statements : [statement]));
    const said = flat.flatMap((statement) => (statement.kind === 'rule' ? statement.then : [statement])).filter((fact) => fact.kind === 'fact' && !fact.not).map(entry);
    return new Set(said.filter(({ v, o }) => v === BEAT || (v === 'is' && o === 'story')).map(({ s }) => s));
  }

  /** The rest of `receive`: a text that was read, checked and then carried out. */
  function accept(work, { strict, type }) {
    const fresh = work.freshWords();
    const calls = (id, v, o) => [...work.layers.flatMap(({ items }) => items), ...session.all()].some((item) => item.kind !== 'rule' && !item.not && verbId(item.verb) === v && (!o || (item.object && key(item.object) === o)) && key(item.subject) === id);
    for (const { rule } of work.accepted) {
      const id = rule && key(rule.name);
      if (rule && !rule.then.length && !calls(id, BEAT) && !calls(id, 'is', 'action') && !calls(id, 'have', 'telling')) work.refuse(rule, `the rule \`${rule.name}\` has a \`when\` but no \`then { … }\` after it: only a Beat of a story, an Action or a rule with a Telling can leave it out`);
    }
    if (type === 'told' && !work.refused.length) {
      const told = (id) => {
        const asked = { s: id, v: 'is', o: 'line' };
        const said = below(work.layers, asked, work.taken) ?? lookUp(work.layers, asked, () => true);
        return Boolean(said) && !said.not;
      };
      for (const { rule } of work.accepted) {
        if (rule && !rule.when.length && !told(key(rule.name))) work.refuse(rule, `\`${rule.name}\` has no \`when\`, so nothing would make it happen: give it one, or say \`${rule.name} is a Line.\``);
      }
    }
    if (strict) {
      for (const { word, near, statement } of fresh) {
        work.refused.push(refusal(statement, sentence(statement), `\`${word}\` is a new word${near ? `: did you mean \`${near}\`?` : ''}`));
      }
    }
    if (work.refused.length || !carryOut(work)) return reject(work.refused, fresh);
    const isFirst = !story.length;
    // Asked before Session changes, and raised after the listeners have heard, for the rules alone.
    const passed = work.passed.filter(({ layer: from }) => work.live(from));
    commit(work.layers, [...work.retold, ...work.taken]);
    note(log.fresh, ...answer([], fresh).fresh);
    if ((type === 'loaded' || isFirst) && !playing.story) marks = { act: null, lines: [] };
    emit({ type });
    for (const { item } of passed) raise(entry(item));
    return answer([], fresh, work.accepted.map(written), evaluate());
  }

  const tell = (text, { layer, strict } = {}) => receive(text, { base: story, layer, strict, type: 'told' });
  const ground = () => story.filter((layer) => layer.ground);
  const load = (text) => receive(text, { base: ground(), type: 'loaded' });
  /** Lays the text world: these layers are under every story, whatever is loaded over them. */
  function lay(text) {
    const answered = receive(text, { base: [], type: 'loaded' });
    if (answered.ok) for (const layer of story) layer.ground = true;
    return answered;
  }

  /** Says these sentences as the `then` of a rule would → { ok, why, refused, happened }. Refused, whole, when one of them cannot be said. */
  function enact(text) {
    refresh();
    readWorld();
    const { statements, errors } = parse(text);
    const lines = String(text ?? '').split('\n');
    const refused = errors.map((error) => refusal(error, (lines[error.line - 1] ?? '').trim(), error.message));
    const said = statements.filter((one) => {
      const why = one.kind !== 'fact' ? 'only plain sentences can be said this way' : misplaced(entry(one), false) ?? objection(entry(one));
      if (why) refused.push(refusal(one, one.kind === 'fact' ? sentence(one) : one.name, why));
      return !why;
    });
    if (evaluating) refused.push({ line: 0, column: 0, text: String(text).trim(), why: 'the rules are happening just now' });
    const before = refused.length ? null : mark();
    for (const fact of refused.length ? [] : said) {
      const why = act(entry(fact), { name: null });
      if (why) refused.push(refusal(fact, sentence(fact), why));
    }
    if (refused.length) {
      if (before) {
        // What was raised goes with the rest.
        passing = [];
        back(before);
      } else note(log.refused, ...refused);
      return { ok: false, why: refused[0].why, refused, happened: [] };
    }
    return { ok: true, why: null, refused, happened: evaluate() };
  }

  function forget(text, { layer } = {}) {
    refresh();
    const name = parseThing(text);
    // A name alone is a rule's; it is looked for as a rule would be.
    const work = stage(name ? '' : text, { base: story, layer });
    const accepted = [];
    const retold = [];
    const drop = (statement, where, test, isAt) => {
      const at = where.items?.findIndex(test) ?? -1;
      if (at >= 0) {
        if (where.items[at].kind === 'fact') retold.push(keys(where.items[at]));
        accepted.push(written(where.items[at].kind === 'rule' ? { rule: where.items[at] } : { fact: where.items[at] }));
        where.items.splice(at, 1);
        return;
      }
      const others = work.layers.filter((it) => it.items.some(test)).map((it) => `\`${it.name}\``);
      work.refused.push(refusal(statement, isAt, `the layer \`${where.name}\` does not say this${others.length ? `, but ${others.join(' and ')} does` : ''}`));
    };
    const sameRule = (wanted) => (item) => item.kind === 'rule' && key(item.name) === key(wanted);
    const take = (statement, where) => {
      if (statement.kind === 'rule') return drop(statement, where, sameRule(statement.name), statement.name);
      const fact = entry(statement);
      const own = work.find(fact.s);
      if (own && isAbout(fact)) {
        if (fact.v === 'speak') own.language = null;
        else own.on = true;
        retold.push({ s: fact.s, v: fact.v, o: fact.o });
        accepted.push(sentence(statement));
        return;
      }
      const test = (item) => {
        if (item.kind !== 'fact') return false;
        const ids = keys(item);
        return ids.s === fact.s && ids.v === fact.v && ids.o === fact.o;
      };
      drop(statement, where, test, sentence(statement));
    };
    const missing = (label) => ({ name: label ?? DEFAULT });
    const chosen = layer === undefined ? homeOf(work.layers) : work.find(key(String(layer)));
    const home = chosen ?? missing(layer);
    if (name) drop({ line: 1, column: 1 }, home, sameRule(name), name);
    else {
      for (const statement of parse(text).statements) {
        if (statement.kind !== 'layer') take(statement, home);
        else for (const inner of statement.statements) take(inner, work.find(key(statement.name)) ?? missing(statement.name));
      }
    }
    if (work.refused.length) return reject(work.refused, []);
    commit(work.layers, retold);
    emit({ type: 'told' });
    return answer([], [], accepted, evaluate());
  }

  /** The place of a story layer in the pile, by its name; it has to exist. */
  function layerAt(name) {
    const at = story.findIndex((layer) => layer.id === key(String(name)));
    if (at < 0) throw new Error(`there is no story layer called \`${name}\``);
    return at;
  }

  function move(name, place) {
    if (!Number.isInteger(place)) throw new Error('the place of a layer is a whole number, 0 for the lowest');
    const layers = story.map((layer) => ({ ...layer, items: [...layer.items] }));
    const [layer] = layers.splice(layerAt(name), 1);
    layers.splice(Math.min(Math.max(place, ground().length), layers.length), 0, layer);
    // From the last sentence to the first: of two in one layer, the last one said stays.
    for (const each of layers) for (const item of [...each.items].reverse()) if (item.kind === 'fact' && each.items.includes(item)) settle(layers, each, item, counts, []);
    commit(layers);
    emit({ type: 'told' });
  }

  function remove(name) {
    const at = layerAt(name);
    const { id } = story[at];
    commit(story.filter((_, i) => i !== at), [{ s: id, v: 'is', o: 'on' }, { s: id, v: 'speak', o: '' }]);
    emit({ type: 'told' });
  }

  function layers() {
    refresh();
    readWorld();
    const own = (name, index, kind) => ({ name, on: true, language: null, sentences: index.all().length, kind });
    return [
      own('World', world, 'world'),
      ...story.map((layer) => ({ name: layer.name, on: isOn(layer), language: tongue(layer), sentences: layer.items.length, kind: layer.ground ? 'ground' : 'story' })),
      own('Session', session, 'session'),
      own('Moment', moments, 'moment'),
    ];
  }

  /** own: without the ground, but for a layer of it that the story switched off. */
  function exported({ own: isOwn = false } = {}) {
    const statements = story.filter(({ ground: under }) => !(isOwn && under)).map(({ name, items }) => ({ kind: 'layer', name, statements: items }));
    for (const { name, on, language: own, ground: under } of story) {
      if (!on) statements.push({ kind: 'fact', subject: name, verb: 'is', object: 'Off' });
      if (own && !(isOwn && under)) statements.push({ kind: 'fact', subject: name, verb: 'speaks', object: null, value: own });
    }
    return serialize(statements);
  }

  function words() {
    refresh();
    readWorld();
    const lines = [];
    for (const { fact, read, set, run } of bindings.values()) {
      const can = [read && 'reported', set && 'settable', run && 'command'].filter(Boolean);
      lines.push(`${sentence(fact)} // ${can.join(', ') || 'moment'}`);
    }
    for (const [id, label] of known.things) lines.push(`${label} // thing${story.some((layer) => layer.id === id) ? ', layer' : isRule(id) ? ', rule' : ''}`);
    for (const [id, label] of aliasLabels) lines.push(`${label} // another name of ${thingLabel(aliases.get(id), aliases.get(id))}`);
    for (const label of known.verbs.values()) lines.push(`${label} // verb`);
    return `${lines.join('\n')}\n`;
  }

  function alias(name, thing) {
    if (parseThing(name) === null || parseThing(thing) === null) throw new Error(`[story] "${name}" and "${thing}" have to be things`);
    const id = thingId(name);
    const target = key(thing);
    if (id === target) throw new Error(`[story] "${name}" is already "${thing}"`);
    learnThing(declared, thing);
    aliases.set(id, target);
    aliasLabels.set(id, name);
    for (const [other, to] of aliases) if (to === id) aliases.set(other, target);
    declared.things.delete(id);
    const said = session.all();
    session = createIndex();
    for (const fact of said) session.put(entry(fact));
    dirty = stale = true;
  }

  /** Forgets everything that happened while playing; or only 'session' (and what the rules remember), or only what was 'played'. */
  function reset(what) {
    if (what !== undefined && what !== 'session' && what !== 'played') throw new Error('`session` or `played` can be forgotten, or everything');
    if (what !== 'played') {
      session = createIndex();
      moments = createIndex();
      memory = new Map();
    }
    if (what !== 'session') playing.plays = new Map();
    if (!what) {
      leaveStage();
      marks = { act: null, lines: [] };
    }
    complained.clear();
    dirty = stale = true;
    emit({ type: 'reset' });
  }

  /** own: the story without the ground. */
  const save = (options) => ({ format: FORMAT, story: exported(options), session: sessionText(), rules: remembered(), act: played(), marks: { act: marks.act, lines: [...marks.lines] } });

  function restore(data) {
    const unknown = (what) => new Error(`the saved story cannot be read: ${what}`);
    if (!data || typeof data !== 'object' || data.format !== FORMAT) throw unknown('its format is not known');
    if (typeof data.story !== 'string') throw unknown('a part is missing');
    refresh();
    const work = compose(data.story, { base: ground(), bindingsApply: false });
    if (work.refused.length) throw unknown(work.refused[0].why);
    // A game saved before there were acts has neither of the two.
    const { act = null, lines = [] } = data.marks ?? {};
    if (!Array.isArray(lines)) throw unknown('a part is missing');
    for (const past of [...(act ? [act] : []), ...lines]) readBack(past);

    ({ session, memory, playing } = readBack(data));
    marks = { act, lines: [...lines] };
    moments = createIndex();
    commit(work.layers);
    stale = true;
    emit({ type: 'loaded' });
  }

  return {
    bind,
    alias,
    moment,
    update,
    tell,
    forget,
    lines,
    say,
    ask,
    value: valueOf,
    reading,
    facts: allFacts,
    texts,
    enact,
    lay,
    perform,
    actions,
    deeds: allDeeds,
    keep: keepSaid,
    layers,
    move,
    remove,
    export: exported,
    load,
    report: () => ({ happened: [...log.happened], refused: [...log.refused], fresh: [...log.fresh] }),
    words,
    reset,
    save,
    restore,
    act: where,
    stories,
    begin,
    resolve: resolveNow,
    tick,
    endAct,
    giveUp,
    rollback,
    mark,
    back,
    why,
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
