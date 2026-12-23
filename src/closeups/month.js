/** The month page of the wall calendar (ARCHITECTURE §10.2): what is on it for a date. Shared by the calendar in the room and its close-up. */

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

/**
 * Six weeks from a Sunday on, always with days of the month before and of the one after: a tap on one of those turns the page.
 * → { cells: [{ id, day, own, past, today, circled }] }: own: of this month; past: before `date`; circled: a name, or null
 */
export function monthPage(date) {
  const [year, month] = [date.getFullYear(), date.getMonth()];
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

/** The game's date becomes that day; the time of day stays. */
export function goToDay(clock, id) {
  const [y, m, d] = id.split('-').map(Number);
  const now = clock.now();
  now.setFullYear(y, m - 1, d);
  clock.set(now);
}

/** The molar on the picture over the page: # tooth, + its shade, o eye, m mouth, c a hole. */
const TOOTH = [
  '..####....####..', '.######..#####+.', '#############c++', '############cc++', '##############++', '###oo#####oo##++', '###oo#####oo##++', '##############++',
  '###m#######m##++', '.###mmmmmmm##++.', '.#####mmm####++.', '.############++.', '..##########++..', '..#####..###++..', '..####....##++..', '..###......#++..', '...##......#+...',
];
export const TOOTH_SIZE = [16, 17];
const TOOTH_COLORS = { '#': '#f4ecd8', '+': '#c9b99a', o: '#2c2022', m: '#8c3f4b', c: '#5b4238' };
export function drawTooth(put, x, y, scale) {
  TOOTH.forEach((row, j) => [...row].forEach((c, i) => TOOTH_COLORS[c] && put(x + i * scale, y + j * scale, TOOTH_COLORS[c], scale, scale)));
}
