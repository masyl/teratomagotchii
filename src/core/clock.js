/**
 * The game's date and time as the picture has them (ARCHITECTURE §4): a reader of the game's own clock (docs/VIEWS.md part 5.1), to the minute. There is
 * no other: whether it runs or stands still is the game's, and setting it asks the game, so that every view shows the same hour.
 */
import { timeSaid } from '../game/read.js';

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

const isTime = (value) => value instanceof Date && !Number.isNaN(value.getTime());
const dateOf = ({ date, hour, minute }) => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day, hour, minute);
};

export function createClock(game) {
  const { link, events } = game;
  const clock = {
    periods: PERIODS,
    /** A Date of its own: changing it changes nothing here. */
    now: () => dateOf(link.state.time),
    /** Asks the game for it: a plain fact, whatever story is loaded. A terminal answers a little later. */
    set(date) {
      if (!isTime(date)) throw new Error(`clock: not a date: ${date}`);
      game.say?.flush(); // what was done until now was done before it
      link.control('set', timeSaid(date));
    },
    /** The same day at another time. */
    setTime(hours, minutes = 0) {
      const date = clock.now();
      date.setHours(hours, minutes, 0, 0);
      clock.set(date);
    },
    period: () => link.state.time.period,
    /** Whether it shows the device's own time, and runs with it. */
    get isDevice() {
      return link.state.time.device;
    },
    /** Back to the device's date and time. */
    reset: () => clock.set(new Date()),
  };

  let said = clock.now().getTime();
  link.on(({ sentence }) => {
    const now = clock.now();
    if (now.getTime() === said) return;
    said = now.getTime();
    events.emit('clock', { now, period: clock.period(), set: sentence !== 'pulse' });
  });
  return clock;
}
