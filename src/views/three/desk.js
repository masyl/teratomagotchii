/**
 * What is done to Gotchii in the 3D, as sentences, and how he is, as the game has it (docs/VIEWS.md parts 5.3 and 6). The packages tell what a hand does (`touch`,
 * `care`, `offer`, `vain`, `flip:ask`); here it becomes `Toma washes Gotchii.`, and what comes of it shows on him.
 *
 * Rubbing goes on all along, the game has it by whole deeds: a meter fills, he looks as far as it is full (`gotchii.ahead`), and each time it is full the
 * sentence is said and the game's number comes to where the picture is. What is left in it when the tool goes away is his too: it goes into the sum of what the 3D
 * does to him itself (`gotchii.owe`, src/gotchii/ledger.js), which say.js reports.
 */
import { is, value } from '../../game/read.js';
import { CARE } from '../../gotchii/careConfig.js';

/** His numbers, by the name each has in the game. */
export const NUMBERS = { Hunger: 'hunger', Dirt: 'dirt', Tangle: 'tangle', Fatigue: 'fatigue', Wetness: 'wet' };
/** The sentence of each thing that is done to him. */
const SAID = {
  wash: 'Toma washes Gotchii.', dry: 'Toma dries Gotchii.', brush: 'Toma brushes Gotchii.', feed: 'Toma feeds Gotchii.', treat: 'Toma feeds Gotchii at Jar.',
  poke: 'Toma pokes Gotchii.', press: 'Toma presses Gotchii.', stroke: 'Toma strokes Gotchii.', flip: 'Toma flips Gotchii.',
};
/** What fills a meter, in what `care` counts (src/objects/defs.js: as much as a second of rubbing gives); and what one deed changes, until the first has shown it; `eases`: more of it while he is damp. */
const RUBS = {
  wash: { full: 0.25, step: { dirt: -0.25, wet: 0.25 } },
  dry: { full: 0.35, step: { wet: -0.35 } },
  brush: { full: 0.25, step: { tangle: -0.25 }, eases: CARE.wet.eases },
};
/** A contact is over after this long without it, s. */
const REST = 0.5;
/** This little left in the meter is only the hand that does not stop to the frame. */
const SLIGHT = 0.15;
/** Slower than this the hand lies on him, cm/s. */
const SLOW = 1;

const theirs = (state) => Object.fromEntries(Object.entries(NUMBERS).map(([what, key]) => [key, value(state, 'Gotchii', what) ?? 0]));

const warmth = (state) => value(state, 'Gotchii', 'Warmth') ?? 0;

