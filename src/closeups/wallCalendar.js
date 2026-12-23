import * as THREE from 'three';
import { box, group, panel } from '../scene/parts.js';
import { pixelTexture, repaint, worldMaterial } from '../util/pixelTexture.js';
import { COLUMNS, idOf, monthPage } from './month.js';
import { hangOnWall } from './onWall.js';

/**
 * The calendar on the wall of the bedroom, at `room.spot('calendar')` (ARCHITECTURE §10.1): too small to read, but its page is the
 * one of the game's date. A touch opens its close-up (defs/calendar.js).
 */

const CM = 0.5;
const SIZE = [24, 30]; // texels
const [W, H] = SIZE.map((n) => n * CM);
/** The molar of the picture, a blot from here. */
const MOLAR = ['.##..##.', '########', '#o####o#', '########', '##mmmm##', '.######.', '.##..##.', '.##..##.'];

function paint(put, { cells }) {
  put(0, 0, '#efe6cf', ...SIZE);
  put(0, 0, '#3f8f86', SIZE[0], 11);
  MOLAR.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && put(8 + x, 2 + y, { '#': '#f4ecd8', o: '#2c2022', m: '#8c3f4b' }[c])));
  cells.forEach(({ own, past, today, circled }, i) => {
    const [x, y] = [2 + (i % COLUMNS) * 3, 12 + Math.floor(i / COLUMNS) * 3];
    if (today) put(x, y, '#d99a2b', 2, 2);
    else if (past) (put(x, y, '#b0483c'), put(x + 1, y + 1, '#b0483c'));
    else if (circled) put(x, y, '#3b62a0', 2, 2);
    else if (own) put(x, y + 1, '#8d8474', 2, 1);
  });
}

export function createWallCalendar(game) {
  const { clock, events } = game;
  const texture = pixelTexture({ size: SIZE, draw: (put) => paint(put, monthPage(clock.now())) });
  const sheet = box([W, H, 0.4], '#d9cdb0', { at: [0, 0, 0.3] });
  const front = panel([W, H], worldMaterial({ map: texture }), { at: [0, 0, 0.55] });
  const root = group('calendar', sheet, front, box([0.8, 0.8, 0.8], '#cbd3da', { at: [0, H / 2 - 0.2, 0.7] }));
  root.rotation.z = THREE.MathUtils.degToRad(1.2);
  hangOnWall(game, { id: 'calendar', root, front, size: [W, H] });

  let shown = idOf(clock.now());
  events.on('clock', ({ now }) => {
    if (idOf(now) === shown) return;
    shown = idOf(now);
    repaint(texture, { draw: (put) => paint(put, monthPage(now)) });
  });
}
