/**
 * Where on its place a thing lies, and what it lies in (docs/VIEWS.md part 6.5): one list for every view. That the sponge is on the desk is a fact; here is where on the desk. A thing that nobody has
 * moved is not in the list: each view has it where it belongs. Pure: no DOM, no three.js.
 *
 * An entry: { on: 'Desk', at: [x, z, turn] }, the middle of the thing in cm from the middle of the place, x to the right, z toward the player, and how it is turned, degrees, to the left as seen
 * from above; these are the measures of src/scene/defs/, and a square is 3.8 cm. slot: 'basin.water', when it is in another thing: `at` is then where that is, for a view that has no such slot.
 */
import { PHOTO_NAMES } from './photos.js';

/** What a thing is called whose id in the pixel 3D (or the name of the thing that has a slot) is this. */
export function thingOf(id) {
  const [, word, number] = /^(.*?)(?:-(\d+))?$/.exec(String(id));
  if (word === 'photo') return PHOTO_NAMES[Number(number) - 1] ?? null;
  const name = word.charAt(0).toUpperCase() + word.slice(1);
  return number ? `${name} ${{ 2: 'Two' }[number] ?? number}` : name;
}

/** What is plain to see of it, by thing and slot. */
const SAID = {
  Sponge: { 'basin.water': 'is in Basin', 'basin.rim': 'is on Basin' },
  Towel: { 'basin.edge': 'is on Basin', 'gotchii.top': 'is on Gotchii' },
  Spoon: { 'bowl.mush': 'is in Bowl', 'bowl.rim': 'is on Bowl' },
  Ball: { 'basin.water': 'is in Basin' },
  Rabbit: { 'gotchii.top': 'is on Gotchii' },
  Musicbox: { 'pillow.under': 'is under Pillow' },
};
/** That they are on him, or round him, the text knows by itself. */
const WORN = ['Blanket', 'Hat', 'Sock'];
/** Against him: only while the game has it beside him. */
const AGAINST = ['gotchii.under', 'gotchii.pocket'];
/** Farther from the middle nothing lies, cm. */
const FAR = 100;
const tidy = (number) => Math.round(number * 100) / 100 + 0;

const isSpot = (at) => Array.isArray(at) && at.length === 3 && at.every(Number.isFinite) && Math.max(Math.abs(at[0]), Math.abs(at[1])) <= FAR;
const isSlot = (slot) => typeof slot === 'string' && /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/.test(slot);
/** One as it is kept, or null when it makes no sense. */
function entryOf(given) {
  if (!given || typeof given !== 'object' || !isSpot(given.at) || (given.slot != null && !isSlot(given.slot))) return null;
  return { on: typeof given.on === 'string' ? given.on : null, at: given.at.map(tidy), ...(given.slot && { slot: given.slot }) };
}

/** What the record `objects` of the pixel 3D had of it, from when only it knew: name → entry. PLACES: the names of the places by their ids. */
export function liesOf(objects, PLACES) {
  if (!objects) return {};
  const { at = 'desk', elsewhere = {}, ...here } = objects;
  const found = {};
  for (const [place, things] of Object.entries({ ...elsewhere, [at]: here })) {
    for (const [id, one] of Object.entries(things ?? {})) {
      if (!PLACES[place] || !one || typeof one !== 'object' || !Array.isArray(one.spot)) continue;
      const [x, z, yaw] = one.spot;
      const entry = entryOf({ on: PLACES[place], at: [x, z, (yaw * 180) / Math.PI], slot: one.slot });
      const name = thingOf(id);
      if (entry && name) found[name] = entry;
    }
  }
  return found;
}

