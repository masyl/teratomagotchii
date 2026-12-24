/**
 * The lid of the trunk from above, before the mirror in the wardrobe's open door. The glass is fogged from edge to edge above; under the fog it shows the lid and
 * what is on it, smaller and the other way round: Gotchii's back, things, the tips of a hand that comes close. Of who stands before it, nothing.
 */
import { drawWall, leafHigh } from './desk.js';
import { BACK, EDGE } from './grid.js';
import { drawHand } from './hands.js';
import { drawHisBack } from './him.js';
import { CLEAR } from './palette.js';
import { createScreen, dithers } from './screen.js';
import { photo } from './wall.js';

/** What is in it is so much smaller. */
const SMALL = 2 / 3;
/** The tips of a hand are in it from so near on, and no more of the hand than so far from its foremost pixel, px. */
const NEAR = 32;
const TIPS = 20;

const sizeOf = ({ width, columns }) => (columns > 16 ? { left: Math.round(width / 2) - 108, wide: 216 } : { left: Math.round(width / 2) - 62, wide: 124 });
const hoopsOf = ({ x, columns }) => (columns > 16 ? [x + 24, x + 136, x + 248, x + 360] : [x + 12, x + 172]);
const photosAt = (frame) => (({ left, wide }) => [left + wide - 20, Math.max(1, frame.y - BACK - 52)])(sizeOf(frame));
/** The glass, and how far down the fog is whole: { box: [x, y, wide, high], fog }. */
export const glassOf = (frame) => (({ left, wide }, back) => ({ box: [left, 0, wide, back - 6], fog: Math.floor(back * 0.22) }))(sizeOf(frame), frame.y - BACK);
/** The fog: whole over the upper fifth and more, gone at half the height. It has no other shape. */
const isFogged = (back, x, y) => dithers(x, y, 1.02 - (y - back * 0.22) / (back * 0.3));

/** As deskWall. */
export function mirrorWall(frame, { beats = null } = {}) {
  const back = frame.y - BACK;
  const { left, wide } = sizeOf(frame);
  const all = [];
  const add = (id, thing, at, ...boxes) => all.push({ id, thing, at, boxes });
  add('glass-mirror', 'Mirror', null, [left + 26, 2, wide - 52, back - 8]);
  add('stickers', null, null, [left + 2, Math.max(0, back - 46), 22, 40]);
  const [px, py] = photosAt(frame);
  add('photos', null, null, [px, py, 23, 43]);
  add('wardrobe', null, null, [Math.max(0, left - 60), 2, Math.min(52, left - 8), back - 6]);
  if (beats) {
    const x = Math.min(frame.width - 37, left + wide + 8);
    add('story', null, [x, Math.max(6, back - 44)], [x - 1, Math.max(4, back - 46), 36, leafHigh(beats) + 3]);
  }
  return all;
}

export function drawMirror(s, frame, how) {
  const { width, height, y: gy } = frame;
  const back = gy - BACK;
  const { left, wide } = sizeOf(frame);
  // The door of the wardrobe, its boards, the dark beside it.
  s.rect(0, 0, width, back, 2);
  for (let x = 6; x < width; x += 26) {
    s.rect(x, 0, 1, back, 1);
    s.rect(x + 1, 0, 1, back, 3);
  }
  for (let i = 0; i < width / 5; i++) s.rect((i * 53) % width, (i * 29) % back, 1, 4 + (i % 6), 1);
  // The frame and the glass: one level bank of fog, its lower edge a dither, clear glass under it.
  s.box(left - 6, -2, wide + 12, back + 2, 3, 0);
  s.rect(left - 4, 0, 2, back - 2, 7);
  s.rect(left - 6, back - 7, wide + 12, 1, 0);
  s.rect(left - 5, back - 6, wide + 10, 5, 2);
  s.rect(left - 5, back - 6, wide + 10, 1, 3);
  s.box(left, -2, wide, back - 4, 14, 0);
  // What is before it: the leather of the lid, a hoop, darker the farther away it is.
  const foot = back - 8;
  for (let y = 0; y <= foot; y++) for (let x = left + 1; x < left + wide - 1; x++) s.put(x, y, (foot - y) < back * 0.3 ? (dithers(x, y, 0.3) ? 1 : 4) : dithers(x, y, 0.5) ? 13 : 4);
  for (const x of hoopsOf(frame)) for (let y = Math.round(back * 0.2); y <= foot; y++) {
    const at = Math.round(width / 2 + (x - width / 2) * SMALL * (1 - (foot - y) * 0.004));
    if (at < left + 8 || at > left + wide - 8) continue;
    s.rect(at - 6, y, 12, 1, 0);
    s.rect(at - 5, y, 10, 1, 2);
    s.put(at + 4, y, 3);
  }
  s.rect(left + 1, foot, wide - 2, 1, 0);
  for (let y = 0; y <= foot; y++) for (let x = left + 1; x < left + wide - 1; x++) if (isFogged(back, x, y)) s.put(x, y, 15);
  // Stickers down one edge: a fried egg, a fish, a moon.
  const at = Math.max(6, back - 40);
  s.disc(left + 9, at + 2, 6, 5, 0);
  s.disc(left + 9, at + 2, 5, 4, 7);
  s.disc(left + 8, at + 2, 2, 2, 3);
  s.disc(left + 11, at + 14, 6, 4, 0);
  s.disc(left + 11, at + 14, 5, 3, 5);
  s.rect(left + 3, at + 12, 3, 5, 5);
  s.put(left + 13, at + 13, 7);
  const [mx, my] = [left + 9, at + 25];
  for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) {
    const [d, off] = [Math.hypot(i, j), Math.hypot(i - 3.4, j + 1.2)];
    if (d <= 6.2 && off >= 4) s.put(mx + i, my + j, d > 5.1 || off < 4.9 ? 0 : 3);
  }
  // Two photos of Gotchii stuck behind the frame on the other side.
  const [px, py] = photosAt(frame);
  photo(s, px, py);
  photo(s, px + 3, py + 21, true);
  // The lid: dark leather between its hoops of wood, brass at the corners.
  s.rect(0, back, width, height - back, 4);
  for (let y = back; y < height - EDGE; y++) for (let x = 0; x < width; x++) if (dithers(x, y, 0.16 + 0.12 * Math.sin(x / 31) * Math.sin(y / 17)) || (x * 7 + y * 13) % 61 === 0) s.put(x, y, 1);
  for (const x of hoopsOf(frame)) {
    s.rect(x - 9, back, 18, height - back, 0);
    s.rect(x - 8, back, 16, height - back, 2);
    s.rect(x - 8, back, 2, height - back, 3);
    s.rect(x + 6, back, 2, height - back, 1);
    for (let y = back + 14; y < height - 16; y += 30) {
      s.disc(x, y, 2.6, 2.6, 0);
      s.disc(x, y, 1.6, 1.6, 3);
      s.put(x - 1, y - 1, 7);
    }
  }
  const corner = (x, flip) => {
    for (let k = 0; k < 30; k++) {
      const long = 30 - k;
      s.rect(flip ? x - long : x, height - EDGE - 30 + k, long, 1, k === 0 ? 0 : 3);
      s.put(flip ? x - long : x + long - 1, height - EDGE - 30 + k, 0);
    }
  };
  corner(0, false);
  corner(width, true);
  s.remap(0, back, width, 4, { 4: 0, 1: 0, 2: 1, 3: 2 });
  s.remap(0, back + 4, width, 4, { 4: 0, 1: 0, 2: 1, 3: 2 }, 0.5);
  s.rect(0, height - EDGE, width, 1, 3);
  s.rect(0, height - EDGE + 1, width, 2, 2);
  s.rect(0, height - EDGE + 3, width, 1, 0);
  s.rect(0, height - EDGE + 4, width, EDGE - 4, 4);
  s.box(Math.round(width / 2) - 13, height - EDGE - 5, 26, 14, 3, 0);
  s.rect(Math.round(width / 2) - 2, height - EDGE, 4, 5, 0);
  drawWall(s, mirrorWall(frame, how), how);
}

