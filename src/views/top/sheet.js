/**
 * The calendar in the hand (docs/VIEWS.md part 11.6): the sheet of a month over the picture, how large it is on this page, where each day is on it, and the
 * drawing of it. Pure: what is on the sheet comes from the game (story/today.js, monthIn); nothing is asked here.
 */
import { COLUMNS, dateOf, idOf } from '../../core/month.js';
import { fit, widthOf, write } from './font.js';
import { createScreen, dithers } from './screen.js';
import { solid } from './solid.js';

const ROWS = 6;
/** A day is so large where there is room, and never smaller than the least; both are 44 px of a phone's screen. */
const DAY = { wide: 26, high: 22, least: [20, 15] };
/** The edge of the paper beside the days; the head with the name of the month, the row of the weekdays: with room, and at least. */
const EDGE = 4;
const TITLE = [22, 16];
const WEEK = [11, 9];
const FOOT = 13;
/** The picture that the drugstore printed on it: beside the days or over them. */
const PICTURE = { beside: 62, over: 46 };
/** Letters of a word under the number need a day so high. */
const WORDS = 21;

/**
 * Where everything is, for a page as layoutOf (grid.js) divides it → { box: [x, y, wide, high] in the window, picture: box or null, head: box, before, after:
 * the two arrows, week: y of the weekdays, cells: 42 boxes, words: [x, y, width, lines] where the panel's words go meanwhile, or null when they stay }.
 * The boxes but `box` itself are from the upper left of the sheet.
 */
export function sheetOf({ window, panel }) {
  const isSide = panel.kind === 'side';
  const wide = Math.max(DAY.least[0], Math.min(DAY.wide, Math.floor((window.width - EDGE * 2) / COLUMNS)));
  const isLow = window.height < TITLE[0] + WEEK[0] + FOOT + DAY.high * ROWS + 2;
  const [head, week, foot] = isLow && !isSide ? [TITLE[1], WEEK[1], Math.max(0, Math.min(FOOT, window.height - TITLE[1] - WEEK[1] - DAY.high * ROWS))] : [TITLE[0], WEEK[0], FOOT];
  const high = Math.max(DAY.least[1], Math.min(DAY.high, Math.floor((window.height - head - week) / ROWS)));
  const [across, down] = [wide * COLUMNS + EDGE * 2, head + week + high * ROWS + foot];
  const beside = !isSide && window.width >= across + PICTURE.beside + 60 ? PICTURE.beside : 0;
  const over = !beside && window.height >= down + PICTURE.over + 40 ? PICTURE.over : 0;
  const size = [across + beside, down + over];
  const x = isSide ? 4 : Math.max(0, Math.round((window.width - size[0]) / 2));
  const y = Math.max(0, Math.round((window.height - size[1]) / 2) - (over ? 14 : 0));
  const arrow = [Math.max(24, wide), 22];
  return {
    box: [x, y, ...size],
    picture: beside ? [0, 0, beside, size[1]] : over ? [0, 0, size[0], over] : null,
    head: [beside, over, across, head],
    before: [beside, over, ...arrow],
    after: [size[0] - arrow[0], over, ...arrow],
    week: over + head,
    cells: Array.from({ length: COLUMNS * ROWS }, (_, i) => [beside + EDGE + (i % COLUMNS) * wide, over + head + week + Math.floor(i / COLUMNS) * high, wide, high]),
    words: isSide ? [x + size[0] + 14, 7, window.width - x - size[0] - 26, 6] : null,
  };
}

/** The day so many days after one, and the same day so many months on, or the last of a shorter month: 'YYYY-MM-DD'. */
export function dayAfter(id, days) {
  const at = dateOf(id);
  at.setDate(at.getDate() + days);
  return idOf(at);
}
export function monthAfter(id, months) {
  const at = dateOf(id);
  const day = at.getDate();
  at.setDate(1);
  at.setMonth(at.getMonth() + months);
  at.setDate(Math.min(day, new Date(at.getFullYear(), at.getMonth() + 1, 0, 12).getDate()));
  return idOf(at);
}
/** How many pages lie between two days. */
export const monthsBetween = (from, to) => (([y0, m0], [y1, m1]) => (y1 - y0) * 12 + m1 - m0)(...[from, to].map((id) => id.split('-').map(Number)));

