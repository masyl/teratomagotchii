/**
 * What the 3D says of the game (docs/VIEWS.md part 6): what the player did in it as sentences, and as reports what its packages still do themselves
 * (src/game/legacy.js). Once a frame, after everything that can happen in it; whoever asks the game something says first what is new (`flush`).
 *
 * Three kinds:
 * - The lamp, the bulb, the radio: the picture shows a press at once, and the sentence that goes with it follows. What is done to Gotchii: desk.js. What is done
 *   with the sponge, the towel, the brush and the spoon: props.js.
 * - What the packages do to his numbers that the text does not have (the comb, a marker, a lullaby): one sum, said as `Gotchii loses Tangle 0.03.`
 * - What is only so in the picture (who holds any other thing, where the basin and the bowl stand, tucked in): said when it is another than what was said before.
 */
import { is } from '../../game/read.js';
import { parse, sentence } from '../../story/lang.js';
import { NUMBERS } from './desk.js';
import { nameOf } from './names.js';
import { PROPS } from './props.js';

/** What the text has on the desk and only the hands of the 3D can carry away. */
const VESSELS = ['basin', 'bowl'];
/** The sentences of the third kind. */
const OURS = /^(Toma holds (?!(Sponge|Towel|Brush|Spoon)\.).+|Gotchii is (Held|Tucked In)|(Basin|Bowl) is on .+|Nightstand Lamp is On|Radio has Station .+)\.$/;

const TOUCHES = { poke: 'pokes', stroke: 'strokes', press: 'presses' };
/** Something that goes on is said again after this long without it, s. */
const REST = 0.5;
/** The sum is said this often while it goes on, s. */
const EVERY = 0.25;

const denials = new Map();
/** 'Toma holds Ball.' → 'Toma does not hold Ball.' */
function denied(text) {
  if (!denials.has(text)) denials.set(text, sentence({ ...parse(text).statements[0], not: true }));
  return denials.get(text);
}

