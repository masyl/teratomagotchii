import { parseThing } from './lang.js';

/** What the game offers the story (docs/STORY.md part 5), through the public API of each package only. */

const ONES = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
/** The care states, and what the story calls them. */
const STATES = { hunger: 'Hunger', dirt: 'Dirt', tangle: 'Tangle', fatigue: 'Fatigue', wet: 'Wetness' };
const TOUCHES = { poke: 'pokes', stroke: 'strokes', press: 'presses' };
const CARES = { wash: 'washes', dry: 'dries', feed: 'feeds', brush: 'brushes' };
/** What he is, from then until the act ends. */
const CARED = { wash: 'Washed', dry: 'Dried', feed: 'Fed', brush: 'Brushed' };
/** Something that goes on is said again after this long without it, s. */
const REST = 0.5;

const capital = (word) => word[0].toUpperCase() + word.slice(1);
/** A number in words, digit by digit from a hundred on: the language keeps figures for values. */
function inWords(digits) {
  const n = Number(digits);
  if (n >= 100) return [...digits].map((d) => ONES[d]).join(' ');
  return n < 20 ? ONES[n] : [TENS[Math.floor(n / 10)], ...(n % 10 ? [ONES[n % 10]] : [])].join(' ');
}

const names = new Map();
/** 'controller-2' → 'Controller Two'; null, said once, for what the language cannot write. */
export function nameOf(id) {
  if (!names.has(id)) {
    const words = String(id).match(/\p{L}+|\d+/gu) ?? [];
    const name = words.map((word) => (/^\d/.test(word) ? inWords(word) : capital(word))).join(' ');
    const fits = parseThing(name) === name;
    if (!fits) console.warn(`[ttg] story: "${id}" has no name in the language`);
    names.set(id, fits ? name : null);
  }
  return names.get(id);
}

const round = (value) => Math.round(value * 100) / 100;

/**
 * Gives the engine what the game says, takes, does and what happens in it.
 * travel(id): the story asks him to go there; pending(): the place it asked for; say({ who, text }).
 * → { moments(dt): what happened since the last call, as sentences; repace(); reset(); cared, setCared(list): what was done for him in this act }
 */