export function createDesk(game) {
  const { link, events, gotchii, objects, say } = game;
  let now = 0;
  let isReady = false;
  /** His numbers as the game had them last. */
  let had = theirs(link.state);
  /** What was done since the last frame: [{ kind, hand }]. */
  let deeds = [];
  /** meter: 0..1; paid: how much of that is in the sum already; fresh: what came since the last frame; asked: for each deed that is on its way, how much of it was paid. */
  const rubs = Object.fromEntries(Object.entries(RUBS).map(([kind, { full, step, eases }]) => [kind, { full, step: { ...step }, eases, meter: 0, paid: 0, fresh: 0, asked: [], still: Infinity, isRefused: false, hand: null }]));
  /** Candies that were offered here, and are on their way. */
  let treats = 0;
  /** When something was last tried that does nothing: kind → time. */
  const tried = new Map();
  let stroke = null;
  /** That there is nothing to brush was said since the brush was taken. */
  let isToldBare = false;
  events.on('grab', ({ id }) => id === 'brush' && (isToldBare = false));
  /** Inside out or not, when he could not turn yet. */
  let turning = null;

  const handOf = (tool) => (({ length, 0: side }) => (length === 1 ? side : null))(objects.get?.(tool)?.heldBy ?? []);
  /** How many times its step a deed does now. */
  const times = ({ eases }) => (eases && had.wet > eases.from && had.wet < eases.to ? eases.times : 1);
  function ahead() {
    const all = {};
    for (const it of Object.values(rubs)) {
      const part = (it.meter - it.paid + it.asked.reduce((sum, was) => sum + 1 - was, 0)) * times(it);
      for (const [name, by] of Object.entries(it.step)) all[name] = (all[name] ?? 0) + by * part;
    }
    return all;
  }

  // ─── What is done ───

  function act(kind, hand) {
    say.flush();
    return link.do(SAID[kind], { hand }).then(({ ok, refusal }) => {
      if (!ok && refusal) events.emit('story:say', { who: 'Toma', text: refusal });
      return ok;
    });
  }
  /** Where the sponge was since the last washing: places of the globe, some way from each other. */
  let washed = [];
  events.on('washed', ({ at }) => {
    if (!washed.some((one) => Math.hypot(one[0] - at[0], one[1] - at[1]) < 8)) washed.push(at);
  });
  function rub(kind) {
    const it = rubs[kind];
    if (kind === 'wash' && washed.length) {
      if (link.state.tattoos.on.length) link.control('tattoos', { rubbed: washed });
      washed = [];
    }
    it.asked.push(it.paid);
    it.paid = 0;
    act(kind, it.hand).then((ok) => {
      if (ok) return;
      Object.assign(it, { meter: 0, paid: 0, isRefused: it.still <= REST });
      it.asked.shift();
      gotchii.show({}, { ahead: ahead() });
    });
  }
  events.on('touch', ({ id, verb, side = null }) => {
    if (id !== 'gotchii' || !SAID[verb]) return;
    // Two hands at once are one deed.
    if (deeds.some(({ kind }) => kind === verb)) return;
    deeds.push({ kind: verb, hand: side });
    if (verb === 'stroke') stroke = { hand: side, seconds: 0, isOn: false, still: 0 };
  });
  // An end of the blanket went in under his chin: that is what the hand did, and one deed (bed.js).
  let isTucking = false;
  events.on('act', ({ what }) => what === 'tuck' && (isTucking = true));
  events.on('felt', ({ how, speed }) => {
    if (how === 'stroke' && stroke && speed > SLOW) stroke.isOn = true;
  });
  events.on('care', ({ kind, amount, tool }) => {
    if (rubs[kind]) Object.assign(rubs[kind], { fresh: rubs[kind].fresh + amount, hand: handOf(tool) });
  });
  events.on('offer', ({ kind, tool }) => deeds.push({ kind, hand: handOf(tool) }));
  // It does nothing: said once each time, for the reason why.
  events.on('vain', ({ kind, tool }) => {
    if (!SAID[kind]) return;
    if (!(now - tried.get(kind) < REST)) deeds.push({ kind, hand: handOf(tool) });
    tried.set(kind, now);
  });
  events.on('flip:ask', () => deeds.push({ kind: 'flip', hand: null }));

  // ─── What is so without a deed: the debug panel, the checks ───

  const set = (text) => link.control('set', text).then(({ ok, why }) => ok || console.warn(`[ttg] the game did not take \`${text}\`: ${why}`));
  events.on('care:set', (numbers) => {
    if (!isReady || say.isQuiet) return;
    for (const it of Object.values(rubs)) if (Object.keys(it.step).some((name) => name in numbers)) Object.assign(it, { meter: 0, paid: 0, fresh: 0 });
    const facts = Object.entries(NUMBERS).filter(([, key]) => key in numbers).map(([what, key]) => `has ${what} ${numbers[key]}`);
    if (facts.length) set(`Gotchii ${facts.join(', ')}.`);
  });
  events.on('flip', ({ flipped }) => {
    if (isReady && !say.isQuiet) set(`Gotchii is ${flipped ? '' : 'not '}Inside Out.`);
  });

  /** A deed that came back: what it changed is what the next one will, unless he had no more room for it. → what of it was in the sum before */
  function count(kind, facts) {
    const it = rubs[kind];
    const owe = {};
    const paid = it.asked.shift() ?? 0;
    const much = times(it);
    for (const [name, step] of Object.entries(it.step)) {
      const by = step * much;
      const change = facts[name] - had[name];
      const room = by < 0 ? had[name] : 1 - had[name];
      if (paid) owe[name] = -Math.sign(by) * Math.max(0, Math.abs(change) - Math.abs(by) * (1 - paid));
      if (change * by > 0 && room >= Math.abs(by)) it.step[name] = change / much;
    }
    return owe;
  }

  return {
    /** As the game is found, before the packages have their records back. */
    begin() {
      gotchii.show(had, { over: 0 });
      gotchii.lie(is(link.state, 'Gotchii is Inside Out'));
      gotchii.tattoo(link.state.tattoos.on);
      gotchii.groom.begin?.(link.state.hair, game.settings.asked('hair'));
      gotchii.kept?.begin(link.state.ink, warmth(link.state));
      isReady = true;
    },
    /** How much of a wash the hand has done that the game does not know of yet: so much water is gone too (props.js). */
    get washing() {
      return rubs.wash.meter + rubs.wash.asked.length;
    },
    /** Once a frame, after everything that can happen in it. */
    update(dt) {
      now += dt;
      if (turning !== null) turn(turning);
      const done = isTucking ? deeds.filter(({ kind }) => !['poke', 'stroke', 'press'].includes(kind)) : deeds;
      deeds = [];
      if (isTucking) stroke = null;
      isTucking = false;
      for (const { kind, hand } of done) {
        if (rubs[kind]) {
          rubs[kind].hand = hand;
          rub(kind);
        } else if (kind === 'treat') {
          treats += 1;
          act(kind, hand).then((ok) => !ok && (treats -= 1));
        } else act(kind, hand);
      }
      if (stroke) {
        stroke.still = stroke.isOn ? 0 : stroke.still + dt;
        if (stroke.isOn) stroke.seconds += dt;
        stroke.isOn = false;
        if (stroke.seconds >= 1) {
          stroke.seconds -= 1;
          act('stroke', stroke.hand);
        }
        if (stroke.still > REST) stroke = null;
      }
      let isMoving = false;
      for (const [kind, it] of Object.entries(rubs)) {
        if (!it.fresh && it.still > REST) continue;
        isMoving = true;
        it.still = it.fresh ? 0 : it.still + dt;
        if (!it.isRefused) it.meter += it.fresh / it.full;
        it.fresh = 0;
        while (it.meter > 1 - 1e-6) {
          it.meter = Math.max(0, it.meter - 1);
          rub(kind);
        }
        if (it.still <= REST) continue;
        // The tool is gone: what it did stays.
        it.isRefused = false;
        const left = it.meter - it.paid;
        if (left < SLIGHT) it.meter = it.paid;
        else {
          it.paid = it.meter;
          const much = left * times(it);
          gotchii.owe(Object.fromEntries(Object.entries(it.step).map(([name, by]) => [name, by * much])));
        }
        if (left > 0 && left < SLIGHT) gotchii.show({}, { ahead: ahead() });
      }
      if (isMoving) gotchii.ahead(ahead());
      // What another view took out of the jar is gone here; not while one is on its way to him.
      const left = value(link.state, 'Jar', 'Candies');
      if (!treats && left !== undefined) objects.get?.('jar')?.own?.agree?.(left);
    },
    /** What a turn made of him, whoever asked for it. */
    follow({ kind, sentence, arg, action, telling }) {
      const { state } = link;
      if (action === 'Brushing Him Bald' && !isToldBare) {
        isToldBare = true;
        const [words] = telling.filter(({ kind: what }) => what === 'told');
        if (words) events.emit('story:say', { who: 'Narrator', text: words.text });
      }
      const facts = theirs(state);
      gotchii.tattoo(state.tattoos.on);
      gotchii.groom.follow?.(state.hair);
      gotchii.kept?.follow(state.ink, warmth(state));
      if (kind === 'control' && sentence === 'pulse') gotchii.live(arg, facts);
      const deed = kind === 'do' ? Object.keys(SAID).find((each) => SAID[each] === sentence) : null;
      const owe = rubs[deed] ? count(deed, facts) : {};
      const fed = had.hunger - facts.hunger;
      had = facts;
      gotchii.show(facts, { ahead: ahead(), owe, isWashed: deed === 'wash' });
      if (deed === 'feed') gotchii.eat({ tool: 'spoon', amount: fed });
      if (deed === 'treat') {
        gotchii.eat({ tool: 'candy', amount: fed });
        if (treats) treats -= 1;
      }
      const inside = is(state, 'Gotchii is Inside Out');
      if (inside !== (turning ?? Boolean(gotchii.flipped))) turn(inside);
    },
    /** The game has begun anew, or went back: nothing is in the middle of anything. */
    anew() {
      for (const it of Object.values(rubs)) Object.assign(it, { meter: 0, paid: 0, fresh: 0 });
      deeds = [];
      stroke = null;
    },
  };

  /** In the middle of a turn he takes no other one: then as soon as he can. */
  function turn(to) {
    say.quietly(() => (turning = gotchii.flipped === to || gotchii.flip(to) ? null : to));
  }
}
