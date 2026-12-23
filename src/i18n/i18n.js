import { STRINGS } from './strings.js';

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
    /** A date in words; `options` as for toLocaleDateString. In French the first of a month is "1er", which the browser does not know. */
    date(date, options) {
      const text = date.toLocaleDateString(i18n.lang, options);
      return i18n.lang === 'fr' ? text.replace(/(?<!\S)1(?=\s\p{L})/u, '1er') : text;
    },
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
