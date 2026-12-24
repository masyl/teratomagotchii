import { clamp } from '../util/math.js';

/**
 * Gotchii's five numbers in the picture (docs/VIEWS.md part 5.3): hunger, dirt, tangle, fatigue and wet, 0..1. How he is, the game says; what shows here is
 * that, and what it does not know of yet:
 *
 *   shown = what the game has + the sum + what the hand is in the middle of − what time still has to show, eased where it jumps
 *
 * The sum is the one place where the package changes him itself: whatever does something to him that the text does not have (the comb, the scissors, the markers, wind, a
 * lullaby) goes through `owe`, and `owes` gives it to be reported. No DOM, no three.js.
 */

const NAMES = ['hunger', 'dirt', 'tangle', 'fatigue', 'wet'];
const zeros = () => Object.fromEntries(NAMES.map((name) => [name, 0]));

/** isFast(): nothing is animated; least(): his dirt cannot be rubbed below this (the ink that is still on him). */
export function createLedger({ isFast = () => false, least = () => 0 } = {}) {
  const now = zeros();
  const had = zeros();
  const owed = zeros();
  let ahead = zeros();
  /** What went by in the game and shows over so many seconds more. */
  const due = { seconds: 0, changes: zeros() };
  /** Where it was when it would have jumped, and how much of the way is left, s. */
  const slip = { left: 0, seconds: 1, from: zeros() };

  /** What it comes to, without what is only late. */
  function goal(name) {
    const so = clamp(had[name] + owed[name]);
    const to = clamp(so + ahead[name]);
    return name === 'dirt' ? Math.max(to, Math.min(so, least())) : to;
  }
  const shownOf = (name) => clamp(goal(name) - due.changes[name]);
  function draw() {
    const part = slip.left / slip.seconds;
    for (const name of NAMES) now[name] = clamp(shownOf(name) + slip.from[name] * part);
  }
  /** Adds to the sum, as far as there is room → what was added. */
  function add(name, by) {
    const so = had[name] + owed[name];
    const floor = name === 'dirt' ? Math.min(so, least()) : 0;
    const much = clamp(so + by, floor) - so;
    owed[name] += much;
    return much;
  }
  function pass(dt) {
    const seconds = Math.min(dt, due.seconds);
    const rest = due.seconds > seconds ? 1 - seconds / due.seconds : 0;
    due.seconds -= seconds;
    for (const name of NAMES) due.changes[name] *= rest;
    return seconds;
  }

  return {
    /** What shows now. */
    now,
    /**
     * What the game says of him: { hunger, …, wet }, any of them. ahead: what the hand is in the middle of, as `ahead` takes it; owe: what goes into the sum with it;
     * isWashed: the ink that is left on him keeps its dirt. Where the picture was elsewhere it gets there in `over` seconds.
     */
    show(facts, { ahead: next = {}, owe = {}, isWashed = false, over = 0.3 } = {}) {
      const before = { ...now };
      Object.assign(had, facts);
      ahead = { ...zeros(), ...next };
      for (const [name, by] of Object.entries(owe)) add(name, by);
      if (isWashed) add('dirt', Math.max(0, least() - had.dirt - owed.dirt));
      Object.assign(slip, { left: isFast() ? 0 : over, seconds: over || 1 });
      for (const name of NAMES) slip.from[name] = before[name] - shownOf(name);
      draw();
    },
    /** What the hand is in the middle of, and is no deed yet: { dirt: −0.1, wet: 0.1 }. */
    ahead(next) {
      ahead = { ...zeros(), ...next };
      draw();
    },
    /** So many seconds went by in the game, and he is so after them: it shows over as many here. slower: how much of a tangle his hair gets, 0..1 of what the text says. */
    live(seconds, facts, { slower = 1 } = {}) {
      pass(due.seconds);
      for (const name of NAMES) {
        due.changes[name] = facts[name] - had[name];
        had[name] = facts[name];
      }
      if (due.changes.tangle > 0) due.changes.tangle += add('tangle', due.changes.tangle * (slower - 1));
      due.seconds = seconds;
      draw();
    },
    /** Something here changes one of them, by so much → by how much it did. */
    owe(name, by) {
      const much = add(name, by);
      draw();
      return much;
    },
    /** What of the sum is to be reported, from 0.01 on: { dirt: 0.03 }. It is the game's from then on. */
    owes() {
      const all = {};
      for (const name of NAMES) {
        const much = Math.trunc(owed[name] * 100 + Math.sign(owed[name]) * 1e-6) / 100;
        if (!much) continue;
        all[name] = much;
        owed[name] -= much;
        had[name] += much;
      }
      return all;
    },
    /** So it is, at once: for the debug panel, a reset and the checks → what was set, as the game can have it. */
    set(numbers) {
      const all = {};
      for (const name of NAMES) {
        if (numbers[name] === undefined) continue;
        all[name] = had[name] = Math.round(clamp(numbers[name]) * 100) / 100;
        owed[name] = ahead[name] = due.changes[name] = slip.from[name] = 0;
      }
      draw();
      return all;
    },
    /** `dt` seconds of the picture → how many of those that went by in the game it showed. */
    update(dt) {
      slip.left = Math.max(0, slip.left - dt);
      const seconds = pass(isFast() ? due.seconds : dt);
      draw();
      return seconds;
    },
  };
}
