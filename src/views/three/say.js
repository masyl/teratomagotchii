/**
 * What the 3D says of the game (docs/VIEWS.md part 6): what the player did in it as sentences, and as reports what its packages still do themselves
 * (src/game/legacy.js). Once a frame, after everything that can happen in it; whoever asks the game something says first what is new (`flush`).
 *
 * Three kinds:
 * - What is the game's already (the lamp, the bulb, the radio): the picture shows a press at once, and the sentence that goes with it follows.
 * - What both can change for now (his five numbers, inside out, the time): each side hears of the other's change, and of nothing else.
 * - What is only so in the picture (who holds what, where they are, asleep, tucked in): said when it is another than what was said before. What another
 *   view does with the things of the desk is not taken back by it, and does not show here before their release.
 */
import { is, timeSaid, value } from '../../game/read.js';
import { parse, sentence } from '../../story/lang.js';
import { nameOf } from './names.js';

/** His numbers, by the name each has in the game. */
const NUMBERS = { Hunger: 'hunger', Dirt: 'dirt', Tangle: 'tangle', Fatigue: 'fatigue', Wetness: 'wet' };
/** The four things of the desk that the text has too, and what two of them can be. */
const DESK = ['sponge', 'towel', 'brush', 'spoon'];
const FLAGS = { wet: 'Wet', loaded: 'Loaded' };
/** The sentences of the third kind. */
const OURS = /^(Toma (is at|holds) .+|Gotchii is (Asleep|Held|Tucked In|on .+)|(Sponge|Towel|Brush|Spoon) is (Wet|Loaded|on .+)|Nightstand Lamp is On|Radio has Station .+)\.$/;

/** Of these, those of the things of the desk. */
const OF_DESK = /^(Toma holds )?(Sponge|Towel|Brush|Spoon)\b/;

const TOUCHES = { poke: 'pokes', stroke: 'strokes', press: 'presses' };
const CARES = { wash: ['washes', 'Washed'], dry: ['dries', 'Dried'], feed: ['feeds', 'Fed'], brush: ['brushes', 'Brushed'] };
/** Something that goes on is said again after this long without it, s. */
const REST = 0.5;
/** While his numbers go up or down, they are said this often, s. */
const EVERY = 0.25;
const MINUTE = 60000;

const round = (number) => Math.round(number * 100) / 100;
const denials = new Map();
/** 'Toma holds Ball.' → 'Toma does not hold Ball.' */
function denied(text) {
  if (!denials.has(text)) denials.set(text, sentence({ ...parse(text).statements[0], not: true }));
  return denials.get(text);
}

