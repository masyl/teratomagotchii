/*
 * Word timing for the talking hand: when each word of a line is read and how the jaw moves for it.
 * Pure and deterministic (the same text and speed always give the same timeline), so a frame strip
 * can seek to any word and check the beak and the highlighted word.
 *
 * At `wpm` words per minute an average word (AVG_SYLLABLES) takes one unit, 60 / wpm seconds; a
 * word's time grows with its syllable-ish count (vowel groups; one per Chinese character, kana or
 * Hangul block; about one per two letters of other scripts; at least one per four letters of a long
 * token such as a URL). Most of it is voiced — one jaw opening per syllable, quick to open and slower
 * to close, only partly closing between syllables of one word — and the mouth is shut for the rest,
 * so words read as separate bites. A token with no letter or digit (an emoji, a lone dash, &) is a
 * short silent beat, the jaw shut. A comma (; : — 、，) adds a short pause after its word, a sentence
 * end (. ! ? … 。！？) a longer one. Every duration is a multiple of the unit, so a timeline at
 * another speed is this one scaled in time.
 *
 * Words: runs of non-space; a run in a script written without spaces (Chinese, Japanese, Thai, Lao,
 * Khmer, Burmese) is split into its words by Intl.Segmenter, each keeping the punctuation after it.
 */

/** Reading speed range and default (settings.talkWpm), words per minute. */
export const WPM = { min: 80, max: 320, default: 160 };

/** Syllables in an average word: a word of that many takes one unit. */
const AVG_SYLLABLES = 1.45;
/** A word's time in units: a fixed part plus a part per syllable. */
const WORD_BASE = 0.45;
/** Pauses after a word (units). */
const PAUSE = { comma: 0.6, stop: 1.15 };
/** A token with nothing to say (no letter or digit): a silent beat this long (units). */
const SYMBOL_BEAT = 0.35;
/** Syllables of a word counted by its vowel groups, at most; and of any word, at most. */
const MAX_VOWEL_SYLLABLES = 6;
const MAX_SYLLABLES = 16;
/** A token longer than LONG letters counts at least one syllable per LETTERS_PER_SYLLABLE of them. */
const LONG = 12;
const LETTERS_PER_SYLLABLE = 4;
/** Share of a word's time the jaw moves; the rest the mouth is shut. */
const VOICED = 0.84;
/** Share of a syllable spent opening (the rest closing). */
const ATTACK = 0.34;
/** Between two syllables of one word the jaw closes only to this share of the smaller opening. */
const FLOOR = 0.3;
const VOWELS = 'aeiouyàâäæéèêëîïôöœùûüÿ';
const VOWEL_GROUPS = new RegExp(`[${VOWELS}]+`, 'g');
/** Cyrillic and Greek vowels: their words count vowel groups too. */
const CYRILLIC_GREEK_VOWELS = /[аеёиоуыэюяіїєαάεέηήιίϊΐοόυύϋΰωώ]+/g;
const CYRILLIC_GREEK = /[\p{Script=Cyrillic}\p{Script=Greek}]/u;
const LATIN = /[a-z0-9àâäæçéèêëîïôöœùûüÿñ]/;
/** One syllable each: Chinese characters, kana (morae), Hangul syllable blocks. */
const SYLLABIC = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
/** Scripts written without spaces between words. */
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
/** Opening per vowel: open vowels widest, close vowels least (Latin, Cyrillic, Greek). */
const VOWEL_OPEN = {
  a: 1, o: 1, à: 1, â: 1, ä: 1, ô: 1, ö: 1, æ: 1, œ: 0.95, e: 0.86, é: 0.86, è: 0.88, ê: 0.88, ë: 0.86, u: 0.82, ù: 0.82, û: 0.82, ü: 0.8, i: 0.72, î: 0.72, ï: 0.72, y: 0.74, ÿ: 0.74,
  а: 1, о: 1, я: 1, ё: 1, е: 0.86, э: 0.86, є: 0.86, у: 0.82, ю: 0.82, и: 0.72, ы: 0.72, і: 0.72, ї: 0.72,
  α: 1, ά: 1, ο: 1, ό: 1, ω: 1, ώ: 1, ε: 0.86, έ: 0.86, η: 0.86, ή: 0.86, υ: 0.82, ύ: 0.82, ϋ: 0.82, ΰ: 0.82, ι: 0.72, ί: 0.72, ϊ: 0.72, ΐ: 0.72,
};
/** Closing quotes and brackets that may follow a word's last punctuation. */
const CLOSERS = '["\'”’»)\\]」』）】]*$';
const SENTENCE_END = new RegExp(`[.!?…。！？]${CLOSERS}`);
const CLAUSE_END = new RegExp(`[,;:—–、，；：]${CLOSERS}`);
/** A lone dash between words is a clause pause. */
const DASH = /^[-‐‑‒–—―]+$/;
/** Words of a run written without spaces (null without Intl.Segmenter). */
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** A small deterministic hash of i into [0, 1). */
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const easeOut = (u) => 1 - (1 - u) * (1 - u);
const smooth = (u) => u * u * (3 - 2 * u);

