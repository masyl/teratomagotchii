import { bar, box, group, panel } from '../../scene/parts.js';
import { can } from '../../game/read.js';
import { print, textWidth } from '../../util/pixelFont.js';
import { pixelTexture, repaint, worldMaterial } from '../../util/pixelTexture.js';
import { COLUMNS, TOOTH_SIZE, dateOf, drawTooth, idOf, monthPage, turnTo } from '../month.js';
import { deskWall } from '../stage.js';

/**
 * The wall calendar from close by (docs/ROOM.md part 4): the page of the month of the game's date. The days before it carry an X, a few are
 * circled with a word or two, and a tap on a day asks the game to make it its date, by the sentence of every view (`turnTo`, docs/VIEWS.md part 10.2). It has no state of
 * its own: everything is `game.clock` (ARCHITECTURE §4).
 */

const PAPER = '#efe6cf';
const FAINT = '#e0d5ba';
const LINE = '#b9ab8c';
const INK = '#2c2022';
const PALE = '#a39677';
const TODAY = '#f2c94c';
const PEN = '#a5483c';
const WORDS = '#27447c';
const SEA = '#3f8f86';

/** The measures of the two layouts, in texels; `cm` per texel. In a day: `number`: how large its figures are, `digits`
 * and `word`: how far down they and the word begin; `ring`: half the size of the circle; `pen`: how thick the X is. */
const LAYOUTS = {
  wide: { cm: 0.216, size: [250, 150], picture: { at: [0, 5], size: [65, 145], tooth: 3 }, title: [69, 12], days: [67, 34], cell: [26, 19], number: 2, digits: 1, ring: [11, 5.6], word: 13, pen: 2 },
  narrow: { cm: 0.278, size: [108, 196], picture: { at: [0, 5], size: [108, 48], tooth: 2 }, title: [3, 62], days: [1, 85], cell: [15, 18], number: 1, digits: 3, ring: [6, 5], word: 12, pen: 1 },
};
/** The front of the sheet, cm behind the frame of the panel. */
const FRONT = -0.8;
const THICK = 0.8;

/** A line of a felt pen. */
function stroke(put, [x0, y0], [x1, y1], color, thick) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) put(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), color, thick, 1);
}

/** Around a number, by hand: it does not close where it began. */
function circle(put, [cx, cy], [rx, ry], color, i) {
  const from = 4 + (i % 3) * 0.4;
  for (let a = 0; a < Math.PI * 2 + 0.5; a += 0.04) {
    const r = 1 + 0.05 * (a / Math.PI - 1);
    put(Math.round(cx + Math.cos(from + a) * rx * r), Math.round(cy + Math.sin(from + a) * ry * r), color);
  }
}

function paint(put, L, now, { i18n }) {
  const { cells } = monthPage(now);
  const [w, h] = L.size;
  const [cw, ch] = L.cell;
  put(0, 0, PAPER, w, h);

  // The picture: from the drugstore, which gives them away.
  const { at: [px, py], size: [pw, ph], tooth } = L.picture;
  put(px, py, SEA, pw, ph);
  for (let y = py + 3; y < py + ph - 4; y += 9) for (let x = px + 3 + (y % 2) * 5; x < px + pw - 3; x += 12) put(x, y, '#5fa89c', 2, 2);
  drawTooth(put, px + Math.round((pw - TOOTH_SIZE[0] * tooth) / 2), py + Math.round((ph - TOOTH_SIZE[1] * tooth) / 2), tooth);

  const date = (options) => now.toLocaleDateString(i18n.lang, options);
  const month = date({ month: 'long' });
  const [tx, ty] = L.title;
  print(put, month, tx, ty, INK, 2);
  print(put, String(now.getFullYear()), w - 4 - textWidth('2000'), ty + 5, PEN);

  const [gx, gy] = L.days;
  for (let c = 0; c < COLUMNS; c++) {
    const name = dateOf(cells[c].id).toLocaleDateString(i18n.lang, { weekday: cw > 20 ? 'short' : 'narrow' }).replace('.', '');
    print(put, name, gx + c * cw + Math.round((cw - textWidth(name)) / 2), gy - 7, c ? INK : PEN);
  }

  const cornerOf = (i) => [gx + (i % COLUMNS) * cw, gy + Math.floor(i / COLUMNS) * ch];
  cells.forEach(({ day, own, past, today, circled }, i) => {
    const [x, y] = cornerOf(i);
    put(x, y, LINE, cw, ch);
    put(x + 1, y + 1, today ? TODAY : own ? PAPER : FAINT, cw - 1, ch - 1);
    if (past) {
      // Over a word it would be hidden: there it is flatter and wider, and sticks out of the circle.
      const [side, foot] = circled ? [1, L.word - 1] : [3, ch - 3 + (i % 3 ? 0 : 1)];
      for (const [a, b] of [[side, cw - side - 1], [cw - side - 1, side]]) stroke(put, [x + a, y + (circled ? 1 : 2 + (i % 2))], [x + b, y + foot], own ? PEN : '#c79a86', L.pen);
    }
    const wide = textWidth(String(day), L.number);
    print(put, String(day), x + Math.round((cw - wide) / 2), y + L.digits, own ? INK : PALE, L.number);
  });
  // Over their neighbours: a word is wider than a day.
  cells.forEach(({ circled }, i) => {
    if (!circled) return;
    const [x, y] = cornerOf(i);
    circle(put, [x + cw / 2, y + L.digits + L.number * 2.5 - 0.5], L.ring, WORDS, i);
    const text = i18n.t(`calendar.${circled}`);
    const wide = textWidth(text);
    const left = Math.max(gx + 1, Math.min(gx + COLUMNS * cw - wide - 1, x + Math.round((cw - wide) / 2)));
    put(left - 1, y + L.word, cells[i].today ? TODAY : PAPER, wide + 2, 5);
    print(put, text, left, y + L.word, WORDS);
  });
  put(gx, gy + 6 * ch, LINE, COLUMNS * cw + 1, 1);
  put(gx + COLUMNS * cw, gy, LINE, 1, 6 * ch);
}

