/** The box at the bottom of the picture: what is told, three lines at a time, and lists to choose from. Pure: texts in, palette numbers out. */
import { fit, LINE, wrap, write } from './font.js';
import { SIGNS } from './sprites.js';

export const LINES = 3;
const PAD = 8;
/** The height of the box with its three lines. */
export const TELL = PAD * 2 + LINES * LINE - 4;
const INK = { told: 15, said: 7, no: 6, asks: 3 };
/** Room for the sign of what is chosen. */
const SIGN = 9;

/** chunks: [{ text, voice }] → pages of three lines at most: [[{ text, voice }, …], …]. What fits whole is not cut in two. */
export function pagesOf(chunks, width) {
  const pages = [];
  for (const { text, voice } of chunks) {
    const lines = wrap(text, width - PAD * 2 - 6).map((line) => ({ text: line, voice }));
    if (!pages.length || pages.at(-1).length + lines.length > LINES) pages.push([]);
    for (const line of lines) {
      if (pages.at(-1).length === LINES) pages.push([]);
      pages.at(-1).push(line);
    }
  }
  return pages;
}
export const lettersOf = (page) => page.reduce((sum, { text }) => sum + text.length, 0);

/** The rows of a list: { lines, high } each. isLarge: for a finger. */
export const rowsOf = (entries, width, isLarge) =>
  entries.map(({ text }) => {
    const lines = wrap(text, width - PAD * 2 - SIGN - 8);
    return { lines, high: lines.length * LINE + (isLarge ? 5 : 1) };
  });
/** The first row that is not seen any more when the list begins at `first`. */
export function endOf(rows, first, high) {
  let end = first;
  for (let used = 0; end < rows.length && (end === first || used + rows[end].high <= high); end++) used += rows[end].high;
  return end;
}
/** Where a list has to begin for a row to be seen, moved as little as it can be. */
export function firstFor(rows, first, index, high) {
  let from = Math.min(first, index);
  while (endOf(rows, from, high) <= index) from++;
  return from;
}
/** So high is a list: all of it, or `most`. */
export const listHigh = (rows, most) => Math.min(most, rows.reduce((sum, row) => sum + row.high, 0) + PAD * 2);
export const roomIn = (high) => high - PAD * 2;

function frame(s) {
  const { width: w, height: h } = s;
  s.clear();
  s.rect(2, 0, w - 4, h, 0);
  s.rect(0, 2, w, h - 4, 0);
  s.rect(1, 1, w - 2, h - 2, 0);
  s.rect(3, 1, w - 6, h - 2, 7);
  s.rect(1, 3, w - 2, h - 6, 7);
  s.rect(2, 2, w - 4, h - 4, 7);
  s.rect(3, 3, w - 6, h - 6, 12);
  s.rect(4, 3, w - 8, 1, 13);
  s.rect(3, h - 4, w - 6, 1, 13);
}

/** letters: how many of them are there; isLast: nothing comes after this page. */
export function paintTell(s, page, letters, { isLast, beat }) {
  frame(s);
  let left = letters;
  page.forEach(({ text, voice }, i) => {
    write(s, text.slice(0, Math.max(0, left)), PAD, PAD + 1 + i * LINE, INK[voice] ?? 7);
    left -= text.length;
  });
  if (left < 0) return;
  if (isLast) s.rect(s.width - 14, s.height - 10, 4, 4, beat % 2 ? 13 : 7);
  else s.draw(SIGNS.mark, s.width - 16, s.height - 12 + (beat % 2));
}

/** What can be done when nothing is told: where a story wants him, and the name of what he faces. */
export function paintIdle(s, text, asked) {
  frame(s);
  const y = Math.floor(s.height / 2) - 4;
  if (asked) write(s, fit(asked, s.width - PAD * 2), PAD, y - 7, 3);
  if (text) write(s, fit(text, s.width - PAD * 2), PAD, asked ? y + 7 : y, 14);
}

/** → the rows that are seen: [{ index, y, high }]. */
export function paintList(s, { rows, first, index }) {
  frame(s);
  const end = endOf(rows, first, roomIn(s.height));
  const seen = [];
  let y = PAD;
  for (let i = first; i < end; i++) {
    const { lines, high } = rows[i];
    if (i === index) {
      s.rect(5, y - 1, s.width - 10, high, 13);
      write(s, '►', PAD, y + Math.floor((high - 8) / 2), 3);
    }
    lines.forEach((line, k) => write(s, line, PAD + SIGN, y + Math.floor((high - lines.length * LINE) / 2) + 2 + k * LINE, i === index ? 7 : 15));
    seen.push({ index: i, y: y - 1, high });
    y += high;
  }
  // There is more of it, up or down.
  for (const [isThere, y, down] of [[first > 0, 6, -1], [end < rows.length, s.height - 11, 1]]) {
    if (!isThere) continue;
    s.rect(s.width - 18, y - 1, 13, 7, 12);
    for (let i = 0; i < 4; i++) s.rect(s.width - 15 + i, down > 0 ? y + i : y + 4 - i, 7 - i * 2, 1, 3);
  }
  return seen;
}

/** What the strip under the picture says: the two hands, and the story with a box for each beat. asked: where the story wants him, in words. → the facts it shows */
export function paintStrip(s, { state, names, facing, asked = '' }) {
  s.clear(12);
  s.rect(0, 0, s.width, 1, 13);
  const facts = [];
  let colour = 14;
  const half = Math.min(118, Math.floor(s.width * 0.42));
  [['right', 2], ['left', 13]].forEach(([hand, y]) => {
    const thing = state.hands[hand];
    s.draw(SIGNS.hand, 3, y, { flip: hand === 'left', table: thing ? { 0: 12 } : { 0: 12, 10: 13, 9: 12 } });
    write(s, fit(thing ? names(thing) : '-', half - 18), 16, y + 2, thing ? 7 : 13);
    if (thing) facts.push(`${hand === 'left' ? 'Left' : 'Right'} Hand holds ${thing}.`);
  });
  const { phase, beats, text, story } = state.act;
  facts.push(`Act has Phase "${phase}".`);
  let x = half + 4;
  const room = s.width - x - 62;
  // What a story asks comes before what he faces.
  if (asked) [facing, colour] = [asked, 3];
  if (phase !== 'open') {
    // A box for every beat, ticked when it is done; a line under them all once the act can end.
    const y = 14;
    // On a phone there is no room beside the boxes: the place is told in the title's.
    const isTitle = asked && s.width <= 300;
    beats.forEach(({ name, done }, i) => {
      write(s, done ? '☑' : '☐', x + i * 10, y, done ? 3 : 14);
      if (done) facts.push(`${name} is Done.`);
    });
    if (phase === 'epilogue') s.rect(x, y + 9, beats.length * 10 - 3, 1, 3);
    write(s, fit(isTitle ? `► ${asked}` : text || story, room), x, 4, isTitle ? 3 : 7);
    x += beats.length * 10 + 8;
    if (facing && s.width > 300) write(s, fit(`► ${facing}`, s.width - x - 62), x, 14, colour);
  } else if (facing) write(s, fit(`► ${facing}`, room), x, 8, colour);
  return facts;
}