/**
 * The words of a line as the bubble shows them, with their character offsets: runs of non-space,
 * a run written without spaces split into its words (see the header), punctuation kept on its word.
 */
export function splitWords(text) {
  const words = [];
  for (const m of String(text).matchAll(/\S+/g)) {
    if (UNSPACED.test(m[0])) words.push(...splitRun(m[0], m.index));
    else words.push({ text: m[0], index: m.index });
  }
  return words;
}

/**
 * The words of a run with no spaces in it (at `offset` in the line), each with the punctuation after
 * it, the run's leading punctuation on its first word. Without a segmenter: one per Chinese character
 * or kana, other text kept with the one before.
 */
function splitRun(run, offset) {
  const parts = segmenter
    ? [...segmenter.segment(run)].map(({ segment, index, isWordLike }) => ({ segment, index, word: isWordLike }))
    : [...run.matchAll(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu)].map((p) => ({ segment: p[0], index: p.index, word: /[\p{L}\p{N}]/u.test(p[0]) }));
  const words = [];
  let lead = null;
  for (const { segment, index, word } of parts) {
    const last = words[words.length - 1];
    if (word) {
      words.push(lead ? { text: lead.text + segment, index: lead.index } : { text: segment, index: offset + index });
      lead = null;
    } else if (last) last.text += segment;
    else if (lead) lead.text += segment;
    else lead = { text: segment, index: offset + index };
  }
  if (lead) words.push(lead);
  return words;
}

/**
 * A word's syllable-ish count (see the header) and the vowels of its syllables as far as known (each
 * sets how wide the jaw opens; 'e' past them). Count 0: no letter or digit, nothing to say.
 */
function syllableParts(word) {
  const lower = word.toLowerCase();
  const letters = lower.match(/[\p{L}\p{N}]/gu) ?? [];
  if (!letters.length) return { count: 0, vowels: [] };
  let vowels = [];
  const latin = lower.replace(/[^a-z0-9àâäæçéèêëîïôöœùûüÿñ]/g, '');
  if (/^\d+$/.test(latin)) vowels = Array.from({ length: Math.min(4, latin.length) }, () => 'e');
  else if (latin) {
    vowels = latin.match(VOWEL_GROUPS) ?? [];
    if (vowels.length > 1) {
      // Silent endings: "made", "takes", "moved" (but not "table", "boxes", "matches", "wanted").
      const silentE = /[^aeiouy]e$/.test(latin) && !/[^aeiouy]le$/.test(latin);
      const silentEs = /[^aeiouyszxcg]es$/.test(latin) && !/(ch|sh)es$/.test(latin);
      const silentEd = /[^aeiouytd]ed$/.test(latin);
      if (silentE || silentEs || silentEd) vowels.pop();
    }
    if (!vowels.length) vowels = ['e'];
  }
  vowels.push(...(lower.match(CYRILLIC_GREEK_VOWELS) ?? []));
  let syllabic = 0;
  let other = 0;
  for (const c of letters) {
    if (SYLLABIC.test(c)) syllabic++;
    else if (!LATIN.test(c) && !CYRILLIC_GREEK.test(c)) other++;
  }
  let count = Math.min(MAX_VOWEL_SYLLABLES, vowels.length) + syllabic + Math.ceil(other / 2);
  if (letters.length > LONG) count = Math.max(count, Math.ceil(letters.length / LETTERS_PER_SYLLABLE));
  return { count: clamp(count, 1, MAX_SYLLABLES), vowels };
}