/** A molar with a face, as large as the picture lets it be. */
function molar(s, cx, cy, r) {
  const parts = [[-0.42, -0.25, 0.66, 0.62], [0.42, -0.25, 0.66, 0.62], [0, 0, 0.9, 0.6], [-0.5, 0.62, 0.32, 0.62], [0.5, 0.62, 0.32, 0.62]].map(([x, y, w, h]) => [cx + x * r, cy + y * r, w * r, h * r]);
  solid(s, [cx - r * 1.3, cy - r * 1.1, cx + r * 1.3, cy + r * 1.4], (x, y) => {
    const all = parts.map(([px, py, w, h]) => ((d) => (d >= 1 ? null : Math.sqrt(1 - d) * r * 0.55))(((x - px) / w) ** 2 + ((y - py) / h) ** 2)).filter((one) => one !== null);
    return all.length ? Math.max(...all) : null;
  }, { ramp: [14, 15, 7, 7], steps: [0.3, 0.5, 0.75] });
  for (const side of [-1, 1]) {
    s.disc(cx + side * r * 0.36, cy - r * 0.12, r * 0.11 + 0.6, r * 0.16 + 0.6, 0);
    s.rect(Math.round(cx + side * r * 0.62) - 1, Math.round(cy + r * 0.16), 3, 1, 6);
  }
  for (let i = -5; i <= 5; i++) s.rect(Math.round(cx + (i / 5) * r * 0.3), Math.round(cy + r * 0.34 - (i / 5) ** 2 * r * 0.14), 1, 1, 0);
}

function stroke(s, x0, y0, x1, y1, colour) {
  s.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), colour);
}
/** Round a number, by hand: it does not close where it began. */
function ring(s, cx, cy, rx, ry, colour, i) {
  const from = 4 + (i % 3) * 0.4;
  for (let a = 0; a < Math.PI * 2 + 0.5; a += 0.05) {
    const r = 1 + 0.06 * (a / Math.PI - 1);
    s.put(Math.round(cx + Math.cos(from + a) * rx * r), Math.round(cy + Math.sin(from + a) * ry * r), colour);
  }
}

/**
 * sheet: sheetOf; page: monthIn of the month that is shown; on: the id of the day that the finger is on, 'before' or 'after', or null.
 * → the picture of it, { width, height, data }, to be laid at its box. No colour of a skin is in it.
 */
