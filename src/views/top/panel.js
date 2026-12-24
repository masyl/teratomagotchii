/**
 * The panel beside the picture (docs/VIEWS.md part 11.1): what is told, the buttons, and the lists that grow over the picture. Pure: texts in, palette
 * numbers out, and where each button is, so that a real one can be laid over it.
 */
import { fit, LINE, widthOf, wrap, write } from './font.js';
import { SIGNS } from './sprites.js';

const STEP = LINE - 1;
const INK = { told: 15, said: 7, no: 6, asks: 3 };
/** Room for the sign of what is chosen, and beside a text. */
const SIGN = 9;
const PAD = 6;

// ─── What is told ───

/** chunks: [{ text, voice }] → pages of so many lines at most: [[{ text, voice }, …], …]. What fits whole is not cut in two. */
export function pagesOf(chunks, [, , width, high]) {
  const pages = [];
  for (const { text, voice } of chunks) {
    const lines = wrap(text, width - SIGN).map((line) => ({ text: line, voice }));
    if (!pages.length || pages.at(-1).length + lines.length > high) pages.push([]);
    for (const line of lines) {
      if (pages.at(-1).length === high) pages.push([]);
      pages.at(-1).push(line);
    }
  }
  return pages;
}
export const lettersOf = (page) => page.reduce((sum, { text }) => sum + text.length, 0);

// ─── Lists ───

/** Where a list of entries is, and the height of its rows: { x, width, bottom, most, rows: [{ lines, high }], high }. isTouch: rows for a finger. */
export function listOf(entries, { panel, window, width, height, words, buttons, scale }, isTouch) {
  const least = isTouch ? Math.max(22, Math.ceil(44 / scale)) : 15;
  const [x, wide, bottom] = {
    under: panel.height < 60 ? [words[0] - PAD, words[2] + PAD * 2, height - 2] : [2, width - 4, (buttons.left ?? buttons.hands)[1] - 1],
    small: [2, width - 4, (buttons.hands ?? buttons.left)?.[1] - 1],
    side: [2, window.width - 4, height - 2],
  }[panel.kind];
  const rows = entries.map(({ text }) => {
    const lines = wrap(text, wide - SIGN - 16 - (isTouch ? 8 : 0));
    return { lines, high: Math.max(least, lines.length * STEP + 4) };
  });
  const most = Math.max(least + PAD, Math.floor(height * 0.4));
  // It covers the words, so it is no lower than they are.
  const high = Math.min(most, Math.max(panel.kind === 'side' ? 0 : bottom - panel.y, rows.reduce((sum, row) => sum + row.high, 0) + PAD));
  return { x, width: wide, y: bottom - high, high, rows };
}
const roomIn = ({ high }) => high - PAD;
/** The first row that is not seen any more when the list begins at `first`. */
export function endOf(list, first) {
  let end = first;
  for (let used = 0; end < list.rows.length && (end === first || used + list.rows[end].high <= roomIn(list)); end++) used += list.rows[end].high;
  return end;
}
/** Where a list has to begin for a row to be seen, moved as little as it can be. */
export function firstFor(list, first, index) {
  let from = Math.min(first, index);
  while (endOf(list, from) <= index) from++;
  return from;
}

function paintList(s, list, first, index) {
  const { x, y, width, high, rows } = list;
  s.box(x, y, width, high, 12, 7);
  s.rect(x + 1, y + 1, width - 2, 1, 13);
  const end = endOf(list, first);
  const seen = [];
  let top = y + PAD / 2;
  for (let i = first; i < end; i++) {
    const row = rows[i];
    const isOn = i === index;
    if (isOn) s.rect(x + 2, top, width - 4, row.high, 13);
    if (isOn) write(s, '►', x + 5, top + Math.floor((row.high - 8) / 2), 3);
    row.lines.forEach((line, k) => write(s, line, x + 5 + SIGN, top + Math.floor((row.high - row.lines.length * STEP) / 2) + 2 + k * STEP, isOn ? 7 : 15));
    seen.push({ index: i, box: [x + 2, top, width - 4, row.high] });
    top += row.high;
  }
  // There is more of it, up or down.
  const arrows = {};
  for (const [id, isThere, at, down] of [['less', first > 0, y + 2, false], ['more', end < rows.length, y + high - 9, true]]) {
    if (!isThere) continue;
    s.box(x + width - 17, at, 14, 7, 13, 12);
    for (let i = 0; i < 4; i++) s.rect(x + width - 14 + i, down ? at + 2 + i : at + 5 - i, 8 - i * 2, 1, 3);
    arrows[id] = [x + width - 24, down ? y + high - 22 : y, 24, 22];
  }
  return { rows: seen, ...arrows };
}

// ─── The buttons ───