/** Syllable-ish count of a word (see the header): 1–16, 0 with no letter or digit. */
export function syllables(word) {
  return syllableParts(word).count;
}

/**
 * The timeline of `text` at `wpm`: { words, duration, unit, open(t), wordAt(t) }, times in seconds
 * from the reading's start. Each word: { text, index (character offset), start, voiceEnd, end
 * (where the next word starts; the line's end for the last), peak (the first opening's top; its
 * start for a silent one), syllables: [{ start, end, peak (0–1.15) }] (none for a silent one) }.
 */
export function buildTimeline(text, { wpm = WPM.default } = {}) {
  const unit = 60 / clamp(Number(wpm) || WPM.default, WPM.min, WPM.max);
  const words = [];
  let t = 0;
  let time = 0;
  splitWords(text).forEach((word, w) => {
    // n 0 (an emoji, a lone dash…): a silent beat, the jaw shut.
    const { count: n, vowels: groups } = syllableParts(word.text);
    time = unit * (n ? WORD_BASE + ((1 - WORD_BASE) * n) / AVG_SYLLABLES : SYMBOL_BEAT);
    const voiced = n ? time * VOICED : 0;
    const letters = word.text.replace(/[^\p{L}\p{N}]/gu, '');
    let emphasis = 1;
    if (/!["'”’»)\]]*$/.test(word.text) || (letters.length > 1 && letters === letters.toUpperCase() && /\p{L}/u.test(letters))) emphasis = 1.12;
    if (letters.length <= 2) emphasis *= 0.85;
    const syllableList = [];
    for (let k = 0; k < n; k++) {
      const vowel = (groups[k] ?? 'e')[0];
      const stress = k === 0 ? 1 : 0.9;
      const variation = 0.94 + 0.12 * hash(w * 7 + k);
      syllableList.push({
        start: t + (k * voiced) / n,
        end: t + ((k + 1) * voiced) / n,
        peak: clamp((VOWEL_OPEN[vowel] ?? 0.86) * stress * emphasis * variation, 0.35, 1.15),
      });
    }
    const pause = SENTENCE_END.test(word.text) ? PAUSE.stop : CLAUSE_END.test(word.text) || DASH.test(word.text) ? PAUSE.comma : 0;
    const first = syllableList[0];
    words.push({
      text: word.text,
      index: word.index,
      start: t,
      voiceEnd: t + voiced,
      end: t + time + pause * unit,
      peak: first ? first.start + ATTACK * (first.end - first.start) : t,
      syllables: syllableList,
    });
    t += time + pause * unit;
  });
  // The line ends when its last word does (no pause after it).
  const last = words[words.length - 1];
  if (last) last.end = last.start + time;
  const duration = last ? last.end : 0;

  /** Index of the word read at t: from its start to the next word's start; −1 outside the line. */
  const wordAt = (time) => {
    if (!(time >= 0) || time >= duration) return -1;
    let lo = 0;
    let hi = words.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (words[mid].start <= time) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };

  /** The jaw at t, 0–1.15: per syllable a quick open and a slower close; shut between words. */
  const open = (time) => {
    const i = wordAt(time);
    if (i < 0) return 0;
    const word = words[i];
    if (time >= word.voiceEnd) return 0;
    const list = word.syllables;
    const k = Math.min(list.length - 1, Math.floor(((time - word.start) / (word.voiceEnd - word.start)) * list.length));
    const s = list[k];
    const from = k > 0 ? FLOOR * Math.min(s.peak, list[k - 1].peak) : 0;
    const to = k < list.length - 1 ? FLOOR * Math.min(s.peak, list[k + 1].peak) : 0;
    const u = clamp((time - s.start) / (s.end - s.start), 0, 1);
    if (u < ATTACK) return from + (s.peak - from) * easeOut(u / ATTACK);
    return to + (s.peak - to) * (1 - smooth((u - ATTACK) / (1 - ATTACK)));
  };

  return { text: String(text), wpm: 60 / unit, unit, words, duration, wordAt, open };
}
