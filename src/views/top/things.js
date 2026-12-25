/**
 * What lies about and what a hand takes, from close by. Each is drawn into its squares, [x, y] their top left, 16 px a square: { squares: [across, down],
 * draw(screen, x, y, how) }. Nothing here knows of the game: `how` says what is so (wet, full, lit).
 */
import { checks, drawCover, WOOL } from './cover.js';
import { drawHat, drawSock, wearHat, wearSock } from './clothes.js';
import { kindOf, SQUARE, squaresOf } from './grid.js';
import { CLEAR } from './palette.js';
import { createScreen, dithers } from './screen.js';
import { shadow, slab, solid } from './solid.js';
import { SHADES as TOY_SHADES, TOYS } from './toys.js';

/** A round vessel seen from above and a little from the front. body: four colours of its side, dark to light; rim: [colour, its light]. */
function vessel(s, cx, cy, rx, ry, deep, { body, rim, wall = 3, foot = 0.72 }) {
  shadow(s, cx + 5, cy + deep + ry * 0.35, rx * 1.02, ry * 0.82);
  const bottom = cy + deep;
  for (let y = Math.floor(cy); y <= bottom + ry * foot; y++) {
    // Its side narrows to the foot.
    const part = Math.min(1, Math.max(0, (y - cy) / (deep + ry * foot * 0.6)));
    const across = rx * (1 - (1 - foot) * part);
    const round = y <= bottom ? 1 : Math.sqrt(Math.max(0, 1 - ((y - bottom) / (ry * foot)) ** 2));
    const wide = across * round;
    for (let x = Math.floor(cx - wide); x < cx + wide; x++) {
      const t = (x + 0.5 - cx) / rx;
      const isEdge = Math.abs(x + 0.5 - cx) > wide - 1.1 || y >= Math.floor(bottom + ry * foot);
      const light = 0.78 - Math.max(0, t) * 0.75 - Math.max(0, -t - 0.55) * 0.7 - part * 0.12;
      const tone = light > 0.72 + (dithers(x, y, 0.5) ? 0.04 : -0.04) ? 3 : light > 0.5 + (dithers(x, y, 0.5) ? 0.06 : -0.06) ? 2 : light > 0.22 + (dithers(x, y, 0.5) ? 0.06 : -0.06) ? 1 : 0;
      s.put(x, y, isEdge ? 0 : body[tone]);
    }
  }
  s.disc(cx, cy, rx + 1, ry + 1, 0);
  s.disc(cx, cy, rx, ry, rim[0]);
  // The light runs along the rim's far left.
  for (let a = 150; a < 285; a += 1.5) s.put(Math.floor(cx + Math.cos((a * Math.PI) / 180) * (rx - 1)), Math.floor(cy + Math.sin((a * Math.PI) / 180) * (ry - 1)), rim[1]);
  s.disc(cx, cy, rx - wall, ry - wall + 0.4, 0);
}

const drop = (s, x, y) => {
  s.rect(x, y, 2, 3, 14);
  s.put(x, y, 15);
};

