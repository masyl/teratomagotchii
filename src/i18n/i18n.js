import { STRINGS } from './strings.js';

/** A date in words; `options` as for toLocaleDateString. In French the first of a month is "1er", which the browser does not know. */
export function dateIn(lang, date, options) {
  const text = date.toLocaleDateString(lang, options);
  return lang === 'fr' ? text.replace(/(?<!\S)1(?=\s\p{L})/u, '1er') : text;
}

/** Text by key in the current language. `t` of a missing key returns the key and warns once. */
export function createI18n({ settings, events }) {
  const langs = Object.keys(STRINGS);
  const warned = new Set();
  const stored = settings.get('lang');
  const i18n = {
    langs,
    lang: langs.includes(stored) ? stored : langs[0],
    t(key, vars = {}) {
      const text = STRINGS[i18n.lang][key];
      if (text === undefined) {
        if (!warned.has(key)) console.warn(`[ttg] no text for "${key}"`);
        warned.add(key);
        return key;
      }
      return text.replace(/\{(\w+)\}/g, (all, name) => vars[name] ?? all);
    },
    date: (date, options) => dateIn(i18n.lang, date, options),
    setLang(lang) {
      if (!langs.includes(lang) || lang === i18n.lang) return;
      i18n.lang = lang;
      document.documentElement.lang = lang;
      settings.set('lang', lang);
      events.emit('lang', { lang });
    },
  };
  document.documentElement.lang = i18n.lang;
  return i18n;
}