function build({ game, narrow }) {
  const { clock, i18n } = game;
  const L = narrow ? LAYOUTS.narrow : LAYOUTS.wide;
  const [w, h] = L.size;
  const [W, H] = L.size.map((n) => n * L.cm);
  const [cw, ch] = L.cell;
  const picture = () => ({ draw: (put) => paint(put, L, clock.now(), game) });
  const texture = pixelTexture({ size: L.size, ...picture() });
  const ink = worldMaterial({ map: texture });
  let cells = monthPage(clock.now()).cells;
  const look = () => `${idOf(clock.now())} ${i18n.lang}`;
  let shown = look();
  /** Why the day that was pressed last is not the date, in the game's words, until another one is pointed at: { id, text }, or null. */
  let refused = null;

  /** Each day is a piece of the printed sheet. */
  const parts = cells.map((_, i) => {
    const [x, y] = [L.days[0] + (i % COLUMNS) * cw, L.days[1] + Math.floor(i / COLUMNS) * ch];
    const mesh = panel([(cw + 1) * L.cm, (ch + 1) * L.cm], ink, { at: [(x + (cw + 1) / 2) * L.cm - W / 2, H / 2 - (y + (ch + 1) / 2) * L.cm, FRONT + 0.06] });
    const { uv } = mesh.geometry.attributes;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (x + uv.getX(k) * (cw + 1)) / w, 1 - (y + (1 - uv.getY(k)) * (ch + 1)) / h);
    return {
      /** The day it shows, 'YYYY-MM-DD'. */
      get id() {
        return cells[i].id;
      },
      object3D: mesh,
      radius: (Math.min(cw, ch) * L.cm) / 2,
      front: 0,
      press() {
        const { id, own } = cells[i];
        const isAble = can(game.link.state, turnTo(id)) !== null;
        refused = null;
        game.say.flush();
        game.link.do(turnTo(id)).then(({ ok, refusal }) => ok || (refused = { id, text: refusal }));
        return !isAble ? 'refused' : own ? 'day' : 'page';
      },
    };
  });

  const rings = narrow ? 9 : 19;
  const body = group(
    'calendar-close',
    // The months to come, not quite in line.
    box([W, H, THICK / 2], '#cdbf9e', { at: [0.25, -0.25, FRONT - THICK * 0.75] }),
    box([W, H, THICK / 2], '#d9cdb0', { at: [0, 0, FRONT - THICK / 4 - 0.02] }),
    panel([W, H], ink, { at: [0, 0, FRONT] }),
    ...parts.map(({ object3D }) => object3D),
    ...Array.from({ length: rings }, (_, i) => box([0.5, 1.5, 0.5], '#8d95a0', { at: [((i + 0.5) / rings - 0.5) * W, H / 2 - 0.2, FRONT + 0.2] })),
    bar([-W / 2, H / 2 - 0.1, FRONT - 0.2], [W / 2, H / 2 - 0.1, FRONT - 0.2], 0.4, '#5d6470'),
  );

  return {
    group: body,
    parts,
    columns: COLUMNS,
    start: () => cells.findIndex(({ today }) => today),
    /** What the line says in the place of a day (id) or of the date (null). */
    refusal(id) {
      if (id !== null && id !== refused?.id) refused = null;
      return refused?.text ?? null;
    },
    update() {
      if (look() === shown) return;
      shown = look();
      refused = null;
      cells = monthPage(clock.now()).cells;
      repaint(texture, picture());
    },
  };
}

export const calendar = {
  id: 'calendar',
  touch: 'calendar',
  size: { wide: LAYOUTS.wide.size.map((n) => n * LAYOUTS.wide.cm), narrow: LAYOUTS.narrow.size.map((n) => n * LAYOUTS.narrow.cm) },
  wall: '#5b5479',
  back: deskWall,
  depth: 2,
  build,
  /** The day a finger is on, with what is written there; else the game's date. After a press that the game refused: why. */
  says({ clock, i18n }, id, object) {
    const refusal = object?.refusal(id);
    if (refusal) return refusal;
    const text = (date, options) => {
      const said = i18n.date(date, options);
      return said[0].toUpperCase() + said.slice(1);
    };
    if (!id) return text(clock.now(), { weekday: 'long', day: 'numeric', month: 'long' });
    const label = text(dateOf(id), { day: 'numeric', month: 'long' });
    const { circled } = monthPage(clock.now()).cells.find((cell) => cell.id === id) ?? {};
    return circled ? i18n.t('calendar.day', { day: label, note: i18n.t(`calendar.${circled}`) }) : label;
  },
};
