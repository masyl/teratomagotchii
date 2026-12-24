/**
 * Still pictures of the view from above, drawn by its own painter and written as PNG, without a browser: bun scripts/top-stills.mjs [out directory]
 * What docs/VIEWS.md part 11 says of sizes was measured on these.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawBed } from '../src/views/top/bed.js';
import { drawDesk, drawMat, EDGE } from '../src/views/top/desk.js';
import { widthOf, wrap, write } from '../src/views/top/font.js';
import { drawHand, handAt, POSES } from '../src/views/top/hands.js';
import { drawHim } from '../src/views/top/him.js';
import { palettes } from '../src/views/top/palette.js';
import { createScreen, dithers } from '../src/views/top/screen.js';
import { SIGNS } from '../src/views/top/sprites.js';
import { THINGS } from '../src/views/top/things.js';
import { writePng } from './lib/png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] ?? join(root, 'shots');
mkdirSync(out, { recursive: true });

const SQUARE = 16;
/** The page in pixels, the panel under the picture, the squares. */
const PAGES = {
  wide: { width: 426, height: 266, panel: 40, columns: 24, rows: 9, scale: 3 },
  flat: { width: 422, height: 195, panel: 0, side: 38, columns: 24, rows: 9, scale: 2 },
  upright: { width: 195, height: 422, panel: 100, columns: 12, rows: 14, scale: 2 },
};
const frameOf = ({ width, height, panel, side = 0, columns, rows }) => ({ width: width - side, height: height - panel, columns, rows, x: Math.floor((width - side - columns * SQUARE) / 2), y: height - panel - EDGE - rows * SQUARE });

/** pools: [x, y, across, down, edge]; the rest is dark. */
function lightOf(screen, { width, height: high }, pools) {
  const light = new Uint8Array(screen.width * screen.height).fill(1);
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < width; x++) {
      const at = Math.max(...pools.map(([px, py, rx, ry, edge]) => (1 - Math.hypot((x - px) / rx, (y - py) / ry)) / edge));
      light[y * screen.width + x] = at >= 1 || (at > 0 && dithers(x, y, at)) ? 1 : 0;
    }
  }
  return light;
}

/** The box with the words is over the picture on a phone that lies on its side: no lamp falls on it. */
const lit = (light, { width }, frame) => { for (let y = 3; y < 30; y++) light.fill(1, y * width + 4, y * width + frame.width - 4); };

function button(s, x, y, wide, high, { text = '', isOn = false, hands = '' }) {
  s.box(x, y, wide, high, isOn ? 7 : 13, isOn ? 3 : 14);
  s.rect(x + 1, y + high - 2, wide - 2, 1, isOn ? 6 : 12);
  const table = isOn ? {} : { 0: 12 };
  const all = [...hands];
  all.forEach((hand, i) => s.draw(SIGNS.hand, x + Math.round((wide - all.length * 11) / 2) + i * 11 + 1, y + Math.round((high - 9) / 2) - 1, { flip: hand === 'l', table }));
  const texts = wrap(text, wide - 6).slice(0, 2);
  texts.forEach((line, i) => write(s, line, x + Math.max(3, Math.round((wide - widthOf(line)) / 2)), y + Math.round((high - texts.length * 10) / 2) + 1 + i * 10, isOn ? 0 : 7));
}

/** What is told, and the buttons: under the picture, or beside it on a phone that lies on its side. */
function panel(s, page, top, { told, place, action }) {
  const three = (x, y, wide, high, down = 0) => ['l', 'r', 'lr'].forEach((hands, i) => button(s, x + (down ? 0 : i * (wide + 1)), y + i * down, wide, high, { hands, isOn: i === 1 }));
  if (page === PAGES.flat) {
    const x = s.width - page.side;
    s.rect(x, 0, page.side, s.height, 12);
    three(x + 1, 1, 36, 26, 27);
    [action, place, 'Menu', 'Views'].forEach((text, i) => button(s, x + 1, 83 + i * 28, 36, 27, { text }));
    s.box(4, 3, x - 8, 27, 12, 14);
    wrap(told, x - 22).slice(0, 2).forEach((line, i) => write(s, line, 11, 6 + i * 11, 15));
    return;
  }
  s.rect(0, top, s.width, s.height - top, 12);
  s.rect(0, top, s.width, 1, 13);
  if (page === PAGES.wide) {
    three(4, top + 4, 25, 33);
    wrap(told, 208).slice(0, 3).forEach((line, i) => write(s, line, 90, top + 5 + i * 11, 15));
    button(s, 306, top + 4, 117, 16, { text: action });
    [place, 'Menu', 'Views'].forEach((text, i) => button(s, 306 + i * 39, top + 21, 39, 16, { text }));
    return;
  }
  wrap(told, 181).slice(0, 4).forEach((line, i) => write(s, line, 7, top + 5 + i * 11, 15));
  three(3, top + 52, 28, 23);
  button(s, 92, top + 52, 100, 23, { text: action });
  [place, 'Menu', 'Views'].forEach((text, i) => button(s, 3 + i * 63, top + 76, 63, 23, { text }));
}

