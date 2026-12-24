/**
 * The month page of the wall calendar (ARCHITECTURE §10.2): what is on it for a date. One for every view: the calendar in the room and its close-up,
 * and what the game says of it (src/story/today.js). No picture, no three.js.
 */

/** The circled days, the same in every month, so none after the 28th; more than two apart, for the words to have room. Texts: `calendar.<name>`. */
export const CIRCLED = { 2: 'rent', 6: 'pills', 11: 'mom', 16: 'checkup', 20: 'parcel', 25: 'bath' };
export const COLUMNS = 7;
const CELLS = 6 * COLUMNS;

const two = (n) => String(n).padStart(2, '0');
export const idOf = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
/** At noon: no change of the clocks makes another day of it. */
export const dateOf = (id) => {
  const [y, m, d] = id.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

/** Whether a text is a day that there is, 'YYYY-MM-DD'. */
export const isDay = (id) => typeof id === 'string' && /^\d{4}-\d\d-\d\d$/.test(id) && idOf(dateOf(id)) === id;

/** What Toma does with the calendar, as every view says it: the game's date becomes that day (docs/VIEWS.md part 10.2). */
export const turnTo = (id) => `Toma turns Calendar "${id}".`;

/**
 * Six weeks from a Sunday on, always with days of the month before and of the one after: a tap on one of those turns the page. shown: a day of the month
 * that the page is of, when it is not that of `date`.
 * → { cells: [{ id, day, own, past, today, circled }] }: own: of this month; past: before `date`; circled: a name, or null
 */
export function monthPage(date, shown = date) {
  const [year, month] = [shown.getFullYear(), shown.getMonth()];
  const before = new Date(year, month, 1, 12).getDay() || COLUMNS;
  const today = idOf(date);
  return {
    cells: Array.from({ length: CELLS }, (_, i) => {
      const at = new Date(year, month, 1 - before + i, 12);
      const id = idOf(at);
      const own = at.getMonth() === month;
      return { id, day: at.getDate(), own, past: at < dateOf(today), today: id === today, circled: (own && CIRCLED[at.getDate()]) || null };
    }),
  };
}

/** The first circled day from a date on, that day itself included → { date, circled }: at noon, and its name. */
export function circledFrom(date) {
  const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  while (!CIRCLED[at.getDate()]) at.setDate(at.getDate() + 1);
  return { date: at, circled: CIRCLED[at.getDate()] };
}