export function createSay(game) {
  const { link, events, room, gotchii, objects, sound } = game;
  /** The sentences of the third kind that are said. */
  let said = new Set();
  /** What happened since the last time, as sentences. */
  let happened = new Set();
  /** The things of the game that were pressed: [name, hand]; and those that changed some other way: name → on. */
  let pressed = [];
  const switched = new Map();
  const seen = new Map();
  let now = 0;
  let last = -EVERY;
  let isReady = false;
  let isQueued = false;
  /** While the picture does what the game says, it does not say it back. */
  let isFollowing = false;

  const answered = (asked) => asked.then(({ ok, why, sentence: text }) => ok || console.warn(`[ttg] the game did not take \`${text}\`: ${why}`));
  const report = (sentences, options) => sentences.length && answered(link.report(sentences, options));
  const set = (text) => answered(link.control('set', text));

  // ─── The lamp, the bulb, the radio ───

  const SWITCHES = { Lamp: () => room.lights.get('lamp'), Bulb: () => room.lights.get('bulb'), Radio: () => sound.radio.on };
  function changed(thing) {
    if (!isReady || isFollowing) return;
    const on = SWITCHES[thing]();
    if (is(link.state, `${thing} is On`) === on) switched.delete(thing);
    else switched.set(thing, on);
    if (isQueued) return;
    isQueued = true;
    // Not later than the press itself is over: a page can be saved between two frames.
    queueMicrotask(() => {
      isQueued = false;
      sayPresses();
    });
  }
  function sayPresses() {
    const all = pressed;
    pressed = [];
    for (const [thing, hand] of all) {
      const on = switched.get(thing);
      switched.delete(thing);
      // What the text would not let him do is done already here: then it is so without the deed.
      const settle = () => on !== undefined && is(link.state, `${thing} is On`) !== on && set(`${thing} is ${on ? 'On' : 'Off'}.`);
      link.do(`Toma pokes ${thing}.`, { hand }).then(({ ok }) => ok || settle());
    }
    for (const [thing, on] of switched) set(`${thing} is ${on ? 'On' : 'Off'}.`);
    switched.clear();
  }
  events.on('light', ({ name }) => ['lamp', 'bulb'].includes(name) && changed(name === 'lamp' ? 'Lamp' : 'Bulb'));
  events.on('radio', () => changed('Radio'));

  // ─── What happens ───

  /** What the text knows only by what is said here. */
  const isOther = (id) => !PROPS.includes(id) && nameOf(id) !== null;
  const once = (text) => {
    if (!(now - seen.get(text) < REST)) happened.add(text);
    seen.set(text, now);
  };
  events.on('touch', ({ id, verb, side = null }) => {
    if (id === 'lamp' && verb === 'poke') return void pressed.push(['Lamp', side]);
    // It is not the radio that is pressed: it is looked at from near by.
    if (!TOUCHES[verb] || !nameOf(id) || ['gotchii', 'lamp', 'radio'].includes(id)) return;
    const text = `Toma ${TOUCHES[verb]} ${nameOf(id)}.`;
    if (verb === 'poke') happened.add(text);
    else once(text);
  });
  events.on('closeup:use', ({ id, part, how }) => id === 'radio' && part === 'power' && how === 'press' && pressed.push(['Radio', null]));
  for (const [name, verb] of [['grab', 'grabs'], ['release', 'releases']]) events.on(name, ({ id }) => isOther(id) && happened.add(`Toma ${verb} ${nameOf(id)}.`));
  events.on('land', ({ id }) => isOther(id) && happened.add(`${nameOf(id)} lands.`));

  // ─── What is so ───

  /** The third kind, as it is in the picture now: sentence → the one hand that holds it. */
  function picture() {
    const all = new Map();
    const put = (text, hand = null) => all.set(text, hand);
    const held = (name, { length, 0: side }) => put(`Toma holds ${name}.`, length === 1 ? side : null);
    if (gotchii.tucked) put('Gotchii is Tucked In.');
    const him = game.interactables.get('gotchii')?.heldBy ?? [];
    if (him.length) {
      put('Gotchii is Held.');
      held('Gotchii', him);
    }
    const inHand = new Set();
    for (const { id, heldBy } of objects.list ?? []) {
      if (heldBy.length && isOther(id)) held(nameOf(id), heldBy);
      if (heldBy.length) inHand.add(id);
    }
    for (const id of VESSELS) if (!inHand.has(id)) put(`${nameOf(id)} is on ${nameOf(objects.placeOf?.(id) ?? 'desk')}.`);
    if (room.lights.get('nightstand')) put('Nightstand Lamp is On.');
    if (sound.radio.station) put(`Radio has Station "${sound.radio.station}".`);
    return all;
  }

  /** What the packages did to his numbers since the last time. */
  const sums = () => Object.entries(gotchii.owes()).map(([key, much]) => `Gotchii ${much > 0 ? 'gains' : 'loses'} ${Object.keys(NUMBERS).find((what) => NUMBERS[what] === key)} ${Math.abs(much)}.`);

  /** Says what is new, and then what was done with the things of the desk. all: the sum too, though it was said just now. */
  function flush(all = true) {
    if (!isReady) return;
    sayPresses();
    const numbers = [];
    if (all || now - last >= EVERY) {
      last = now;
      numbers.push(...sums());
    }
    const shown = picture();
    const gone = [...said].filter((text) => !shown.has(text) && !/^Radio has /.test(text)).map(denied);
    const fresh = [...shown.keys()].filter((text) => !said.has(text));
    const moments = [...happened];
    happened = new Set();
    said = new Set(shown.keys());
    const taken = fresh.filter((text) => shown.get(text));
    // Which hand took it goes with the sentence, one at a time.
    if (taken.length > 1 || (taken.length && gone.length)) {
      report(gone.splice(0));
      for (const text of taken.slice(0, -1)) report([text], { hand: shown.get(text) });
      fresh.splice(0, fresh.length, ...fresh.filter((text) => !taken.slice(0, -1).includes(text)));
    }
    report([...gone, ...fresh, ...numbers, ...moments], { hand: shown.get(taken.at(-1)) ?? null });
    game.props.tell();
  }

  return {
    flush,
    update(dt) {
      now += dt;
      flush(false);
    },
    /** Something that happened, to be said in the next frame. */
    happens: (text) => void happened.add(text),
    /** Has the picture do something that is not to be said back. */
    quietly,
    get isQuiet() {
      return isFollowing;
    },
    /** The game has begun anew, or went back: what it says of the picture is compared again. */
    again() {
      said = new Set(link.state.facts.filter((text) => OURS.test(text)));
      happened.clear();
      seen.clear();
    },
    /** After the records are read: what is so in the picture is compared with what the game has of it. */
    begin() {
      isReady = true;
      this.again();
      flush();
    },
  };

  function quietly(fn) {
    const before = isFollowing;
    isFollowing = true;
    try {
      return fn();
    } finally {
      isFollowing = before;
    }
  }
}