export function bindGame(game, engine, { travel, pending, say }) {
  /** A stub may lack what is read: then the World does not speak of it. */
  const reading = (fn) => () => {
    try {
      return fn() ?? null;
    } catch {
      return null;
    }
  };
  const bind = (pattern, { read, ...rest } = {}) => engine.bind(pattern, { ...rest, ...(read && { read: reading(read) }) });

  /** The number of a sentence, or a plain word about what is missing. */
  function numberOf({ value, not, object }, least, most) {
    if (not || typeof value !== 'number') throw new Error(`\`${object}\` needs a number${most === undefined ? '' : ` from ${least} to ${most}`}`);
    return value;
  }
  const clamp = (value, least, most) => Math.min(most, Math.max(least, value));
  /** What is said or denied: `not`, or the value `false`. */
  const wanted = ({ not, value }) => !not && value !== false;

  engine.alias('You', 'Toma');

  // ─── Gotchii ───
  for (const [state, name] of Object.entries(STATES)) {
    bind(`Gotchii has ${name}`, {
      read: () => round(state === 'wet' ? game.gotchii.wet : game.gotchii.care[state]),
      set: (fact) => game.gotchii.setCare({ [state]: clamp(numberOf(fact, 0, 1), 0, 1) }),
    });
    for (const [verb, sign] of [['gains', 1], ['loses', -1]]) {
      bind(`Gotchii ${verb} ${name}`, {
        run(fact) {
          const now = state === 'wet' ? game.gotchii.wet : game.gotchii.care[state];
          game.gotchii.setCare({ [state]: clamp(now + sign * Math.max(0, numberOf(fact, 0, 1)), 0, 1) });
        },
      });
    }
  }
  let cared = new Set();
  for (const [kind, name] of Object.entries(CARED)) bind(`Gotchii is ${name}`, { read: () => cared.has(kind) });
  bind('Gotchii has Grossness', { read: () => round(game.gotchii.grossness) });
  bind('Gotchii is Inside Out', {
    read: () => game.gotchii.flipped,
    set(fact) {
      const to = wanted(fact);
      if (game.gotchii.flipped !== to && !game.gotchii.flip(to)) throw new Error('Gotchii cannot turn just now');
    },
  });
  bind('Gotchii is Asleep', { read: () => game.gotchii.asleep });
  bind('Gotchii is Tucked In', { read: () => game.gotchii.tucked });
  bind('Gotchii is Held', { read: () => game.gotchii.state().heldBy.length > 0 });
  bind('Gotchii goes Home', { run: () => game.gotchii.goHome() });

  // His pace is not saved with him, so it is not reported: the story keeps it, and sets it again (`repace`).
  let paced = false;
  function setPace(value) {
    game.gotchii.timeScale = value;
    game.gotchii.drift = value > 0 ? 1 : 0;
    paced = true;
  }
  bind('Gotchii has Pace', { set: (fact) => setPace(Math.max(0, numberOf(fact))) });

  // ─── Toma, and where he is ───
  bind('Toma holds Something', {
    read: () => [...(game.gotchii.state().heldBy.length ? ['Gotchii'] : []), ...game.objects.state().filter(({ heldBy }) => heldBy.length).map(({ id }) => nameOf(id)).filter(Boolean)],
  });
  const places = () => game.scenes.list().filter(nameOf);
  bind('Toma is at Something', {
    read: () => [nameOf(game.scenes.current.id)].filter(Boolean),
    set({ object, not }) {
      if (not) throw new Error('say where Toma is instead');
      const id = places().find((one) => nameOf(one).toLowerCase() === object.toLowerCase());
      if (!id) throw new Error(`there is no place called \`${object}\` in the game: there is ${places().map((one) => `\`${nameOf(one)}\``).join(', ')}`);
      travel(id);
    },
  });
  bind('Toma is asked to Something', { read: () => (pending() ? [nameOf(pending())] : []) });
  for (const id of places()) bind(`${nameOf(id)} is Place`, { read: () => true });
  for (const way of ['Left', 'Right', 'Front']) {
    bind(`Toma looks ${way}`, {
      run() {
        const name = way.toLowerCase();
        if (!game.scenes.current.def.looks?.[name]) throw new Error(`Toma cannot look ${way} from here`);
        game.scenes.look(name).catch((err) => console.warn(`[ttg] story: look "${name}" failed`, err));
      },
    });
  }
  bind('Something says', {
    run({ subject, value }) {
      if (typeof value !== 'string') throw new Error(`what ${subject} says has to follow, between quotes`);
      say({ who: subject, text: value });
    },
  });

  // ─── The room ───
  bind('Lamp is Lit', { read: () => game.scenes.lampOn, set: (fact) => game.scenes.setLamp(wanted(fact)) });
  bind('Bulb is Lit', { read: () => game.room.lights.get('bulb'), set: (fact) => game.room.lights.set('bulb', wanted(fact)) });
  // `Lamp is Off.` is `Lamp is not On.` (rule 13): a light that is lit is on.
  bind('Lamp is On', { read: () => game.scenes.lampOn, set: (fact) => game.scenes.setLamp(wanted(fact)) });
  bind('Bulb is On', { read: () => game.room.lights.get('bulb'), set: (fact) => game.room.lights.set('bulb', wanted(fact)) });
  bind('Radio is On', { read: () => game.sound.radio.on, set: (fact) => game.sound.radio.set(wanted(fact)) });
  bind('Clock has Hour', {
    read: () => game.clock.now().getHours(),
    set(fact) {
      const hour = numberOf(fact, 0, 23);
      if (hour < 0 || hour >= 24) throw new Error('`Hour` goes from 0 to 23');
      game.clock.setTime(Math.floor(hour), Math.floor(round(hour % 1) * 60));
    },
  });
  bind('Clock has Period', { read: () => game.clock.period() });

  // ─── The objects, which change with the place ───
  const known = new Set();
  function meet() {
    for (const { id, def } of game.objects?.list ?? []) {
      const flag = def?.takes?.flag;
      if (!flag || known.has(id) || !nameOf(id)) continue;
      known.add(id);
      bind(`${nameOf(id)} is ${capital(flag)}`, { read: () => game.objects.get(id)?.flags[flag] });
    }
  }

  // ─── What happens ───
  for (const verb of [...Object.values(TOUCHES), 'grabs', 'releases']) bind(`Toma ${verb} Something`);
  for (const verb of Object.values(CARES)) bind(`Toma ${verb} Gotchii`);
  bind('Gotchii flips');
  bind('Something lands');
  bind('Act ends');
  bind('Day ends');

  let happened = new Set();
  let now = 0;
  /** When something that goes on was last seen, by its sentence. */
  const seen = new Map();
  const once = (text) => {
    if (!(now - seen.get(text) < REST)) happened.add(text);
    seen.set(text, now);
  };
  const { events } = game;
  events.on('touch', ({ id, verb }) => {
    if (!TOUCHES[verb] || !nameOf(id)) return;
    const text = `Toma ${TOUCHES[verb]} ${nameOf(id)}.`;
    if (verb === 'poke') happened.add(text);
    else once(text);
  });
  events.on('care', ({ kind }) => {
    if (!CARES[kind]) return;
    cared.add(kind);
    once(`Toma ${CARES[kind]} Gotchii.`);
  });
  events.on('grab', ({ id }) => nameOf(id) && happened.add(`Toma grabs ${nameOf(id)}.`));
  events.on('release', ({ id }) => nameOf(id) && happened.add(`Toma releases ${nameOf(id)}.`));
  events.on('land', ({ id }) => nameOf(id) && happened.add(`${nameOf(id)} lands.`));
  events.on('flip', () => happened.add('Gotchii flips.'));

  return {
    moments(dt) {
      meet();
      now += dt;
      const list = [...happened];
      happened = new Set();
      return list;
    },
    /** His pace as the story says it now. When it says none, nothing about him changes by itself while there is a story, and without one all is as ever. */
    repace(isStory) {
      const said = /has Pace ([\d.]+)\.$/.exec(engine.ask('Gotchii has Pace'));
      if (said) return setPace(Number(said[1]));
      game.gotchii.drift = isStory ? 0 : 1;
      if (paced) {
        game.gotchii.timeScale = 1;
        paced = false;
      }
    },
    get cared() {
      return [...cared];
    },
    setCared(kinds) {
      cared = new Set(kinds);
    },
    reset() {
      happened.clear();
      seen.clear();
      cared.clear();
    },
  };
}