export const THINGS = {
  Sponge: {
    squares: [3, 2],
    draw(s, x, y, { wet = false, isHeld = false } = {}) {
      const [left, top] = [x + 2, y + 3];
      if (!isHeld) shadow(s, x + 26, y + 26, 24, 8);
      const side = wet ? [0, 1, 1, 2] : [0, 1, 2, 2];
      const face = wet ? [1, 2, 2, 3] : [1, 2, 3, 3];
      solid(s, [left, top, left + 43, top + 28], slab(left, top, 43, 27, { corner: 7, edge: 3 }), { ramp: side, steps: [0.2, 0.5, 0.9] });
      solid(s, [left, top, left + 43, top + 21], slab(left, top, 43, 20, { corner: 7, edge: 4, thick: 4 }), { ramp: face, line: null, steps: [0.35, 0.62, 0.8] });
      // Its holes: large ones with a lit lower edge, small ones between.
      for (const [hx, hy, r] of [[8, 6, 2], [17, 11, 2.4], [28, 5, 1.8], [35, 12, 2.2], [24, 15, 1.4], [11, 14, 1.5], [37, 5, 1.2], [20, 4, 1.2]]) {
        s.disc(left + hx, top + hy, r, r * 0.8, 1);
        s.rect(Math.round(left + hx - 1), Math.round(top + hy + r * 0.8), 2, 1, wet ? 3 : 7);
      }
      for (const [hx, hy] of [[5, 11], [14, 7], [22, 9], [31, 10], [30, 16], [16, 17], [38, 9], [12, 3], [33, 3]]) s.put(left + hx, top + hy, 2 - Number(wet));
      for (const hx of [6, 13, 19, 27, 34, 39]) s.rect(left + hx, top + 23 + (hx % 3), 2, 1, 0);
      if (!wet) return;
      for (const [hx, hy] of [[4, 28], [18, 30], [33, 27]]) drop(s, left + hx, top + hy);
      for (const [hx, hy, r] of [[3, 3, 2.6], [7, 0, 2], [0, 8, 2], [13, 1, 1.5]]) {
        s.disc(left + hx, top + hy, r + 0.8, r + 0.8, 14);
        s.disc(left + hx, top + hy, r, r, 7);
      }
    },
  },
  Basin: {
    squares: [5, 5],
    draw(s, x, y, { beat = 0 } = {}) {
      const [cx, cy, rx, ry] = [x + 40, y + 31, 38, 27];
      vessel(s, cx, cy, rx, ry, 20, { body: [5, 6, 7, 7], rim: [13, 14], wall: 4 });
      // The far inner wall, then the water with the light on it.
      s.disc(cx, cy, rx - 5, ry - 4.6, 6);
      s.disc(cx, cy + 1, rx - 6, ry - 6, 7);
      s.disc(cx, cy + 4, rx - 6, ry - 8, 13);
      s.disc(cx, cy + 5, rx - 7, ry - 9, 14);
      s.disc(cx + 6, cy + 9, rx - 17, ry - 17, 14);
      const wave = Math.round(Math.sin(beat));
      for (const [wx, wy, wide] of [[-20, 0, 14], [-10, 4, 20], [6, -2, 12], [2, 9, 16], [-16, 13, 9], [12, 14, 10], [16, 5, 8]]) s.rect(cx + wx + wave, cy + wy + 2, wide, 1, 15);
      s.rect(cx - 21, cy + 1, 9, 2, 7);
      for (const [wx, wy, wide] of [[-24, 8, 7], [8, 17, 12], [20, 0, 6]]) s.rect(cx + wx - wave, cy + wy, wide, 1, 13);
      // Chipped at the rim.
      s.rect(cx + 24, cy + 19, 4, 2, 0);
      s.rect(cx - 12, cy + 34, 3, 2, 13);
    },
  },
  Bowl: {
    squares: [4, 4],
    draw(s, x, y, { beat = 0 } = {}) {
      const [cx, cy, rx, ry] = [x + 32, y + 26, 28, 20];
      vessel(s, cx, cy, rx, ry, 15, { body: [4, 4, 5, 6], rim: [5, 6], wall: 3, foot: 0.62 });
      s.disc(cx, cy, rx - 4, ry - 3.6, 4);
      s.disc(cx, cy + 2, rx - 4.5, ry - 5, 2);
      s.disc(cx, cy + 1.4, rx - 5.5, ry - 6, 3);
      // Mush: lumps and a hollow where the spoon goes.
      for (const [lx, ly, r] of [[-12, -3, 4], [-4, 6, 5], [9, -5, 5], [14, 3, 3.4]]) {
        s.disc(cx + lx, cy + ly + 1.2, r, r * 0.6, 2);
        s.disc(cx + lx - 0.6, cy + ly, r - 0.6, r * 0.5, 3);
        s.rect(Math.round(cx + lx - r * 0.6), Math.round(cy + ly - r * 0.3), 3, 1, 7);
      }
      s.disc(cx + 2, cy, 4, 1.6, 2);
      for (const lx of [-9, 1, 10]) {
        const up = (beat * 2 + lx + 20) % 9;
        s.put(Math.round(cx + lx + Math.sin(beat + lx) * 1.5), Math.round(cy - 14 - up), up > 6 ? 14 : 7);
        s.put(Math.round(cx + lx + Math.sin(beat + lx) * 1.5), Math.round(cy - 13 - up), 7);
      }
    },
  },
  Jar: {
    squares: [2, 2],
    // An open jar of glass; candies: 0..12, round and striped, in six colours.
    draw(s, x, y, { candies = 12 } = {}) {
      const [left, top, wide, high] = [x + 3, y - 9, 26, 39];
      shadow(s, x + 20, y + 27, 16, 6);
      const glass = slab(left, top + 3, wide, high - 3, { corner: 7, edge: 6, thick: 6 });
      solid(s, [left, top, left + wide + 1, top + high + 1], glass, { ramp: [13, 14, 14, 15], steps: [0.3, 0.5, 0.9] });
      s.rect(left + 3, top + high - 6, wide - 6, 2, 15);
      const SWEETS = [[5, 7], [3, 7], [13, 15], [7, 5], [4, 6], [2, 3]];
      for (let i = 0; i < candies; i++) {
        const row = Math.floor(i / 3);
        const [cx, cy] = [left + 6.5 + (i % 3) * 6.4 + (row % 2) * 0.8 - 0.4, top + high - 9 - row * 5.6 - (i % 3 === 1 ? 1 : 0)];
        const [base, stripe] = SWEETS[(i * 5 + row) % 6];
        s.disc(cx, cy, 4.1, 3.9, 0);
        s.disc(cx, cy, 3.1, 2.9, base);
        s.line(Math.round(cx - 2), Math.round(cy + 1), Math.round(cx + 1), Math.round(cy - 2), stripe);
        s.put(Math.round(cx + 1), Math.round(cy + 1), stripe);
      }
      if (!candies) for (const [i, j] of [[7, 5], [10, 6], [12, 5], [15, 6], [18, 5], [11, 7]]) s.put(left + i, top + high - j - 3, 7);
      // The light on the glass, over them; then its lip.
      s.rect(left + 3, top + 10, 1, 19, 15);
      s.rect(left + 4, top + 11, 1, 9, 7);
      s.rect(left + wide - 4, top + 14, 1, 13, 14);
      s.disc(left + wide / 2, top + 4, 12.5, 5, 0);
      s.disc(left + wide / 2, top + 4, 11.5, 4, 15);
      s.disc(left + wide / 2, top + 4.4, 9, 2.6, 0);
      s.disc(left + wide / 2, top + 5, 8, 2, 13);
      s.rect(left + 5, top + 1, 5, 1, 7);
    },
  },
  Towel: {
    squares: [3, 3],
    draw(s, x, y, { isHeld = false } = {}) {
      const [left, top, wide] = [x + 1, y + 3, 46];
      if (!isHeld) shadow(s, x + 27, y + 38, 26, 10);
      // Four layers of cloth at its front, then the top fold.
      for (let i = 3; i >= 0; i--) {
        s.box(left + (i % 2), top + 25 + i * 3, wide - (i % 2), 7, i % 2 ? 6 : 7, 0);
        s.rect(left + 3, top + 30 + i * 3, wide - 8, 1, 6);
      }
      solid(s, [left, top, left + wide, top + 33], slab(left, top, wide - 1, 31, { corner: 4, edge: 4, thick: 4 }), { ramp: [5, 6, 7, 7], steps: [0.2, 0.62, 0.9] });
      for (const [dx, across, colour] of [[7, 3, 5], [12, 1, 5], [32, 1, 5], [35, 3, 5]]) for (let j = 2; j < 29; j++) if (j % 7 !== 5) s.rect(left + dx, top + j, across, 1, colour);
      // Terry: little loops.
      for (let j = 3; j < 28; j += 4) for (let i = 16 + (j % 8); i < 31; i += 6) s.rect(left + i, top + j, 2, 1, 6);
      s.rect(left + 4, top + 29, wide - 9, 1, 6);
    },
  },
  Brush: {
    squares: [5, 2],
    draw(s, x, y, { isHeld = false } = {}) {
      const [left, top] = [x + 1, y + 2];
      if (!isHeld) shadow(s, x + 40, y + 24, 40, 7);
      // The handle, then the head with its cushion and bristles.
      solid(s, [left + 36, top + 8, left + 78, top + 21], slab(left + 36, top + 9, 41, 10, { corner: 5, edge: 5, thick: 5 }), { ramp: [0, 1, 2, 3] });
      s.disc(left + 71, top + 14, 1.8, 1.6, 0);
      solid(s, [left, top + 1, left + 42, top + 28], slab(left, top + 2, 42, 24, { corner: 11, edge: 5, thick: 5 }), { ramp: [0, 1, 2, 3] });
      solid(s, [left + 4, top + 4, left + 38, top + 22], slab(left + 4, top + 4, 34, 17, { corner: 8, edge: 4, thick: 4 }), { ramp: [4, 5, 6, 6], steps: [0.3, 0.7, 1.2] });
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 8; i++) {
          if ((i === 5 && j === 1) || (i === 2 && j === 3)) continue;
          const [bx, by] = [left + 7 + i * 3.8 + (j % 2) * 1.6, top + 5 + j * 4];
          if (Math.hypot((bx - left - 21) / 16, (by - top - 11) / 9) > 1) continue;
          s.rect(Math.round(bx), Math.round(by), 1, 4, 0);
          s.rect(Math.round(bx), Math.round(by), 1, 2, 7);
        }
      }
      // Some of his hair is still in it.
      s.line(left + 12, top + 12, left + 20, top + 9, 1);
      s.line(left + 20, top + 9, left + 27, top + 13, 1);
    },
  },
  Spoon: {
    squares: [5, 2],
    draw(s, x, y, { full = false, isHeld = false } = {}) {
      const [left, top] = [x + 1, y + 6];
      if (!isHeld) shadow(s, x + 38, y + 20, 36, 5);
      const bent = (i) => Math.round(top + 9 - Math.sin((i / 54) * Math.PI) * 2.4);
      for (let i = 0; i < 54; i++) s.rect(left + 21 + i, bent(i) - 2 - Number(i > 42), 1, 5 + 2 * Number(i > 42), 0);
      for (let i = 0; i < 53; i++) {
        s.rect(left + 21 + i, bent(i) - 1 - Number(i > 42), 1, 3 + 2 * Number(i > 42), 14);
        s.put(left + 21 + i, bent(i) - 1 - Number(i > 42), i % 13 > 9 ? 7 : 15);
        s.put(left + 21 + i, bent(i) + 1 + Number(i > 42), 13);
      }
      s.disc(left + 12, top + 9, 12, 9, 0);
      s.disc(left + 12, top + 9, 11, 8, 15);
      s.disc(left + 12.6, top + 9.6, 9, 6.2, 13);
      s.disc(left + 13.4, top + 10.4, 7.6, 5, 14);
      s.rect(left + 15, top + 13, 5, 1, 7);
      if (!full) return;
      s.disc(left + 12, top + 7, 10.6, 7.6, 0);
      s.disc(left + 12, top + 7, 9.6, 6.6, 2);
      s.disc(left + 11, top + 5.6, 8.4, 5.2, 3);
      s.rect(left + 6, top + 2, 6, 1, 7);
      s.rect(left + 5, top + 3, 3, 1, 7);
    },
  },
  // ─── The mirror's ───
  Hat: { squares: [3, 3], draw: drawHat },
  Sock: { squares: [3, 2], draw: drawSock },
  // ─── The mirror's, the window's and the rug's: toys.js ───
  ...TOYS,
  // ─── The bed's ───
  Blanket: {
    squares: [3, 2],
    draw(s, x, y, { isHeld = false } = {}) {
      const [left, top, wide] = [x + 1, y + 1, 46];
      if (!isHeld) shadow(s, x + 26, y + 27, 26, 8);
      // Folded in three: two layers of it are seen at the front, then the top with its checks and the fringe at one end.
      for (let i = 2; i >= 1; i--) solid(s, [left, top + 11 + i * 4, left + wide, top + 24 + i * 4], slab(left + (i % 2), top + 11 + i * 4, wide - 1 - (i % 2), 10, { corner: 4, edge: 4, thick: 4 }), { ramp: [12, 12, 13, 14] });
      const face = slab(left, top, wide - 1, 22, { corner: 5, edge: 5, thick: 4 });
      solid(s, [left, top, left + wide, top + 22], (px, py) => (([h]) => (h === null ? null : h + Math.sin(px / 5 + py / 9) * 0.25))([face(px, py)]), { ramp: WOOL.ramp, steps: [0.3, 0.6, 0.98] });
      checks(s, [left, top, left + wide, top + 22], (px, py) => [px - left + 2, py - top + 2], (px, py) => face(px + 0.5, py + 0.5) !== null);
      for (let j = 3; j < 30; j += 3) s.rect(left + wide - 1, top + j, 4, 1, WOOL.fringe);
    },
  },
  Pillow: {
    squares: [4, 4],
    /** isUp: on its long edge, seen from above. */
    draw(s, x, y, { isUp = false } = {}) {
      const [left, top, wide, high] = isUp ? [x + 1, y + 30, 62, 26] : [x + 1, y + 4, 62, 52];
      shadow(s, x + 35, y + 50, 34, 12);
      const height = (px, py) => {
        const [dx, dy] = [(px - left - wide / 2) / (wide / 2), (py - top - high / 2) / (high / 2)];
        // Four corners that stand out, sides that draw in.
        const [ex, ey] = [Math.abs(dx) + 0.09 * (1 - dy * dy), Math.abs(dy) + 0.1 * (1 - dx * dx)];
        if (ex > 1 || ey > 1) return null;
        const hollow = isUp ? 0 : 3.4 * Math.exp(-(dx * dx * 5 + (dy - 0.05) ** 2 * 7));
        return 15 * ((1 - ex ** 4) * (1 - ey ** 4)) ** 0.42 - hollow;
      };
      // Striped, and the stripes go round with it.
      solid(s, [left, top, left + wide, top + high], height, { ramp: [6, 14, 15, 7], steps: [0.36, 0.66, 0.9], band: 0.14 });
      for (let j = 1; j < high; j++) {
        const dy = (j - high / 2) / (high / 2);
        for (const at of [-0.78, -0.47, -0.16, 0.16, 0.47, 0.78]) {
          const px = Math.round(left + wide / 2 + at * (wide / 2) * (0.93 + 0.07 * dy * dy) + Math.sign(at) * Math.exp(-(dy * dy * 6)) * -1.6);
          for (const more of [0, 1]) if ([7, 15, 14].includes(s.get(px + more, top + j)) && (more || j % 5 !== 4)) s.put(px + more, top + j, s.get(px + more, top + j) === 14 ? 13 : 14);
        }
      }
      // Stood up, the seam runs along the top of it.
      for (let i = 12; i < 52; i += 5) s.rect(left + i, isUp ? top + 12 : top + high - 5, 2, 1, 13);
    },
  },
  Bottle: {
    squares: [3, 2],
    draw(s, x, y, { isHeld = false } = {}) {
      const [left, top] = [x + 1, y + 3];
      if (!isHeld) shadow(s, x + 26, y + 25, 24, 7);
      // The neck with its stopper, then the rubber, fuller in the middle, and the ribs over it.
      solid(s, [left + 32, top + 6, left + 42, top + 20], slab(left + 32, top + 7, 10, 11, { corner: 3, edge: 4, thick: 4 }), { ramp: [4, 4, 5, 6] });
      solid(s, [left + 40, top + 5, left + 47, top + 21], slab(left + 40, top + 6, 6, 13, { corner: 2, edge: 3, thick: 3 }), { ramp: [1, 2, 3, 7] });
      const body = slab(left, top, 36, 25, { corner: 9, edge: 9, thick: 9 });
      solid(s, [left, top, left + 40, top + 26], body, { ramp: [4, 4, 5, 6], steps: [0.3, 0.55, 0.96] });
      for (let i = 0; i < 6; i++) for (let j = 5; j < 20; j++) (s.put(left + 7 + i * 4, top + j, 4), dithers(left + i, top + j, 0.7 - j * 0.02) && s.put(left + 8 + i * 4, top + j, 6));
      for (const [i, j] of [[5, 3], [6, 3], [7, 2], [8, 2], [9, 2], [4, 4]]) s.put(left + i, top + j, 7);
    },
  },
  Rabbit: {
    squares: [2, 2],
    draw(s, x, y) {
      shadow(s, x + 18, y + 27, 16, 6);
      const [cx, cy] = [x + 16, y + 14];
      // One ear is left; the other is a seam.
      solid(s, [x + 2, y - 16, x + 32, y + 32], (px, py) => {
        const parts = [
          [cx, cy + 9, 10.5, 9.5, 9], [cx, cy - 3, 9.6, 8.6, 12], [cx - 9, cy + 7, 4, 5.4, 10], [cx + 9, cy + 7, 4, 5.4, 10], [cx - 6, cy + 16, 5.6, 3.8, 10], [cx + 6, cy + 16, 5.6, 3.8, 10],
          [cx - 5, cy - 17, 3.8, 10, 9],
        ].map(([ax, ay, rx, ry, up]) => ((d) => (d >= 1 ? null : up + Math.sqrt(1 - d) * rx * 0.8))(((px - ax) / rx) ** 2 + ((py - ay) / ry) ** 2));
        return parts.reduce((best, h) => (h === null ? best : best === null ? h : Math.max(best, h)), null);
      }, { ramp: [1, 5, 6, 7], crease: 1, steps: [0.36, 0.62, 0.9] });
      s.rect(cx - 6, cy - 23, 2, 9, 5);
      s.rect(cx + 3, cy - 11, 4, 1, 1);
      for (const dx of [2, 4, 6]) s.rect(cx + dx, cy - 12, 1, 3, 1);
      // One eye is a button, the other a different button.
      s.disc(cx - 3.5, cy - 3, 2.2, 2.4, 0);
      s.put(cx - 5, cy - 4, 7);
      s.disc(cx + 4, cy - 3, 3, 3, 0);
      s.disc(cx + 4, cy - 3, 2, 2, 3);
      s.put(cx + 3, cy - 3, 0);
      s.put(cx + 4, cy - 3, 0);
      s.rect(cx - 1, cy, 2, 1, 4);
      s.rect(cx - 1, cy + 1, 1, 2, 0);
      // The blue patch, sewn on.
      s.rect(cx + 2, cy + 5, 7, 7, 14);
      for (let i = 0; i < 7; i += 2) for (const [px, py] of [[i, 0], [i, 6], [0, i], [6, i]]) s.put(cx + 2 + px, cy + 5 + py, 12);
      s.put(cx + 5, cy + 8, 15);
    },
  },
  Musicbox: {
    squares: [3, 2],
    // turn: which way its crank stands and how far its drum is round, in quarters.
    draw(s, x, y, { turn = 0, isHeld = false } = {}) {
      const [left, top] = [x + 2, y + 1];
      if (!isHeld) shadow(s, x + 25, y + 27, 24, 6);
      // Its front with a heart, then the box from above, without its lid: the works in the well.
      solid(s, [left, top + 8, left + 37, top + 28], slab(left, top + 8, 36, 19, { corner: 3, edge: 2, thick: 3 }), { ramp: [12, 13, 13, 14] });
      s.rect(left + 1, top + 25, 34, 2, 1);
      solid(s, [left, top, left + 37, top + 20], slab(left, top, 36, 19, { corner: 3, edge: 3, thick: 3 }), { ramp: [13, 14, 14, 15] });
      s.box(left + 4, top + 3, 28, 13, 12, 0);
      for (let i = 0; i < 13; i++) s.rect(left + 5 + i * 2, top + 4, 1, 4 - (i > 8), i % 4 ? 15 : 7);
      s.rect(left + 5, top + 8, 26, 1, 14);
      for (let j = 0; j < 5; j++) s.rect(left + 6, top + 10 + j, 24, 1, [3, 7, 3, 2, 1][j]);
      for (let i = 0; i < 11; i++) if ((i * 3 + turn) % 5 < 3) s.put(left + 7 + ((i * 7) % 22), top + 10 + ((i * 2 + turn) % 5), 0);
      for (const [i, j, w] of [[15, 21, 2], [19, 21, 2], [14, 22, 8], [15, 23, 6], [17, 24, 2]]) s.rect(left + i, top + j, w, 1, 5);
      // The crank: a shaft, an arm that stands where it was let go, a red knob.
      const [px, py] = [left + 38, top + 12];
      const [kx, ky] = [[3, -7], [5, 0], [3, 7], [1, 0]][turn % 4];
      s.rect(left + 35, py - 2, 5, 5, 0);
      s.rect(left + 35, py - 1, 4, 2, 3);
      s.line(px - 1, py - 1, px + kx - 1, py + ky - 1, 0, 4);
      s.line(px, py, px + kx, py + ky, 3, 2);
      s.disc(px + kx + 1, py + ky + 1, 4, 4, 0);
      s.disc(px + kx + 1, py + ky + 1, 3, 3, 5);
      s.rect(px + kx - 1, py + ky - 1, 2, 1, 7);
    },
  },
  Flashlight: {
    squares: [2, 2],
    draw(s, x, y, { lit = false, isHeld = false } = {}) {
      // In the hand it points away from it; lying, to the side.
      const put = isHeld ? (a, b, w, h) => [x + 16 + b, y + 30 - a - w, h, w] : (a, b, w, h) => [x + 1 + a, y + 16 + b, w, h];
      const part = (a, b, w, h, how, ramp) => (([px, py, pw, ph]) => solid(s, [px, py, px + pw + 1, py + ph + 1], slab(px, py, pw, ph, how), { ramp, steps: [0.3, 0.55, 0.92] }))(put(a, b, w, h));
      if (!isHeld) shadow(s, x + 18, y + 25, 16, 5);
      part(0, -5, 20, 10, { corner: 3, edge: 5, thick: 5 }, [4, 4, 5, 6]);
      for (let i = 3; i < 11; i += 2) s.rect(...put(i, -3, 1, 7), 4);
      s.rect(...put(13, -5, 4, 3), 0);
      s.rect(...put(14, -5, 2, 2), lit ? 3 : 7);
      part(18, -8, 11, 16, { corner: 3, edge: 5, thick: 5 }, [2, 6, 7, 7]);
      s.rect(...put(28, -8, 3, 16), 0);
      s.rect(...put(28, -7, 2, 14), lit ? 7 : 15);
      if (lit) s.rect(...put(29, -6, 1, 12), 3);
    },
  },
  // What comes out of his pocket is only ever seen in a hand.
  Razor: {
    draw(s, x, y) {
      solid(s, [x + 9, y + 7, x + 23, y + 32], slab(x + 9, y + 7, 14, 25, { corner: 4, edge: 4, thick: 4 }), { ramp: [12, 13, 14, 15], steps: [0.2, 0.55, 0.96] });
      s.rect(x + 9, y + 10, 14, 2, 3);
      for (let i = 0; i < 5; i++) s.rect(x + 9 + i * 3, y + 3, 2, 4, i % 2 ? 14 : 7);
      s.rect(x + 14, y + 15, 4, 6, 3);
    },
  },
  Cream: { draw: (s, x, y) => tube(s, x, y, 5) },
  Remover: { draw: (s, x, y) => tube(s, x, y, 13) },
  Watertattoo: {
    draw(s, x, y) {
      solid(s, [x + 4, y + 4, x + 28, y + 28], slab(x + 4, y + 4, 24, 24, { corner: 1, edge: 1, thick: 1 }), { ramp: [2, 3, 7, 7] });
      for (const [dx, dy, r, colour] of [[-3, -2, 5, 5], [4, -2, 5, 5], [0, 4, 4, 5], [0, 0, 2, 3]]) s.disc(x + 16 + dx, y + 16 + dy, r, r, colour);
    },
  },
};
/** A tube, its nozzle up; the band in its colour. */
function tube(s, x, y, colour) {
  solid(s, [x + 8, y + 7, x + 24, y + 32], slab(x + 8, y + 7, 16, 25, { corner: 3, edge: 5, thick: 5 }), { ramp: [2, 3, 7, 7], steps: [0.2, 0.5, 0.9] });
  s.rect(x + 9, y + 24, 14, 5, colour);
  s.rect(x + 14, y + 2, 5, 5, colour);
}

