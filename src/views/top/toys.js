/**
 * What lies at the window, on the trunk and on the rug, seen from above (docs/VIEWS.md part 11): each as those of things.js, { squares, draw(screen, x, y, how) }, and
 * the shade under each.
 */
import { BARE, CARD, pixelsOf } from '../../game/photos.js';
import { BLANK, SHEET } from '../../game/sheet.js';
import { INKS } from '../../util/inks.js';
import { shadow, slab, solid } from './solid.js';

const WOOD = [0, 1, 2, 3];
const RED = [4, 4, 5, 6];
const CREAM = [6, 6, 7, 7];
const BLUE = [12, 13, 14, 15];
/** A slab of these colours at [left, top, wide, high]. */
const block = (s, [left, top, wide, high], ramp, how = {}, steps = [0.3, 0.55, 0.92]) => solid(s, [left, top, left + wide + 1, top + high + 1], slab(left, top, wide, high, { corner: 3, edge: 4, thick: 4, ...how }), { ramp, steps });
const ball = (s, cx, cy, r, ramp, steps = [0.3, 0.6, 0.95]) => solid(s, [cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1], (px, py) => (([d]) => (d >= 1 ? null : Math.sqrt(1 - d) * r))([((px - cx) / r) ** 2 + ((py - cy) / r) ** 2]), { ramp, steps });

/** A photo from above, from dark to light. */
const BROWNS = [0, 1, 2, 3, 7];
/** The inks of the markers, in the colours there are here. */
const PENS = [[12, 13, 13, 14], [4, 5, 5, 6], [12, 14, 14, 15], [0, 0, 12, 13]].slice(0, INKS.length);

export const SHADES = {
  Mister: [18, 27, 14, 6], Handfan: [18, 27, 13, 5], Magnifier: [34, 25, 32, 7], Globe: [18, 27, 14, 6], Comb: [26, 22, 23, 6], Scissors: [26, 24, 23, 7], Camera: [26, 27, 23, 6],
  Ball: [18, 25, 14, 7], Photo: [17, 27, 13, 5], Markers: [26, 23, 22, 6], Paper: [27, 40, 24, 8], Controller: [26, 25, 23, 6], Controllertwo: [26, 25, 23, 6],
};

function controller(s, x, y, { isBitten = false, isHeld = false } = {}) {
  if (!isHeld) shadow(s, x + 26, y + 25, 23, 6);
  const [left, top] = [x + 2, y + 5];
  s.line(left + 24, top, left + 27, top - 6, 0, 2);
  const shape = slab(left, top, 43, 21, { corner: 9, edge: 6, thick: 6 });
  // A corner of his is bitten off.
  const bite = (px, py) => isBitten && [[41, 2], [43, 8], [36, -1]].some(([bx, by]) => Math.hypot(px - left - bx, py - top - by) < 5);
  solid(s, [left, top, left + 44, top + 22], (px, py) => (bite(px, py) ? null : shape(px, py)), { ramp: isBitten ? [4, 5, 6, 7] : [12, 13, 14, 15], steps: [0.3, 0.6, 1.2] });
  s.rect(left + 7, top + 8, 9, 3, 0);
  s.rect(left + 10, top + 5, 3, 9, 0);
  for (const dx of [19, 24]) s.rect(left + dx, top + 11, 3, 1, 0);
  for (const [dx, dy, colour] of [[31, 11, 5], [36, 8, 3]]) {
    s.disc(left + dx, top + dy, 3, 3, 0);
    s.disc(left + dx, top + dy, 2, 2, isBitten && colour === 5 ? 14 : colour);
  }
}