const elbowOf = (side, [x], { width, height }) => {
  const out_ = side === 'right' ? 1 : -1;
  return [width / 2 + out_ * width * 0.2 + (x - width / 2) * 0.62 + out_ * 18, height + 46];
};

function desk(name) {
  const page = PAGES[name];
  const frame = frameOf(page);
  const s = createScreen(page.width, page.height);
  const at = (column, row) => [frame.x + column * SQUARE, frame.y + row * SQUARE];
  const isWide = name !== 'upright';
  drawDesk(s, frame, { lamp: true, bulb: false, radio: false, beat: 1, beats: [true, false, false] });
  const his = at(...(isWide ? [10, 3] : [4, 5]));
  drawMat(s, ...his);
  const lies = isWide
    ? { Basin: [2, 0], Bowl: [18, 0], Towel: [6, 6], Brush: [18, 7], Spoon: [17, 5] }
    : { Basin: [0, 0], Bowl: [8, 0], Towel: [0, 8], Brush: [6, 11] };
  for (const [thing, spot] of Object.entries(lies)) THINGS[thing].draw(s, ...at(...spot), { beat: 1 });
  drawHim(s, his[0] + 32, his[1] + 32, { bands: { Hunger: 'low', Dirt: 'middle', Tangle: 'low', Fatigue: 'low' }, wet: true }, { beat: 1, look: [0.75, 0.35], suds: 1 });
  // The sponge at his side, the hand under it.
  const sponge = [his[0] + 57, his[1] + 14];
  THINGS.Sponge.draw(s, ...sponge, { wet: true, isHeld: true });
  const grip = handAt(POSES.grip, 'right', [sponge[0] + 31, sponge[1] + 12]);
  drawHand(s, 'right', grip, POSES.grip, { elbow: elbowOf('right', grip, frame) });
  const rest = [isWide ? 66 : 26, frame.height - 12];
  drawHand(s, 'left', rest, POSES.rest, { elbow: elbowOf('left', rest, frame) });
  const light = lightOf(s, frame, [[his[0] + 26, his[1] + 24, isWide ? 164 : 124, isWide ? 116 : 122, 0.17]]);
  panel(s, page, frame.height, { told: 'The sponge squelches over him, in suds. Grey water runs down. There is still dirt on him.', place: 'Desk', action: page === PAGES.flat ? 'Put down' : 'Put the sponge down' });
  if (page === PAGES.flat) lit(light, s, frame);
  const { day, dark } = palettes({ skin: 'beige', vision: 'toma', period: 'evening' });
  writePng(join(out, `hands-desk${{ wide: '', upright: '-390', flat: '-844' }[name]}.png`), s, [day, dark], { light, scale: page.scale });
}

function bed(name) {
  const page = PAGES[name];
  const frame = frameOf(page);
  const s = createScreen(page.width, page.height);
  const at = (column, row) => [frame.x + column * SQUARE, frame.y + row * SQUARE];
  const isWide = name !== 'upright';
  const his = at(...(isWide ? [10, 3] : [4, 5]));
  drawBed(s, frame, { night: true, bulb: false, beats: [true, true, false, false] }, [his[0] + 32, his[1] + 36]);
  const lies = isWide
    ? { Pillow: [16, 0], Rabbit: [7, 2], Musicbox: [2, 3], Flashlight: [21, 6], Bottle: [4, 6] }
    : { Pillow: [0, 0], Rabbit: [10, 3], Musicbox: [8, 0], Flashlight: [0, 8], Bottle: [0, 5] };
  for (const [thing, spot] of Object.entries(lies)) THINGS[thing].draw(s, ...at(...spot), {});
  drawHim(s, his[0] + 32, his[1] + 32, { bands: { Hunger: 'low', Dirt: 'low', Tangle: 'low', Fatigue: 'high' } }, { beat: 1, look: [0.2, 0.5] });
  const blanket = isWide ? at(15, 6) : at(7, 9);
  THINGS.Blanket.draw(s, ...blanket, { isHeld: true });
  const grip = handAt(POSES.grip, 'right', [blanket[0] + 33, blanket[1] + 12]);
  drawHand(s, 'right', grip, POSES.grip, { elbow: elbowOf('right', grip, frame) });
  const stroke = handAt(POSES.stroke, 'left', [his[0] + 10, his[1] + 44]);
  drawHand(s, 'left', stroke, POSES.stroke, { elbow: elbowOf('left', stroke, frame) });
  const light = lightOf(s, frame, [[frame.width - (isWide ? 44 : 30), 30, isWide ? 372 : 205, isWide ? 240 : 330, 0.2]]);
  panel(s, page, frame.height, { told: 'You run your hand over him. He is warm, a little sticky, and he coos.', place: 'Bed', action: page === PAGES.flat ? 'Tuck in' : 'Tuck Gotchii in' });
  if (page === PAGES.flat) lit(light, s, frame);
  const { day, dark } = palettes({ skin: 'beige', vision: 'toma', period: 'night' });
  writePng(join(out, `hands-bed${{ wide: '', upright: '-390', flat: '-844' }[name]}.png`), s, [day, dark], { light, scale: page.scale });
}

for (const name of Object.keys(PAGES)) {
  desk(name);
  bed(name);
}
console.log(`written to ${out}`);