/** What has no picture of its own: a parcel in brown paper. */
const PARCEL = {
  draw(s, x, y) {
    solid(s, [x + 2, y + 5, x + 30, y + 30], slab(x + 2, y + 5, 28, 24, { corner: 3, edge: 4, thick: 4 }), { ramp: [0, 1, 2, 3], steps: [0.2, 0.55, 0.96] });
    s.rect(x + 15, y + 5, 2, 24, 7);
    s.rect(x + 2, y + 15, 28, 2, 7);
    s.disc(x + 13, y + 14, 3, 2.2, 7);
    s.disc(x + 19, y + 14, 3, 2.2, 7);
    s.rect(x + 15, y + 15, 2, 2, 5);
  },
};

/** How a thing looks in a slot: { at: from the upper left of its host's squares to where this is drawn, draw(screen, x, y, how) }. */
const SLOTTED = {
  // It floats: its lower half is under the water.
  'basin.water': {
    at: [16, 10],
    draw(s, x, y) {
      THINGS.Sponge.draw(s, x, y, { wet: true, isHeld: true });
      for (let j = 17; j < 40; j++) for (let i = 0; i < 52; i++) if (s.get(x + i, y + j) !== CLEAR) s.put(x + i, y + j, j < 27 && dithers(x + i, y + j, 0.4 - (j - 17) * 0.03) ? 1 : j < 27 ? 14 : CLEAR);
      for (const [i, j, wide] of [[1, 17, 12], [17, 18, 9], [30, 17, 13], [6, 22, 16], [27, 24, 12]]) s.rect(x + i, y + j, wide, 1, 15);
    },
  },
  'basin.rim': { at: [40, 38], draw: (s, x, y, how) => THINGS.Sponge.draw(s, x, y, { ...how, isHeld: true }) },
  // Over the rim, one end in the water.
  'basin.edge': {
    at: [0, 34],
    draw(s, x, y) {
      const wide = 40;
      const height = (px, py) => {
        const [dx, dy] = [(px - x) / wide, py - y - Math.sin(((px - x) / wide) * 1.3) * 9];
        if (dx < 0.02 || dx > 0.98 || dy < 0 || dy > 34 + Math.sin(px * 0.5) * 1) return null;
        // Highest where it goes over the rim.
        return 9 - Math.abs(dy - 12) * 0.35 + Math.sin(px * 0.55 + dy * 0.05) * 0.7;
      };
      solid(s, [x, y, x + wide, y + 46], height, { ramp: [5, 6, 7, 7], steps: [0.4, 0.68, 0.92] });
      for (const down of [22, 25, 31]) for (let i = 2; i < wide - 2; i++) {
        const py = Math.round(y + down + Math.sin((i / wide) * 1.3) * 9);
        if (s.get(x + i, py) !== CLEAR && s.get(x + i, py) !== 0) s.put(x + i, py, 5);
      }
    },
  },
  'bowl.mush': {
    at: [0, 0],
    draw(s, x, y) {
      // Its bowl is in the mush, the handle over the rim, toward the hand.
      const way = [[30, 25], [40, 29], [50, 36], [61, 46]];
      for (const [thick, colour, off] of [[6, 0, -1], [4, 14, 0], [1, 15, 0]]) for (let i = 0; i < 3; i++) s.line(x + way[i][0] + off, y + way[i][1] + off, x + way[i + 1][0] + off, y + way[i + 1][1] + off, colour, thick);
      s.disc(x + 29, y + 26, 8, 4.6, 2);
      s.disc(x + 28, y + 25, 6.4, 3.2, 3);
      s.rect(x + 24, y + 23, 5, 1, 7);
    },
  },
  // Around him, or over all of him.
  'gotchii.cover': { at: [0, 0], size: [64, 64], draw: drawCover },
  'gotchii.hat': { at: [0, 0], size: [64, 64], draw: (s, x, y, how) => wearHat(s, x, y, how) },
  'gotchii.eyes': { at: [0, 0], size: [64, 64], draw: (s, x, y, how) => wearHat(s, x, y, { ...how, isDown: true }) },
  'gotchii.sock': { at: [0, 0], size: [64, 64], draw: (s, x, y) => wearSock(s, x, y) },
  'gotchii.bag': { at: [0, 0], size: [64, 64], draw: (s, x, y) => wearSock(s, x, y, { isBag: true }) },
  // Over the crown of him, down to his eyes.
  'gotchii.top': {
    at: [6, -8],
    draw(s, x, y) {
      const [cx, cy] = [x + 26, y + 25];
      const height = (px, py) => {
        const [dx, dy] = [(px - cx) / 27, (py - cy) / 25];
        const hem = 27 - 6 * dx * dx + Math.sin(px * 0.6) * 0.8;
        return dx * dx + dy * dy >= 1 || py - y > hem ? null : Math.sqrt(1 - dx * dx - dy * dy) * 15 + Math.sin(px / 3.2) * 0.5;
      };
      solid(s, [cx - 28, cy - 26, cx + 28, cy + 6], height, { ramp: [5, 6, 7, 7], steps: [0.34, 0.6, 0.9] });
      for (let i = -25; i <= 25; i++) for (const up of [4, 7]) {
        const py = Math.round(y + 26 - 6 * (i / 27) ** 2 - up);
        if (![CLEAR, 0].includes(s.get(cx + i, py))) s.put(cx + i, py, 5);
      }
    },
  },
};