/**
 * What the glass shows of the lid now, over the ground and under its fog. things: [{ picture (things.js), x, y, foot }] from far to near, as they lie on the
 * lid, foot: the px of their near edge; gotchii: { at: [x, y] his middle, him, beat } or null; hands: as in scene.js.
 */
export function reflect(s, frame, { things, gotchii, hands }) {
  const back = frame.y - BACK;
  const { left, wide } = sizeOf(frame);
  const foot = back - 9;
  const glass = createScreen(frame.width, back);
  const across = (x) => frame.width / 2 + (x - frame.width / 2) * SMALL;
  /** How far up its foot is: the farther from the glass, the higher in it. */
  const up = (y) => foot - Math.max(0, y - back) * 0.05;
  const all = things.map((thing) => ({ far: thing.foot, draw: () => {
    const { picture } = thing;
    const [x, y] = [thing.x + picture.at[0], thing.y + picture.at[1]];
    const [w, h] = [Math.round(picture.width * SMALL), Math.max(3, Math.round(picture.height * 0.42))];
    const [x0, y0] = [Math.round(across(x + picture.width / 2) - w / 2), Math.round(up(y + picture.height / 2)) - h];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      // Upside down: what is near the hand is far in the glass.
      const colour = picture.data[Math.floor(((h - 1 - j + 0.5) / h) * picture.height) * picture.width + Math.floor(((i + 0.5) / w) * picture.width)];
      if (colour !== CLEAR) glass.put(x0 + i, y0 + j, colour);
    }
  } }));
  if (gotchii) all.push({ far: gotchii.at[1] + 24, draw: () => drawHisBack(glass, across(gotchii.at[0]), up(gotchii.at[1] + 24), gotchii.him, { scale: SMALL, beat: gotchii.beat }) });
  for (const { draw } of all.sort((a, b) => b.far - a.far)) draw();
  for (const { side, at, pose, elbow } of hands) {
    const hand = createScreen(frame.width, frame.height);
    drawHand(hand, side, at, pose, { elbow });
    // Its foremost pixel, and what is close to that.
    const first = hand.data.findIndex((colour) => colour !== CLEAR);
    if (first < 0) continue;
    const tip = Math.floor(first / frame.width);
    if (tip > back + NEAR) continue;
    const from = Math.max(tip, back - 6);
    for (let y = from; y < tip + TIPS; y++) for (let x = 0; x < frame.width; x++) {
      const colour = hand.get(x, y);
      const share = Math.min(1, (1.25 * (tip + TIPS - y)) / TIPS) * Math.min(1, (1.3 * (back + NEAR - tip)) / NEAR);
      const [gx, gy] = [Math.round(across(x)), Math.round(foot - Math.max(0, tip - back) * 0.3 - (y - from) * SMALL)];
      if (colour !== CLEAR && dithers(gx, gy, share)) glass.put(gx, gy, colour);
    }
  }
  for (let y = 0; y < back - 8; y++) for (let x = left + 1; x < left + wide - 1; x++) {
    const colour = glass.get(x, y);
    // Not over the stickers, not over the photos, and nothing through the fog.
    if (colour !== CLEAR && x > left + 19 && x < left + wide - 21 && !isFogged(back, x, y)) s.put(x, y, colour);
  }
}