/** saved: what save() gave; before: name → entry, from the views that each had a list of their own. */
export function createLies({ saved = null, before = {} } = {}) {
  /** name → entry, the one that was put there last at the end. */
  const list = new Map(Object.entries(saved ?? before).flatMap(([name, given]) => ((entry) => (entry?.on ? [[name, entry]] : []))(entryOf(given))));
  let shown = null;
  const put = (name, entry) => {
    shown = null;
    list.delete(name);
    if (entry) list.set(name, entry);
  };

  /** Where things are, of these facts: name → place; and what is in a hand. */
  function read(facts) {
    const places = new Set(facts.flatMap((fact) => /^(.+) is Place\.$/.exec(fact)?.[1] ?? []));
    const spots = new Map();
    const held = new Set();
    for (const fact of facts) {
      const [, thing, place] = /^(.+) is (?:on|in|at) (.+)\.$/.exec(fact) ?? [];
      if (thing && places.has(place)) spots.set(thing, place);
      const [, inHand] = /^Toma holds (.+)\.$/.exec(fact) ?? [];
      if (inHand) held.add(inHand);
    }
    return { spots, held };
  }
  /** Whether it still can be in there: that thing lies at the same place, or is in his hands there; what is no thing of the game (the glass of the mirror) stays where it is. */
  function holds(name, { on, slot }, { spots, held }, facts, here) {
    if (AGAINST.includes(slot)) return facts.includes(`${name} is at Gotchii.`);
    const host = thingOf(slot.split('.')[0]);
    if (held.has(host)) return on === here;
    return !spots.has(host) || spots.get(host) === on;
  }

  return {
    /** given: { Sponge: entry, … }; at which place each is the facts say. null: where it belongs. → null, or why not */
    set(given, facts) {
      if (!given || typeof given !== 'object') return 'it is not said what lies where';
      const { spots } = read(facts);
      const all = Object.entries(given).map(([name, one]) => [name, one === null ? null : entryOf(one)]);
      const wrong = all.find(([name, entry]) => given[name] !== null && !entry);
      if (wrong) return `it makes no sense where "${wrong[0]}" lies`;
      for (const [name, entry] of all) {
        const on = spots.get(name);
        put(name, entry && on && !(WORN.includes(name) && entry.slot?.startsWith('gotchii.')) ? { ...entry, on } : null);
      }
      return null;
    },
    /** What is in a hand, or at another place than it was put at, lies nowhere any more; what lay in a thing that is gone lies where that was. */
    agree(facts, here) {
      if (!list.size) return;
      const now = read(facts);
      for (const [name, entry] of [...list]) {
        if (now.held.has(name) || now.spots.get(name) !== entry.on) put(name, null);
        else if (entry.slot && !holds(name, entry, now, facts, here)) {
          shown = null;
          list.set(name, { on: entry.on, at: entry.at });
        }
      }
    },
    /** Toma went from there to another place: what lies in a thing that he holds comes along. → sentences */
    along(facts, to) {
      const { held } = read(facts);
      const all = [];
      for (const [name, entry] of list) {
        if (!entry.slot || entry.on === to || !held.has(thingOf(entry.slot.split('.')[0]))) continue;
        shown = null;
        list.set(name, { ...entry, on: to });
        all.push(`${name} is on ${to}.`);
      }
      return all;
    },
    /** What does not agree with the facts yet, as sentences. */
    owed(facts) {
      return Object.entries(SAID).flatMap(([name, slots]) => {
        const so = slots[list.get(name)?.slot] ?? null;
        return Object.values(slots).filter((words) => facts.includes(`${name} ${words}.`) !== (words === so)).map((words) => `${name} ${words === so ? words : words.replace('is ', 'is not ')}.`);
      });
    },
    /** That place starts over, or all of them without one. A photo stays where it was left. */
    reset(place = null) {
      for (const [name, { on }] of [...list]) if ((place === null || on === place) && !PHOTO_NAMES.includes(name)) put(name, null);
    },
    /** As `state.lies` has it: name → entry. The same object until something changes. */
    look: () => (shown ??= Object.fromEntries(list)),
    save: () => Object.fromEntries(list),
  };
}