/** What lies under a thing on its squares: the middle, how far across and down. */
const SHADES = {
  Sponge: [27, 26, 24, 8], Towel: [29, 38, 25, 11], Brush: [42, 24, 39, 7], Spoon: [38, 20, 36, 5], Blanket: [27, 27, 25, 8], Pillow: [36, 50, 33, 12], Bottle: [27, 25, 24, 7],
  Hat: [25, 38, 23, 9], Sock: [27, 25, 24, 7], Rabbit: [18, 27, 16, 6], Musicbox: [25, 27, 24, 6], Flashlight: [18, 24, 16, 5], Jar: [20, 27, 16, 6], Basin: [45, 61, 39, 22], Bowl: [37, 48, 29, 16],
  ...TOY_SHADES,
};
export function shade(s, thing, x, y, quarter = 0) {
  const [cx, cy, rx, ry] = SHADES[kindOf(thing)] ?? [18, 26, 16, 6];
  const [, down] = squaresOf(thing);
  if (quarter) shadow(s, x + (down * SQUARE) / 2 + 3, y + cx, ry + 6, rx);
  else shadow(s, x + cx, y + cy, rx, ry);
}

/** Around the squares of a thing a picture can go so far beyond them. */
const PAD = 26;
const drawn = new Map();
/**
 * The picture of a thing by itself, kept: { width, height, data, at: from the upper left of its squares (or its host's) to the upper left of the picture }.
 * how: { wet, full, lit, turn, candies, left, right, isBall, beat, isHeld, quarter: 1 when it lies turned, slot, flip: as in the left hand }
 */
