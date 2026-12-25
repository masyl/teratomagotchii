import { clamp } from '../util/math.js';

/** Landing speeds, cm/s: put down on the table with care, and dropped from as high as a hand goes. */
const [SOFT, HARD] = [40, 160];
/** A tool goes in with the loudest splash at this speed, cm/s. */
const SPLASH = 90;
/** A tool that trembles on the surface is not heard again before this, ms. */
const AGAIN = 250;

/** What goes on is short sounds that run into each other: how often a new one starts, ms. */
const RUB = 110;
const TURN = 95;
const COO = 1000;
const ROLL = 150;
/** Of many pieces that fall together (`def.of`) not each is heard, but one so often. */
const PATTER = 40;
const TICKLE = 1300;
const PLAY = 700;
const SNEEZE = 1500;
const HUM = 190;
const SIZZLE = 160;
const BITE = 90;
/** Strained under a hand, or between two: often at first, then slower, as if he got used to it; over so many ms. */
const STRAIN = { first: 420, later: 1300, over: 5000 };
/** After a pause this long, ms, it is a new one. */
const PAUSE = 300;
/** Rubbing: from the faintest to the loudest, cm/s. */
const [SLOW, FAST] = [4, 60];
/** A squeeze between two hands is heard from here on, 0..1. */
const TIGHT = 0.1;

const TOOLS = { wash: 'gotchii.wash', dry: 'gotchii.dry', brush: 'gotchii.brush', comb: 'gotchii.comb' };

/**
 * What the hands do → which effect is heard (ARCHITECTURE §11). It only listens to the game's events;
 * `play(name, params)` ignores a name that has no effect.
 */
