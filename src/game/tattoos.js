/**
 * The folder of water tattoos (docs/TATTOOS.md part 4), a part of the game that every view shares: which designs one has, and how many of each. Six different
 * ones in a new game, and a pack of three different ones for each day of the game that had none yet. And those that are on Gotchii: put on, dulled by water, and
 * taken off in flakes by washing (part 6). Pure: no DOM.
 */

import { RADIUS, along, angle, dirOf, frameAt, unit } from '../body/globe.js';

/** The 24 designs, page by page, in the order of the pockets. Their drawings: src/tattoos/. */
export const PAGES = {
  beasts: ['snail', 'bat', 'goldfish', 'trex', 'cat', 'beetle'],
  space: ['planet', 'rocket', 'moon', 'comet', 'saucer', 'robot'],
  tough: ['anchor', 'heart', 'skull', 'die', 'lightning', 'dagger'],
  sweet: ['tooth', 'eyeball', 'strawberry', 'mushroom', 'rainbow', 'ghost'],
};
export const DESIGNS = Object.values(PAGES).flat();
export const FIRST = 6;
export const PACK = 3;
/** So many are on him at most. */
export const MOST = 24;
/** What is left of one, over its square: so many spots across and down, row by row from its top left, each a digit 0 (gone) … f (whole). */
export const SPOTS = 16;
/** With fewer spots than this that still hold there is nothing of it any more. */
const FEW = 8;
const holds = ({ left }) => (left.match(/[3-9a-f]/g) ?? []).length >= FEW;
const WHOLE = 'f'.repeat(SPOTS * SPOTS);
/** Half as wide as it is, cm. */
export const SIZE = 1.8;
/** What one washing takes of a spot, of 15: at least so much, and up to so many less one more. Three or four of them take one off. */
const WASHED = [3, 4];
/** Where the sponge was it takes so many times as much; so far from it, cm, all of that and nothing more. */
const RUBBED = 1.8;
const WIDE = [1.6, 3.2];
/** How much duller a soaking makes it, and a day on him. */
const SOAKED = 0.25;
const AGED = 0.12;

/** saved: what save() gave, or null for a new folder; date: the game's day ("2026-12-24"); random() → 0..1 */
export function createTattoos({ saved = null, date, random = Math.random }) {
  const have = {};
  /** The days that had their pack. */
  let days = [];
  /** What came since the folder was last looked at, with doubles. */
  let fresh = [];
  /** Those on him, the first one lowest: { id, kind: 'tattoo', design, at: [az, el], turn, size, wear, left }. */
  let on = [];
  let count = 0;

  function draw(many) {
    const left = [...DESIGNS];
    const drawn = Array.from({ length: many }, () => left.splice(Math.min(left.length - 1, Math.floor(random() * left.length)), 1)[0]);
    for (const id of drawn) have[id] = (have[id] ?? 0) + 1;
    fresh.push(...drawn);
  }

  if (saved) {
    for (const id of DESIGNS) if (Number.isInteger(saved.have?.[id]) && saved.have[id] > 0) have[id] = saved.have[id];
    days = (saved.days ?? []).filter((day) => typeof day === 'string');
    fresh = (saved.fresh ?? []).filter((id) => have[id]);
    on = (saved.on ?? []).map(tidy).filter(Boolean).slice(-MOST);
    count = Math.max(0, ...on.map(({ id }) => Number(id.slice(1))));
  } else {
    draw(FIRST);
    fresh = [];
    days = [date];
  }

  /** What was given or saved, as it is kept; null when it is none. */
  function tidy({ id = null, design, at, turn = 0, size = SIZE, wear = 0, left = WHOLE } = {}) {
    if (!DESIGNS.includes(design) || !Array.isArray(at) || at.length !== 2 || ![...at, turn, size, wear].every(Number.isFinite)) return null;
    if (typeof left !== 'string' || !/^[0-9a-f]+$/.test(left) || left.length !== WHOLE.length) return null;
    const round = (v) => Math.round(v * 100) / 100;
    return {
      id: /^t\d+$/.test(id ?? '') ? id : `t${++count}`, kind: 'tattoo', design, at: [round(at[0]), round(Math.min(90, Math.max(-90, at[1])))],
      turn: round(((turn % 360) + 360) % 360), size: round(Math.min(3, Math.max(0.5, size))), wear: round(Math.min(1, Math.max(0, wear))), left,
    };
  }
  /** Others would hold the same object: every change makes a new one. */
  const each = (change) => (on = on.map(change).filter(holds));

  return {
    /** A pack, when this day had none: once for each day, also when the calendar is turned back and forth. → whether one came */
    day(now) {
      if (days.includes(now)) return false;
      days.push(now);
      draw(PACK);
      each((one) => ({ ...one, wear: Math.min(1, one.wear + AGED) }));
      return true;
    },
    /** The folder was looked at: nothing in it is new any more. */
    seen() {
      fresh = [];
    },
    /** given: { design, at, turn, size, left }: it goes out of the folder and onto him → null, or why not */
    put(given) {
      if (!have[given?.design]) return 'there is no such tattoo in the folder';
      if (on.length >= MOST) return 'there is no room left on him';
      const one = tidy({ ...given, id: null, wear: 0 });
      if (!one) return 'it is not said where it goes';
      have[one.design] -= 1;
      if (!have[one.design]) delete have[one.design];
      fresh = fresh.filter((id) => have[id]);
      if (holds(one)) on = [...on, one];
      return null;
    },
    /** He was washed: they come off in flakes. where: the places of the globe that were rubbed, [[az, el], …], or none when nobody knows: then all over. */
    wash(where = []) {
      const rubbed = where.map(dirOf);
      each((one) => {
        const dir = dirOf(one.at);
        const { east, north } = frameAt(dir, one.turn);
        const across = (k) => (((k + 0.5) / SPOTS) * 2 - 1) * (one.size / RADIUS);
        return { ...one, left: [...one.left].map((spot, i) => {
          let much = WASHED[0] + Math.floor(random() * WASHED[1]);
          if (rubbed.length) {
            const here = unit(along(along(dir, east, across(i % SPOTS)), north, -across(Math.floor(i / SPOTS))));
            const cm = Math.min(...rubbed.map((each_) => angle(each_, here))) * RADIUS;
            much = Math.round(much * RUBBED * Math.min(1, Math.max(0, (WIDE[1] - cm) / (WIDE[1] - WIDE[0]))));
          }
          return Math.max(0, parseInt(spot, 16) - much).toString(16);
        }).join('') };
      });
    },
    /** Water alone, of 1: it only dulls them. */
    soak: (much) => each((one) => ({ ...one, wear: Math.min(1, Math.round((one.wear + SOAKED * much) * 100) / 100) })),
    /** As `state.tattoos` has it. */
    look: () => ({ have: { ...have }, fresh: [...fresh], on: [...on] }),
    save: () => ({ have: { ...have }, fresh: [...fresh], days: [...days], on: [...on] }),
  };
}