export function pictureOf(thing, { quarter = 0, slot = null, flip = false, beat = 0, ...how } = {}) {
  const kind = kindOf(thing);
  // The water moves in three steps, the steam over the mush in nine.
  const step = kind === 'Basin' ? Math.round(Math.sin(beat)) : kind === 'Bowl' ? ((beat % 9) + 9) % 9 : 0;
  const key = JSON.stringify([kind, quarter, slot, flip, how, step]);
  const known = drawn.get(key);
  if (known) return known;
  const { at, draw, size = squaresOf(thing).map((n) => n * SQUARE) } = SLOTTED[slot] ?? { at: [0, 0], draw: (THINGS[kind] ?? PARCEL).draw };
  const [w, d] = size.map((n) => n + PAD * 2);
  const s = createScreen(w, d);
  draw(s, PAD, PAD, { ...how, beat: kind === 'Basin' ? step * 1.57 : step });
  let picture = { width: w, height: d, data: s.data };
  // Turned about its other diagonal, the light still comes from the upper left.
  if (quarter % 2) picture = { width: d, height: w, data: Uint8Array.from({ length: w * d }, (_, i) => s.data[(i % d) * w + Math.floor(i / d)]) };
  if (flip) picture = { ...picture, data: Uint8Array.from(picture.data, (_, i) => picture.data[i - (i % picture.width) + picture.width - 1 - (i % picture.width)]) };
  picture.at = [at[0] - PAD, at[1] - PAD];
  drawn.set(key, picture);
  return picture;
}

/** The outline of a picture, a dithered line of one pixel, at [x, y] of its squares. */
export function outline(s, picture, x, y, colour = 7) {
  const [left, top] = [x + picture.at[0], y + picture.at[1]];
  const isIn = (i, j) => i >= 0 && j >= 0 && i < picture.width && j < picture.height && picture.data[j * picture.width + i] !== CLEAR;
  for (let j = -1; j <= picture.height; j++) {
    for (let i = -1; i <= picture.width; i++) {
      if (isIn(i, j) || !(isIn(i - 1, j) || isIn(i + 1, j) || isIn(i, j - 1) || isIn(i, j + 1))) continue;
      if ((left + i + top + j) % 4 < 2) s.put(left + i, top + j, colour);
    }
  }
}
export const lay = (s, picture, x, y) => s.draw(picture, x + picture.at[0], y + picture.at[1]);