export const TOYS = {
  Mister: {
    squares: [2, 2],
    draw(s, x, y, { isHeld = false } = {}) {
      if (!isHeld) shadow(s, x + 18, y + 27, 14, 6);
      block(s, [x + 7, y + 2, 19, 27], CREAM, { corner: 6, edge: 7, thick: 7 });
      block(s, [x + 12, y - 6, 9, 9], CREAM);
      // The head with its nozzle to the left, the trigger under it.
      block(s, [x + 4, y - 14, 20, 9], RED);
      s.rect(x + 1, y - 12, 4, 4, 0);
      s.rect(x + 2, y - 11, 2, 2, 7);
      s.line(x + 9, y - 5, x + 6, y + 2, 0, 3);
      s.line(x + 9, y - 5, x + 7, y + 1, 5, 1);
      // The leaf on its label.
      s.rect(x + 9, y + 10, 14, 11, 7);
      for (const [dx, dy, wide] of [[14, 11, 3], [12, 12, 6], [11, 13, 8], [11, 14, 8], [12, 15, 6], [13, 16, 4], [15, 17, 1], [15, 18, 1]]) s.rect(x + dx, y + dy, wide, 1, 14);
      for (let i = 0; i < 5; i++) s.put(x + 15, y + 12 + i, 13);
    },
  },
  Handfan: {
    squares: [2, 2],
    // turn: how far its blades are round, in sixths.
    draw(s, x, y, { on = false, turn = 0, isHeld = false } = {}) {
      if (!isHeld) shadow(s, x + 18, y + 27, 13, 5);
      const [cx, cy] = [x + 16, y];
      block(s, [x + 6, y + 21, 20, 8], CREAM, { corner: 4 });
      block(s, [x + 12, y + 11, 8, 13], CREAM);
      s.rect(x + 14, y + 16, 4, 2, on ? 3 : 5);
      s.disc(cx, cy, 14, 14, 0);
      s.disc(cx, cy, 13, 13, 7);
      s.disc(cx, cy, 11, 11, 13);
      for (let i = 0; i < 3; i++) {
        const a = ((i * 2 + turn) * Math.PI) / 3;
        s.disc(cx + Math.cos(a) * 5.6, cy + Math.sin(a) * 5.6, 4.6, 4.6, on ? 14 : 15);
        if (!on) s.disc(cx + Math.cos(a + 0.35) * 6.4, cy + Math.sin(a + 0.35) * 6.4, 2.4, 2.4, 14);
      }
      s.disc(cx, cy, 2.6, 2.6, 0);
      s.put(cx - 1, cy - 1, 5);
      for (const [a, b] of [[-9, -5], [5, 9]]) for (let i = a; i <= b; i++) s.put(cx + i, cy, 7);
    },
  },
  Magnifier: {
    squares: [4, 2],
    draw(s, x, y, { isHeld = false } = {}) {
      if (!isHeld) shadow(s, x + 34, y + 25, 32, 7);
      const [cx, cy] = [x + 16, y + 15];
      block(s, [x + 33, y + 11, 29, 8], WOOD, { corner: 4, edge: 4 });
      block(s, [x + 28, y + 12, 7, 6], [1, 2, 3, 7], { corner: 1 });
      s.disc(cx, cy, 15, 14.4, 0);
      s.disc(cx, cy, 14, 13.4, 3);
      s.disc(cx + 0.6, cy + 0.6, 12.4, 11.8, 2);
      s.disc(cx, cy, 11.4, 10.8, 0);
      s.disc(cx, cy, 10.6, 10, 14);
      s.disc(cx + 2, cy + 2, 7.6, 7, 15);
      for (const [dx, dy, wide] of [[-6, -6, 5], [-7, -5, 3], [-8, -4, 2]]) s.rect(cx + dx, cy + dy, wide, 1, 7);
    },
  },
  Globe: {
    squares: [2, 2],
    // snow: 0..1, how much of it is in the air.
    draw(s, x, y, { snow = 0, beat = 0, isHeld = false } = {}) {
      if (!isHeld) shadow(s, x + 18, y + 27, 14, 6);
      const [cx, cy] = [x + 16, y + 5];
      block(s, [x + 5, y + 17, 22, 12], [1, 2, 3, 7], { corner: 3 });
      s.disc(cx, cy, 15, 15, 0);
      s.disc(cx, cy, 14, 14, 13);
      s.disc(cx + 1, cy + 1, 12, 12, 14);
      // The snow on the ground, the house with its light on.
      for (let j = 7; j < 14; j++) (([half]) => s.rect(Math.round(cx - half), cy + j, Math.round(half * 2), 1, j === 7 ? 15 : 7))([Math.sqrt(Math.max(0, 13.4 ** 2 - j ** 2))]);
      s.rect(cx - 5, cy, 11, 9, 0);
      s.rect(cx - 4, cy + 1, 9, 7, 2);
      for (let j = 0; j < 6; j++) s.rect(cx - 1 - j, cy - 5 + j, 3 + j * 2, 1, j === 5 ? 0 : 4);
      s.rect(cx - 3, cy + 3, 3, 3, 3);
      s.rect(cx + 2, cy + 3, 2, 5, 12);
      s.rect(cx - 4, cy - 1, 3, 1, 7);
      for (let i = 0; i < Math.round(4 + snow * 18); i++) {
        const [dx, dy] = [((i * 37) % 23) - 11, (((i * 53) % 19) + Math.round(beat * snow * 4)) % 19 - 11];
        if (Math.hypot(dx, dy) < 12.4) s.put(cx + dx, cy + dy, 7);
      }
      for (const [dx, dy, wide] of [[-7, -11, 4], [-9, -9, 2], [-10, -8, 1]]) s.rect(cx + dx, cy + dy, wide, 1, 7);
    },
  },
  Comb: {
    squares: [3, 2],
    draw(s, x, y, { isHeld = false } = {}) {
      if (!isHeld) shadow(s, x + 26, y + 22, 23, 6);
      for (let i = 0; i < 10; i++) {
        const long = i === 6 ? 7 : 12;
        s.rect(x + 3 + i * 3, y + 14, 2, long, 0);
        s.rect(x + 3 + i * 3, y + 14, 1, long - 1, i % 2 ? 6 : 5);
      }
      block(s, [x + 1, y + 6, 45, 10], [4, 5, 6, 7], { corner: 4 });
    },
  },
  Scissors: {
    squares: [3, 2],
    draw(s, x, y, { isHeld = false } = {}) {
      if (!isHeld) shadow(s, x + 26, y + 24, 23, 7);
      for (const [y0, y1, ry, light] of [[8, 18, 23, 15], [20, 14, 7, 14]]) {
        s.line(x + 3, y + y0, x + 27, y + y1, 0, 5);
        s.line(x + 3, y + y0, x + 27, y + y1, light, 3);
        s.line(x + 26, y + y1, x + 32, y + ry - (ry > 15 ? 2 : -2), 0, 5);
        s.line(x + 26, y + y1, x + 32, y + ry - (ry > 15 ? 2 : -2), 3, 3);
        s.disc(x + 38, y + ry, 8, 6.4, 0);
        s.disc(x + 38, y + ry, 7, 5.4, 3);
        s.disc(x + 38.6, y + ry + 0.6, 6, 4.4, 2);
        s.disc(x + 38, y + ry, 4.4, 2.8, 0);
      }
      s.disc(x + 25, y + 16, 1.6, 1.6, 0);
    },
  },
  Camera: {
    squares: [3, 2],
    draw(s, x, y, { isHeld = false } = {}) {
      if (!isHeld) shadow(s, x + 26, y + 27, 23, 6);
      block(s, [x + 2, y - 5, 43, 34], CREAM, { corner: 6, edge: 5, thick: 5 }, [0.3, 0.6, 1.2]);
      // Where the photo comes out, the flash, the finder, the stripes, the button.
      s.rect(x + 9, y - 3, 28, 2, 0);
      s.box(x + 6, y + 2, 10, 7, 15, 0);
      s.box(x + 34, y + 2, 7, 5, 12, 0);
      for (const [dx, colour] of [[0, 5], [2, 3], [4, 14]]) s.rect(x + 21 + dx, y, 2, 28, colour);
      s.disc(x + 24, y + 15, 11, 10.4, 0);
      s.disc(x + 24, y + 15, 9.6, 9, 13);
      s.disc(x + 24, y + 15, 7, 6.4, 0);
      s.disc(x + 24, y + 15, 5, 4.6, 12);
      s.rect(x + 20, y + 12, 3, 2, 15);
      s.disc(x + 39, y + 14, 3, 3, 0);
      s.disc(x + 39, y + 14, 2, 2, 5);
    },
  },
  Ball: {
    squares: [2, 2],
    draw(s, x, y, { isHeld = false } = {}) {
      if (!isHeld) shadow(s, x + 18, y + 25, 14, 7);
      ball(s, x + 16, y + 15, 14, RED);
      for (let i = -13; i <= 13; i++) {
        const py = Math.round(y + 17 + Math.sqrt(Math.max(0, 169 - i * i)) * 0.24);
        for (const more of [0, 1, 2]) if (s.get(x + 16 + i, py + more) !== 0) s.put(x + 16 + i, py + more, more < 2 ? 7 : 6);
      }
      s.rect(x + 9, y + 6, 4, 2, 7);
      s.rect(x + 8, y + 8, 2, 2, 7);
    },
  },
  Markers: {
    squares: [3, 2],
    // colour: which of them is open.
    draw(s, x, y, { colour = 0, isHeld = false } = {}) {
      if (!isHeld) shadow(s, x + 26, y + 23, 22, 6);
      PENS.forEach((ramp, i) => {
        const [left, top] = [x + 5 - (i === colour ? 4 : 0), y + 3 + i * 6];
        block(s, [left + 5, top, 36, 6], CREAM, { corner: 2, edge: 3, thick: 3 });
        s.rect(left + 34, top + 1, 6, 5, ramp[1]);
        if (i !== colour) block(s, [left, top, 14, 6], ramp, { corner: 2, edge: 3, thick: 3 });
        else {
          s.rect(left + 2, top + 1, 5, 4, 0);
          s.rect(left, top + 2, 4, 2, ramp[1]);
        }
      });
      s.rect(x + 25, y + 2, 4, 26, 0);
      s.rect(x + 26, y + 2, 2, 25, 2);
    },
  },
  Paper: {
    squares: [3, 3],
    // marks: what is drawn on it (src/game/sheet.js), or null.
    draw(s, x, y, { marks = null, isHeld = false } = {}) {
      if (!isHeld) shadow(s, x + 27, y + 40, 24, 8);
      s.box(x + 4, y + 5, 40, 41, 6, 0);
      s.box(x + 1, y + 2, 41, 41, 7, 0);
      for (let j = 7; j < 38; j += 6) s.rect(x + 4, y + 2 + j, 35, 1, 15);
      s.rect(x + 8, y + 4, 1, 37, 6);
      const [wide, high] = [38 / SHEET[0], 38 / SHEET[1]];
      if (marks && marks !== BLANK) [...marks].forEach((one, i) => one !== '.' && (([c, r]) => s.rect(Math.round(x + 3 + c * wide), Math.round(y + 4 + r * high), 2, 2, PENS[one][1]))([i % SHEET[0], Math.floor(i / SHEET[0])]));
    },
  },
  Photo: {
    squares: [2, 2],
    // isGrey: nothing is seen on it yet; one: { picture, marks }, a pixel for every one and a half of it.
    draw(s, x, y, { isGrey = false, one = null, isHeld = false } = {}) {
      if (!isHeld) shadow(s, x + 17, y + 27, 13, 5);
      s.box(x + 4, y + 1, 25, 27, 7, 0);
      const pixels = one?.picture && !isGrey ? pixelsOf(one.picture) : null;
      s.rect(x + 7, y + 4, 20, 20, 13);
      if (pixels) for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) (([r, g, b]) => s.put(x + 7 + i, y + 4 + j, BROWNS[Math.min(4, Math.floor((r * 0.3 + g * 0.6 + b * 0.1) / 48))]))(pixels[Math.floor(j * 1.6) * 32 + Math.floor(i * 1.6)]);
      if (one && one.marks !== BARE) [...one.marks].forEach((mark, i) => mark !== '.' && s.put(Math.round(x + 5 + ((i % CARD[0]) * 23) / CARD[0]), Math.round(y + 2 + (Math.floor(i / CARD[0]) * 25) / CARD[1]), PENS[mark][1]));
    },
  },
  Controller: { squares: [3, 2], draw: controller },
  Controllertwo: { squares: [3, 2], draw: (s, x, y, how) => controller(s, x, y, { ...how, isBitten: true }) },
};
