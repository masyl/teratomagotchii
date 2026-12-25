/**
 * How much of the picture the machine can draw in time (docs/BODY.md 7.5), from the time between two frames alone. Pure: no clock, no DOM.
 * Too slow: fewer spots, a step at a time, made as large as the screen at the end; with the fewest still too slow: the next level. In time for long enough: a step
 * back up, and after much longer a level, later each time that it was too much.
 */
export const FINE = [1, 0.84, 0.7, 0.58, 0.48];
/** ms between two frames, the middle of so many: over `slow` it is too much; under `good` there may be room. */
const SLOW = 20;
const GOOD = 17.6;
const MANY = 30;
/** So many times `MANY` in time before it is tried with more; twice as many after each time that it did not hold. */
const PATIENT = 2;
/** So many times `MANY` in time with all its spots before the level above is tried, some ten seconds; four times as many after each time that it did not hold. */
const CLIMB = 20;
const LONGEST = CLIMB * 4 ** 3;
/** So long it has to hold there, and what went wrong before is forgotten. */
const HOLDS = 120;
/** Pictures at the start, while the page still has other things to do, that say nothing. */
const FIRST = 40;

/** levels: from the most to the least, those that it may use. at: the place in them that it begins with. → { fine, level, isPoor, frame(ms, away, mayClimb) → whether something changed } */
export function createPace(levels, at = 0) {
  let [step, level, patience, good, warm] = [0, at, PATIENT, 0, 6 - FIRST];
  let raised = false;
  let climb = CLIMB;
  /** Since it went a level up, in times `MANY`; null: it did not, or it held. */
  let since = null;
  let zoom = 1;
  const last = [];
  const pace = {
    get fine() { return FINE[step]; },
    get level() { return levels[level]; },
    /** The least of all, and still under twenty frames a second. */
    isPoor: false,
    /** The middle of the last ones, ms. */
    ms: 0,
    /** So many times `MANY` in time with all its spots, one after the other. */
    get steady() { return step === 0 ? good : 0; },
    /** away: how near the camera is, 1 … 0.12. Near, there is more to work out in every spot. mayClimb: nothing moves that would jerk when the level above is made. */
    frame(ms, away = 1, mayClimb = true) {
      // The page was away, or something was being made.
      if (ms > 400 || warm < 6) {
        warm = ms > 400 ? 0 : warm + 1;
        last.length = 0;
        return false;
      }
      // It is another picture now: what held then says nothing.
      if (away > zoom * 1.4 || away < zoom / 1.4) {
        if (away > zoom) patience = PATIENT;
        zoom = away;
      }
      last.push(ms);
      if (last.length < MANY) return false;
      const middle = last.sort((a, b) => a - b)[MANY >> 1];
      last.length = 0;
      pace.ms = middle;
      if (since !== null && ++since > HOLDS) [since, climb] = [null, CLIMB];
      if (middle > SLOW) {
        good = 0;
        if (raised) patience = Math.min(240, patience * 2);
        raised = false;
        if (step < FINE.length - 1) step += middle > 2 * SLOW && step < FINE.length - 2 ? 2 : 1;
        else if (level < levels.length - 1) {
          level++;
          step = 1;
          if (since !== null) climb = Math.min(LONGEST, climb * 4);
          since = null;
        } else {
          pace.isPoor = middle > 50;
          return pace.isPoor;
        }
        warm = 0;
        return true;
      }
      good = middle < GOOD ? good + 1 : 0;
      if (good >= 6) raised = false;
      if (step === 0) {
        if (!level || good < climb || !mayClimb) return false;
        level--;
        // Not with everything at once.
        step = 1;
        since = 0;
      } else {
        if (good < patience) return false;
        step--;
      }
      good = 0;
      raised = true;
      warm = 0;
      return true;
    },
  };
  return pace;
}