/** Three rounds of the edge taken off, light above and dark under it, pressed in when it is on. */
function button(s, [x, y, wide, high], { text = '', hands = '', isOn = false, asks = false, isOff = false }) {
  const [fill, line, light, deep] = isOn ? [7, 3, 7, 6] : [13, 14, 14, 12];
  s.box(x, y, wide, high, fill, isOn ? line : 0);
  if (!isOn) {
    s.rect(x + 1, y + 1, wide - 2, 1, light);
    s.rect(x + 1, y + high - 2, wide - 2, 1, deep);
  } else s.rect(x + 1, y + high - 2, wide - 2, 1, deep);
  for (const [i, j] of [[0, 0], [wide - 1, 0], [0, high - 1], [wide - 1, high - 1]]) s.put(x + i, y + j, 12);
  const all = [...hands];
  all.forEach((hand, i) => s.draw(SIGNS.hand, x + Math.round((wide - all.length * 11) / 2) + i * 11 + 1, y + Math.round((high - 9) / 2), { flip: hand === 'l', table: isOn ? null : { 0: 12 } }));
  if (!text) return;
  const wideMost = wide - 6 - (asks ? 10 : 0);
  const most = Math.max(1, Math.floor((high - 4) / 10));
  const lines = wrap(text, wideMost);
  const shown = lines.length <= most ? lines : [...lines.slice(0, most - 1), lines.slice(most - 1).join(' ')];
  const ink = isOn ? 0 : isOff ? 14 : 7;
  const top = y + Math.round((high - shown.length * 10) / 2) + 1;
  shown.forEach((each, i) => {
    const row = fit(each, wideMost);
    write(s, row, x + Math.max(3, Math.round((wide - widthOf(row) + (asks ? 10 : 0)) / 2)), top + i * 10, asks ? 3 : ink);
  });
  if (asks) s.disc(x + 7, y + Math.round(high / 2), 3, 3, 3);
}

/**
 * Draws everything that is not the place, on a screen of the whole page. layout: layoutOf (grid.js).
 * what: { mode: 'left' | 'right' | 'both', texts: { action, place, menu, views }, asks: a story wants him elsewhere, isActing: the action does something,
 *   told: { page, letters, isLast } or null, idle: { name, does } when nothing is told, list: { list, first, index } or null, beat, wordsLow: the box of words at the bottom }
 * → { words: [x, y, wide, high], rows, less, more }: where the lists and the words are
 */
export function paintPanel(s, layout, { mode, texts, asks = false, isActing = true, told = null, idle = null, list = null, beat = 0, wordsLow = false }) {
  const { panel, buttons } = layout;
  const isSide = panel.kind === 'side';
  s.rect(panel.x, panel.y, panel.width, panel.height, 12);
  if (isSide) s.rect(panel.x, 0, 1, panel.height, 0);
  else {
    s.rect(panel.x, panel.y, panel.width, 1, 0);
    s.rect(panel.x, panel.y + 1, panel.width, 1, 13);
  }
  for (const [id, hands] of [['left', 'l'], ['right', 'r'], ['both', 'lr']]) if (buttons[id]) button(s, buttons[id], { hands, isOn: mode === id });
  if (buttons.hands) button(s, buttons.hands, { hands: { left: 'l', right: 'r', both: 'lr' }[mode], isOn: true });
  button(s, buttons.action, { text: texts.action, isOff: !isActing });
  button(s, buttons.place, { text: texts.place, asks });
  button(s, buttons.menu, { text: texts.menu });
  if (buttons.views) button(s, buttons.views, { text: texts.views });

  let [x, y, wide, lines] = layout.words;
  const isSaid = told || idle;
  let words = isSide ? null : [x - PAD, panel.y + 2, wide + PAD * 2, lines * STEP + 3];
  if (isSide && isSaid) {
    y = wordsLow ? layout.height - 25 : 6;
    // Beside the calendar there is room for more than two lines: as many as there are.
    const used = layout.isBeside ? Math.max(2, told ? told.page.length : 1 + wrap(idle.does ?? '', wide).length) : lines;
    lines = Math.min(lines, used);
    words = [x - 7, y - 3, wide + 14, lines * STEP + 5];
    s.box(...words, 12, 14);
  }
  if (told) {
    let left = told.letters;
    told.page.forEach(({ text, voice }, i) => {
      write(s, text.slice(0, Math.max(0, left)), x, y + i * STEP, INK[voice] ?? 7);
      left -= text.length;
    });
    if (left >= 0 && !told.isLast) s.draw(SIGNS.mark, x + wide - 5, y + lines * STEP - 8 + (beat % 2));
  } else if (idle) {
    write(s, fit(idle.name, wide), x, y, 3);
    if (idle.does) wrap(idle.does, wide).slice(0, lines - 1).forEach((line, i) => write(s, line, x, y + (i + 1) * STEP, 14));
  }
  return { words, ...(list ? paintList(s, list.list, list.first, list.index) : { rows: [] }) };
}
