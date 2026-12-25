/**
 * How much of the picture the machine can draw in time (docs/BODY.md 7.5), from the time between two frames alone. Pure: no clock, no DOM.
 * Too slow: fewer spots, a step at a time, made as large as the screen at the end; with the fewest still too slow: the next level. In time for long enough: a step
 * back up, later each time that it was too much. Of a level it only goes down.
 */
export const FINE = [1, 0.84, 0.7, 0.58, 0.48];
/** ms between two frames, the middle of so many: over `slow` it is too much; under `good` there may be room. */
const SLOW = 20;
const GOOD = 17.6;
const MANY = 30;
/** So many times `MANY` in time before it is tried with more; twice as many after each time that it did not hold. */
const PATIENT = 2;
/** Pictures at the start, while the page still has other things to do, that say nothing. */
const FIRST = 40;

/** levels: from the most to the least, those that it may use. → { fine, level, isPoor, frame(ms, away) → whether something changed } */
export function createPace(levels) {
  let [step, level, patience, good, warm] = [0, 0, PATIENT, 0, 6 - FIRST];
  let raised = false;
  let zoom = 1;
  const last = [];
  const pace = {
    get fine() { return FINE[step]; },
    get level() { return levels[level]; },
    /** The least of all, and still under twenty frames a second. */
    isPoor: false,
    /** The middle of the last ones, ms. */
    ms: 0,
    /** away: how near the camera is, 1 … 0.12. Near, there is more to work out in every spot. */
    frame(ms, away = 1) {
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
      if (middle > SLOW) {
        good = 0;
        if (raised) patience = Math.min(240, patience * 2);
        raised = false;
        if (step < FINE.length - 1) step += middle > 2 * SLOW && step < FINE.length - 2 ? 2 : 1;
        else if (level < levels.length - 1) {
          level++;
          step = 1;
        } else {
          pace.isPoor = middle > 50;
          return pace.isPoor;
        }
        warm = 0;
        return true;
      }
      good = middle < GOOD ? good + 1 : 0;
      if (good >= 6) raised = false;
      if (good < patience || step === 0) return false;
      good = 0;
      step--;
      raised = true;
      warm = 0;
      return true;
    },
  };
  return pace;
}
