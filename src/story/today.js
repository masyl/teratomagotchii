/**
 * What the calendar on the wall says, in words (docs/STORY.md rule 20): the day it is, and the day that is circled. The code gives the names, in the
 * player's language; what is told with them is written in the text (world/walls.story). The circled days are those of core/month.js.
 *
 *   Today is Circled.
 *   Today, Circled Day (today when it is circled, else the next one) and Circled Word (what is written there) each have a Text
 */
import { circledFrom, COLUMNS, dateOf, idOf, monthPage, turnTo } from '../core/month.js';
import { dateIn } from '../i18n/i18n.js';
import { STRINGS } from '../i18n/strings.js';

const LONG = { weekday: 'long', day: 'numeric', month: 'long' };
/** A day in words, as in the middle of a sentence: "Friday, December 25". */
export const dayIn = (lang, id) => dateIn(lang, dateOf(id), LONG);
/** The first circled day after one, 'YYYY-MM-DD'. */
export function nextCircled(id) {
  const after = dateOf(id);
  after.setDate(after.getDate() + 1);
  return idOf(circledFrom(after).date);
}

/**
 * The page of a month in words, for every view that shows it in its own way: date: the game's day, 'YYYY-MM-DD' (`state.time.date`); lang: `state.lang`;
 * month: any day of the month to show, the game's own by default.
 * → { title: "December 2026", weekdays: seven initials, before, after: { id, title, month: "January" } of the months beside it (`id` is what to ask for),
 *     cells: those of `monthPage`, each with word (what is written on it, or null), text (the day in words) and sentence (what Toma does to choose it) }
 */
export function monthIn(lang, date, month = date) {
  const shown = dateOf(month);
  const name = (at) => dateIn(lang, at, { month: 'long', year: 'numeric' });
  const beside = (way) => {
    const at = new Date(shown.getFullYear(), shown.getMonth() + way, 1, 12);
    return { id: idOf(at), title: name(at), month: dateIn(lang, at, { month: 'long' }) };
  };
  const cells = monthPage(dateOf(date), shown).cells.map((cell) => ({ ...cell, word: cell.circled && STRINGS[lang][`calendar.${cell.circled}`], text: dayIn(lang, cell.id), sentence: turnTo(cell.id) }));
  const weekdays = cells.slice(0, COLUMNS).map(({ id }) => dateIn(lang, dateOf(id), { weekday: 'narrow' }));
  return { title: name(shown), weekdays, before: beside(-1), after: beside(1), cells };
}

/** engine: whose Clock it goes by; language: () => 'en' or 'fr'. */
export function bindToday(engine, language) {
  // Asked for at every turn of the engine, and a date in words is slow to make: made once for a day and a language.
  let page = {};
  const read = (what) => (now) => {
    const id = now.value('Clock', 'Date');
    if (!id) return undefined;
    const lang = language();
    if (page.id !== id || page.lang !== lang) {
      const today = dateOf(id);
      const next = circledFrom(today);
      page = { id, lang, isCircled: idOf(next.date) === id, today: dayIn(lang, id), day: dayIn(lang, idOf(next.date)), word: STRINGS[lang][`calendar.${next.circled}`] };
    }
    return page[what];
  };
  engine.bind('Today is Circled', { read: read('isCircled') });
  engine.bind('Today has Text', { read: read('today') });
  engine.bind('Circled Day has Text', { read: read('day') });
  engine.bind('Circled Word has Text', { read: read('word') });
}
