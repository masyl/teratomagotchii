/**
 * What the calendar on the wall says, in words (docs/STORY.md rule 20): the day it is, and the day that is circled. The code gives the names, in the
 * player's language; what is told with them is written in the text (world/walls.story). The circled days are those of core/month.js.
 *
 *   Today is Circled.
 *   Today, Circled Day (today when it is circled, else the next one) and Circled Word (what is written there) each have a Text
 */
import { circledFrom, dateOf, idOf } from '../core/month.js';
import { dateIn } from '../i18n/i18n.js';
import { STRINGS } from '../i18n/strings.js';

const LONG = { weekday: 'long', day: 'numeric', month: 'long' };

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
      page = { id, lang, isCircled: idOf(next.date) === id, today: dateIn(lang, today, LONG), day: dateIn(lang, next.date, LONG), word: STRINGS[lang][`calendar.${next.circled}`] };
    }
    return page[what];
  };
  engine.bind('Today is Circled', { read: read('isCircled') });
  engine.bind('Today has Text', { read: read('today') });
  engine.bind('Circled Day has Text', { read: read('day') });
  engine.bind('Circled Word has Text', { read: read('word') });
}
