/**
 * The game's date and time (ARCHITECTURE §4). It runs at real speed from the device's clock: what is kept is only how far
 * it is from it, so it also goes on while the game is closed. Until the player sets it, it is the device's own time.
 */

/** The periods of a day, in order: from which hour each begins, and the time a jump to it sets. The night goes on over midnight. */
export const PERIODS = [
  { id: 'dawn', from: 5, at: [6, 10] },
  { id: 'morning', from: 7, at: [9, 0] },
  { id: 'noon', from: 11, at: [12, 0] },
  { id: 'afternoon', from: 14, at: [15, 30] },
  { id: 'dusk', from: 17, at: [18, 0] },
  { id: 'evening', from: 19, at: [20, 30] },
  { id: 'night', from: 22, at: [23, 0] },
];

const periodAt = (hours) => PERIODS.findLast(({ from }) => hours >= from)?.id ?? 'night';
const isTime = (value) => value instanceof Date && !Number.isNaN(value.getTime());

export function createClock({ settings, events, store }) {
  /** ms ahead of the device's clock. */
  let ahead = 0;
  /** What is saved: the address (`clock=…`) overrules it until the clock is set, and is not saved. */
  let kept = 0;
  /** While it stands still (`hold`): the time it shows, ms, and the one that is saved; else null. */
  let held = null;
  let keptHeld = null;
  let said = '';

  const minute = () => Math.floor(clock.now().getTime() / 60000);
  function tell(set) {
    said = minute();
    events.emit('clock', { now: clock.now(), period: clock.period(), set });
  }
  function move(ms) {
    ahead = kept = ms;
    if (held !== null) held = keptHeld = Date.now() + ms;
    tell(true);
  }

  const clock = {
    periods: PERIODS,
    /** A Date of its own: changing it changes nothing here. */
    now: () => new Date(held ?? Date.now() + ahead),
    set(date) {
      if (!isTime(date)) throw new Error(`clock: not a date: ${date}`);
      move(date.getTime() - Date.now());
    },
    /** The same day at another time. */
    setTime(hours, minutes = 0) {
      const date = clock.now();
      date.setHours(hours, minutes, 0, 0);
      clock.set(date);
    },
    period: () => periodAt(clock.now().getHours()),
    /** Whether it shows the device's own time. */
    get isDevice() {
      return held === null && ahead === 0;
    },
    /** Has it stand still at the time it shows, or run again from there. It can still be set. */
    hold(on) {
      const device = Date.now();
      if (on && held === null) {
        held = device + ahead;
        keptHeld ??= device + kept;
      } else if (!on && (held !== null || keptHeld !== null)) {
        if (held !== null) ahead = held - device;
        if (keptHeld !== null) kept = keptHeld - device;
        held = keptHeld = null;
      }
    },
    /** Back to the device's date and time. */
    reset: () => move(0),
    /** Each frame: says when a new minute began. */
    update() {
      if (minute() !== said) tell(false);
    },
  };

  store.register('clock', {
    version: 1,
    save: () => (keptHeld === null ? { ahead: kept } : { ahead: kept, held: keptHeld }),
    load({ ahead: ms, held: at = null }) {
      if (!isTime(new Date(Date.now() + ms))) throw new Error('clock: not a number of ms');
      if (at !== null && !(typeof at === 'number' && isTime(new Date(at)))) throw new Error('clock: not a time to stand still at');
      kept = ms;
      keptHeld = at;
      if (!asked) [ahead, held] = [ms, at];
    },
  });
  const asked = settings.get('clock');
  if (asked) ahead = asked.getTime() - Date.now();
  said = minute();
  return clock;
}