export function createFoley(game, play) {
  const { events } = game;
  const held = new Set();
  /** Name → { since, seen, next }, ms: since when it goes on, its latest event, when the next sound is due. */
  const going = new Map();

  /** How he sounds now: rougher when he is neglected, muffled when his mouth is inside. */
  const voice = () => ({ rough: game.gotchii?.grossness ?? 0, muffled: !!(game.gotchii?.flipped || game.gotchii?.wrapped) });
  const say = (name, params) => play(name, { ...voice(), ...params });
  /** Things of one kind sound the same (`def.sounds`). */
  const kind = (id) => game.interactables.get(id)?.def?.sounds ?? id;

  /**
   * Called for as long as something goes on: plays `name` every so many ms. On the real clock, like the
   * sound itself. When the calls stop (the hand rests, the game is paused, the tab is hidden), so does the sound.
   */
  function keep(name, params, every) {
    const now = performance.now();
    let g = going.get(name);
    if (!g || now - g.seen > PAUSE) going.set(name, (g = { since: now, next: 0 }));
    g.seen = now;
    if (now < g.next) return;
    g.next = now + (typeof every === 'function' ? every(now - g.since) : every) * (0.88 + 0.24 * Math.random());
    say(name, params);
  }
  const knock = (id, what, params) => (game.interactables.get(id)?.def?.of ? keep(`${kind(id)}.${what}`, params, PATTER) : say(`${kind(id)}.${what}`, params));
  const strain = (ms) => STRAIN.first + (STRAIN.later - STRAIN.first) * clamp(ms / STRAIN.over);

  events.on('grab', ({ id, sides }) => {
    // Passing from two hands to one is a grab too, but nothing is picked up.
    if (!held.has(id)) say(`${kind(id)}.grab`);
    if (!held.has(id) && sides.length === 2) say(`${id}.spread`);
    held.add(id);
  });
  events.on('release', ({ id }) => held.delete(id));
  events.on('land', ({ id, speed }) => knock(id, 'land', { strength: clamp((speed - SOFT) / (HARD - SOFT)) }));
  events.on('bounce', ({ id, speed }) => knock(id, 'bounce', { strength: clamp((speed - SOFT) / (HARD - SOFT)) }));
  events.on('roll', ({ id, speed }) => keep(`${kind(id)}.roll`, rubbing(speed), ROLL));
  events.on('draw', ({ id, on, speed }) => speed > SLOW && keep(`${id}.${kind(on)}`, rubbing(speed), RUB));
  events.on('act', ({ id, what, midi, loud, muffled }) => (what === 'note' ? play(`${id}.note`, { pitch: 2 ** ((midi - 69) / 12), strength: loud, muffled }) : say(`${kind(id)}.${what}`)));
  events.on('dip', ({ id, dipped, speed }) => keep(`${kind(id)}.${dipped ? 'dip' : 'lift'}`, { strength: clamp(speed / SPLASH) }, AGAIN));

  const rubbing = (speed) => ({ strength: clamp((speed - SLOW) / (FAST - SLOW)) });
  events.on('care', ({ kind, amount, speed = FAST }) => {
    if (kind === 'feed') amount > 0 && say('gotchii.feed');
    else if (kind === 'draw' && speed > SLOW) {
      keep('markers.skin', rubbing(speed), RUB);
      keep('gotchii.tickle', {}, TICKLE);
    } else if (TOOLS[kind]) keep(TOOLS[kind], rubbing(speed), RUB);
  });
  events.on('felt', ({ how, strength, speed }) => {
    if (how === 'poke') say('gotchii.poke');
    else if (how === 'squash') {
      say('pillow.press');
      say('gotchii.squash');
    } else if (how === 'spring') say('gotchii.spring', { strength });
    else if (how === 'warm' || how === 'tucked') keep('gotchii.coo', {}, COO * 2);
    else if (['startle', 'sulk', 'freeze', 'doze', 'snag'].includes(how)) say(`gotchii.${how}`);
    else if (how === 'play') keep('gotchii.play', { strength }, PLAY);
    else if (how === 'stroke' && speed > SLOW) {
      keep('gotchii.stroke', rubbing(speed), RUB);
      keep('gotchii.coo', {}, COO);
    } else if (how === 'press') keep('gotchii.press', {}, strain);
    else if (how === 'squeeze' && strength > TIGHT) keep('gotchii.squeeze', { strength }, strain);
    else if (how === 'bump' || how === 'bounce') say(`gotchii.${how}`, { strength });
    else if (how === 'roll' && speed > SLOW) keep('gotchii.roll', rubbing(speed), ROLL);
    else if (how === 'burn') say('gotchii.burn');
    else if (how === 'cheer') say('gotchii.play', { strength });
    else if (how === 'mist') keep('gotchii.mist', { strength }, SNEEZE);
    else if (how === 'wonder') say('gotchii.play', { strength: 0.25 });
    else if (how === 'shuffle') keep('gotchii.roll', { strength: 0.35 }, ROLL);
    else if (how === 'cold' || how === 'sprout' || how === 'shed') say(`gotchii.${how}`);
    else if (how === 'tickle') keep('gotchii.tickle', {}, TICKLE);
  });
  events.on('scorch', ({ id }) => keep(`${id}.sizzle`, {}, SIZZLE));
  events.on('blow', ({ id, strength }) => keep(`${id}.hum`, { strength }, HUM));
  events.on('shave', ({ id, strength }) => (keep(`${id}.hum`, { strength }, HUM), strength > 0.5 && keep(`${id}.bite`, {}, BITE)));
  events.on('smear', ({ id, speed }) => speed > SLOW && keep(`${id}.rub`, rubbing(speed), RUB));
  events.on('turn', ({ at }) => (at < 1 ? keep('gotchii.turn', { strength: at }, TURN) : say('gotchii.pop')));

  // Not the `lamp` event: a reset lights the lamp too, in silence.
  events.on('touch', ({ id }) => {
    if (id === 'lamp' || id === 'nightstand') say(game.room.lights.get(id) ? 'lamp.on' : 'lamp.off');
  });

  // Close-ups (ARCHITECTURE §10.2): each part that is worked on, and the panel itself.
  events.on('closeup:use', ({ id, part, how }) => {
    if (id !== 'radio') return;
    if (part === 'power') say(game.sound.radio.on ? 'radio.on' : 'radio.off');
    else if (how === 'tick') say(part === 'tuning' ? 'radio.dial' : 'radio.knob');
  });
  events.on('closeup:use', ({ id, what }) => id === 'calendar' && what !== 'refused' && say(`calendar.${what}`));
  // The wall plate. A degree is heard where it is set; a reset changes the temperature in silence.
  events.on('closeup:use', ({ id, how, what }) => id === 'plate' && how === 'press' && say(['on', 'off'].includes(what) ? `plate.${what}` : 'plate.button'));
  events.on('temperature', () => game.closeups.current?.id === 'plate' && say('plate.degree'));
  events.on('closeup:open', () => say('closeup.open'));
  events.on('closeup:close', () => say('closeup.close'));
}