export function createSay(game) {
  const { link, events, room, clock, scenes, gotchii, objects, sound, store, settings } = game;
  /** What both sides had for his numbers and `Inside Out` when they last agreed; a value that he could not take yet waits in `turning`. */
  let agreed = {};
  let turning = null;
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

  const once = (text) => {
    if (!(now - seen.get(text) < REST)) happened.add(text);
    seen.set(text, now);
  };
  events.on('touch', ({ id, verb, side = null }) => {
    if (id === 'lamp' && verb === 'poke') return void pressed.push(['Lamp', side]);
    // It is not the radio that is pressed: it is looked at from near by.
    if (!TOUCHES[verb] || !nameOf(id) || id === 'lamp' || id === 'radio') return;
    const text = `Toma ${TOUCHES[verb]} ${nameOf(id)}.`;
    if (verb === 'poke') happened.add(text);
    else once(text);
  });
  events.on('closeup:use', ({ id, part, how }) => id === 'radio' && part === 'power' && how === 'press' && pressed.push(['Radio', null]));
  events.on('care', ({ kind }) => {
    if (!CARES[kind]) return;
    const [verb, word] = CARES[kind];
    if (!is(link.state, `Gotchii is ${word}`)) happened.add(`Gotchii is ${word}.`);
    once(`Toma ${verb} Gotchii.`);
  });
  for (const [name, verb] of [['grab', 'grabs'], ['release', 'releases']]) events.on(name, ({ id }) => nameOf(id) && happened.add(`Toma ${verb} ${nameOf(id)}.`));
  events.on('land', ({ id }) => nameOf(id) && happened.add(`${nameOf(id)} lands.`));
  events.on('flip', () => isFollowing || happened.add('Gotchii flips.'));

  // ─── What is so ───

  const readings = () => ({ ...Object.fromEntries(Object.entries(NUMBERS).map(([what, key]) => [what, round(key === 'wet' ? gotchii.wet : gotchii.care[key])])), inside: Boolean(gotchii.flipped) });
  const theirs = (state) => ({ ...Object.fromEntries(Object.keys(NUMBERS).map((what) => [what, value(state, 'Gotchii', what) ?? 0])), inside: is(state, 'Gotchii is Inside Out') });
  const wordOf = (what, to) => (what === 'inside' ? `Gotchii is ${to ? '' : 'not '}Inside Out.` : `Gotchii has ${what} ${to}.`);

  /** Where a thing of the desk lies that no hand holds: here, or where it was left. */
  function placeOf(id) {
    if (objects.list?.some((it) => it.id === id)) return scenes.current.id;
    return objects.away?.().find((it) => it.id === id)?.at ?? 'desk';
  }
  /** The third kind, as it is in the picture now: sentence → the one hand that holds it. */
  function picture() {
    const all = new Map();
    const here = nameOf(scenes.current.id);
    const put = (text, hand = null) => all.set(text, hand);
    const held = (name, { length, 0: side }) => put(`Toma holds ${name}.`, length === 1 ? side : null);
    if (here) put(`Toma is at ${here}.`);
    if (here) put(`Gotchii is on ${here}.`);
    if (gotchii.asleep) put('Gotchii is Asleep.');
    if (gotchii.tucked) put('Gotchii is Tucked In.');
    const him = game.interactables.get('gotchii')?.heldBy ?? [];
    if (him.length) {
      put('Gotchii is Held.');
      held('Gotchii', him);
    }
    const inHand = new Set();
    for (const { id, heldBy, flags } of objects.list ?? []) {
      if (heldBy.length && nameOf(id)) held(nameOf(id), heldBy);
      if (heldBy.length) inHand.add(id);
      // (The spoon fills by itself where it stands in the bowl: that is no deed of Toma's.)
      for (const flag in flags) if (flags[flag] && FLAGS[flag] && (flag !== 'loaded' || heldBy.length)) put(`${nameOf(id)} is ${FLAGS[flag]}.`);
    }
    for (const id of DESK) if (!inHand.has(id) && nameOf(placeOf(id))) put(`${nameOf(id)} is on ${nameOf(placeOf(id))}.`);
    if (room.lights.get('nightstand')) put('Nightstand Lamp is On.');
    if (sound.radio.station) put(`Radio has Station "${sound.radio.station}".`);
    return all;
  }

  /** The minute of the day it is in the game, and on the 3D's clock. */
  const gameMinute = ({ time: { date, hour, minute } }) => {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day, hour, minute).getTime() / MINUTE;
  };
  const clockMinute = () => Math.floor(clock.now().getTime() / MINUTE);
  /** The minute that is on its way: a terminal answers later. */
  let sent = null;
  function sayTime() {
    const minute = clockMinute();
    if (sent === minute) return;
    sent = minute;
    set(timeSaid(clock.now())).finally(() => sent === minute && (sent = null));
  }
  events.on('clock', ({ set: isSet }) => isSet && isReady && !isFollowing && clockMinute() !== gameMinute(link.state) && sayTime());

  /** Says what is new. all: his numbers too, though they were said just now. */
  function flush(all = true) {
    if (!isReady) return;
    sayPresses();
    const numbers = [];
    if (all || now - last >= EVERY) {
      last = now;
      const own = readings();
      for (const what in own) {
        if (own[what] === agreed[what] || (what === 'inside' && turning !== null)) continue;
        agreed[what] = own[what];
        numbers.push(wordOf(what, own[what]));
      }
    }
    const shown = picture();
    const gone = [...said].filter((text) => !shown.has(text) && !/^(Toma is at|Radio has) /.test(text)).map(denied);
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
    // Without a story time runs on both sides, here by the second: the picture says it again when the other falls behind.
    if (!link.state.story && Math.abs(clockMinute() - gameMinute(link.state)) >= 2) sayTime();
  }

  // What they agreed on when the page was left: what another view changed since, while the 3D was not there, shows; the rest is as the 3D's records have it.
  let left = null;
  const lead = () => clockMinute() - Math.floor(Date.now() / MINUTE);
  store.register('three', {
    version: 1,
    save: () => ({ ...agreed, lead: lead(), said: [...said] }),
    load(data) {
      if (!Object.keys(NUMBERS).every((what) => Number.isFinite(data[what])) || typeof data.inside !== 'boolean' || !Number.isFinite(data.lead) || !data.said?.every?.((text) => OURS.test(text))) throw new Error('three: not what it was');
      left = data;
    },
  });

  return {
    flush,
    update(dt) {
      now += dt;
      if (turning !== null) put({ inside: turning });
      flush(false);
    },
    /** Shows what the game says of his numbers and of inside out, where it is another than it was. */
    follow(state) {
      const next = theirs(state);
      put(Object.fromEntries(Object.entries(next).filter(([what, to]) => to !== agreed[what])));
    },
    /** Has the picture do something that is not to be said back. */
    quietly,
    clockMinute,
    gameMinute,
    /**
     * The game has begun anew, or went back: what it says of the picture is compared again. A thing of the desk that another view holds stays in that
     * hand, though it lies here.
     */
    again() {
      const shown = [...picture().keys()];
      const isKept = (text) => OURS.test(text) && (!OF_DESK.test(text) || shown.includes(text));
      said = new Set([...link.state.facts.filter(isKept), ...shown.filter((text) => OF_DESK.test(text) && / is on /.test(text))]);
      happened.clear();
      seen.clear();
    },
    /** After a scene that begins anew: his numbers stay as the picture has them, and are said again. */
    keep() {
      agreed = theirs(link.state);
      turning = null;
    },
    /**
     * After the records are read: what is so on one side alone goes to the other. A game that begins, what was played before the 3D was ever opened, and
     * the game of a terminal are shown as they are.
     */
    async begin() {
      const isShown = game.isNew || Boolean(settings.get('link')) || (!left && !(await store.peek('gotchii', 1)));
      isReady = true;
      this.again();
      if (left) said = new Set(left.said);
      agreed = theirs(link.state);
      const own = isShown ? readings() : left;
      if (own) put(Object.fromEntries(Object.entries(agreed).filter(([what, to]) => to !== own[what])));
      // (The time of the address is on both sides already, and is not kept: core/clock.js.)
      const before = isShown ? lead() : left?.lead;
      const isPut = before !== undefined && !link.state.story && !settings.get('clock') && Math.abs(gameMinute(link.state) - Math.floor(Date.now() / MINUTE) - before) >= 2;
      if (isPut) quietly(() => clock.set(new Date(gameMinute(link.state) * MINUTE)));
      flush();
      if (!link.state.story && clockMinute() !== gameMinute(link.state)) sayTime();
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
  function put(changes) {
    quietly(() => {
      const { inside, ...numbers } = changes;
      const care = Object.fromEntries(Object.entries(numbers).map(([what, to]) => [NUMBERS[what], Math.min(1, Math.max(0, to))]));
      if (Object.keys(care).length) gotchii.setCare(care);
      Object.assign(agreed, numbers);
      if (inside === undefined) return;
      agreed.inside = inside;
      // In the middle of a turn he takes no other one: then as soon as he can.
      turning = gotchii.flipped === inside || gotchii.flip(inside) ? null : inside;
    });
  }
}