export function paintSheet(sheet, page, on = null) {
  const { box, picture, head: [hx, hy, hw, hh], before, after, week, cells } = sheet;
  const [, , wide, high] = box;
  const s = createScreen(wide, high);
  s.box(0, 0, wide, high, 7, 0);
  if (picture) {
    const [px, py, pw, ph] = picture;
    s.box(px, py, pw, ph, 14, 0);
    for (let y = py + 5; y < py + ph - 4; y += 9) for (let x = px + 5 + (Math.floor((y - py) / 9) % 2) * 6; x < px + pw - 4; x += 12) s.rect(x, y, 2, 2, 15);
    const r = Math.min(pw, ph) * 0.36;
    const cy = py + ph / 2 - (ph > pw ? 10 : 2);
    for (let y = 0; y < ph; y++) for (let x = 1; x < pw - 1; x++) if (((px + x - px - pw / 2 - 3) / (r * 1.1)) ** 2 + ((py + y - cy - r * 1.05 - 3) / (r * 0.3)) ** 2 < 1 && dithers(x, y, 0.7)) s.put(px + x, py + y, 13);
    molar(s, px + pw / 2, cy, r);
    // The shop that gives them away: lines, no name.
    if (ph > pw) {
      s.box(px + 8, py + ph - 34, pw - 16, 20, 7, 13);
      s.rect(px + 13, py + ph - 29, pw - 26, 2, 5);
      s.rect(px + 13, py + ph - 24, pw - 32, 1, 13);
      s.rect(px + 13, py + ph - 20, pw - 29, 1, 13);
    }
  }
  // The head: the month, and an arrow at each end.
  s.box(hx, hy, hw, hh, 5, 0);
  s.rect(hx + 1, hy + 1, hw - 2, 1, 6);
  s.rect(hx + 1, hy + hh - 2, hw - 2, 1, 4);
  const title = fit(page.title.charAt(0).toUpperCase() + page.title.slice(1), hw - 60);
  const ty = hy + Math.round((hh - 8) / 2);
  write(s, title, hx + Math.round((hw - widthOf(title)) / 2), ty, 7);
  for (const [id, [ax, ay, aw], way] of [['before', before, -1], ['after', after, 1]]) {
    const isOn = on === id;
    s.box(ax + 2, ay + 2, aw - 4, hh - 4, isOn ? 3 : 4, isOn ? 0 : 5);
    const [mx, my] = [ax + Math.round(aw / 2), ay + Math.round(hh / 2) - 1];
    for (let i = 0; i < 4; i++) s.rect(way < 0 ? mx - 2 + i : mx + 1 - i, my - i, 1, i * 2 + 1, isOn ? 0 : 7);
  }
  // The weekdays, Sunday first.
  page.weekdays.forEach((letter, i) => {
    const [x, , w] = cells[i];
    write(s, letter, x + Math.round((w - widthOf(letter)) / 2), week + (cells[0][1] - week > 10 ? 2 : 1), i ? 1 : 5);
  });

  // The days. What is over is crossed out, then its number stands over the cross.
  page.cells.forEach(({ id, day, own, past, today, circled }, i) => {
    const [x, y, w, h] = cells[i];
    s.rect(x, y, w, h, 6);
    s.rect(x + 1, y + 1, w - 1, h - 1, today ? 3 : own ? 7 : 15);
    const isOn = on === id;
    if (isOn) s.dither(x + 1, y + 1, w - 1, h - 1, today ? 7 : 14, today ? 0.4 : 0.35);
    if (past) {
      const foot = circled ? 12 : h - 4 + (i % 3 ? 0 : 1);
      const lean = i % 2;
      stroke(s, x + 4, y + 3 + lean, x + w - 5, y + foot, own ? 5 : 6);
      stroke(s, x + w - 5, y + 3, x + 4, y + foot - lean, own ? 5 : 6);
    }
    const number = String(day);
    const nx = x + Math.round((w - widthOf(number)) / 2);
    const ny = y + (h >= WORDS ? 4 : Math.max(2, Math.round((h - 7) / 2)));
    // A little paper around it, so that it is read over the cross.
    if (past || isOn) s.rect(nx - 1, ny - 1, widthOf(number) + 2, 9, today ? 3 : own ? 7 : 15);
    write(s, number, nx, ny, own ? 0 : 13);
    if (circled) ring(s, x + w / 2, ny + 3, 9.5, 6.4, 13, i);
  });
  const [lx, ly, lw, lh] = cells.at(-1);
  s.rect(lx + lw, cells[0][1], 1, ly + lh - cells[0][1], 6);
  if (ly + lh < high - 1) s.rect(cells[0][0], ly + lh, lx + lw - cells[0][0] + 1, 1, 6);
  // What is written on them, over their neighbours: a word is wider than a day.
  page.cells.forEach(({ word, today, id }, i) => {
    const [x, y, w, h] = cells[i];
    if (!word || h < WORDS) return;
    const long = widthOf(word);
    const left = Math.max(cells[0][0] + 1, Math.min(lx + lw - long - 1, x + Math.round((w - long) / 2)));
    s.rect(left - 1, y + 13, long + 2, 8, today ? 3 : 7);
    write(s, word, left, y + 13, on === id ? 0 : 12);
  });
  const chosen = page.cells.findIndex(({ id }) => id === on);
  if (chosen >= 0) {
    const [x, y, w, h] = cells[chosen];
    for (const [a, b, c, d] of [[0, 0, w + 1, 1], [0, h, w + 1, 1], [0, 0, 1, h + 1], [w, 0, 1, h + 1]]) s.rect(x + a, y + b, c, d, 0);
  }
  // The foot: a corner that has curled, the holes of the staples above.
  if (high - ly - lh > 8) for (let i = 0; i < 9; i++) {
    s.rect(wide - 9 + i, high - 1 - i, 9 - i, 1, i ? 6 : 0);
    s.put(wide - 10 + i, high - 1 - i, 0);
  }
  for (const part of [0.3, 0.7]) s.rect(Math.round(wide * part) - 3, 2, 7, 1, 0);
  return s;
}
