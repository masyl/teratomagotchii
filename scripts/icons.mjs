/**
 * Draws the icon of the app: Gotchii's face as the pixel 3D has it (src/gotchii/face.js), on a grid of 64, and writes it to public/icons in every size
 * that index.html and public/manifest.json name. Run it after a change of the drawing: `bun scripts/icons.mjs`. Every size is a whole multiple of a
 * pixel of the grid but the smallest ones, which are its average.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const N = 64;
const OUT = `${import.meta.dirname}/../public/icons/`;
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const WALL = ['#2b2140', '#3a2c57', '#4b3a70', '#5f4a88'].map(hex);
const SKIN = ['#6d4a3c', '#96694c', '#c4925f', '#e6bd7e', '#f8dea4'].map(hex);
const INK = hex('#1c1420');
const HAIR = ['#2a1b20', '#4a3230'].map(hex);
const [WHITE, SHADE, GLINT, MOUTH, TONGUE, TOOTH, BLUSH, DROOL] = ['#fdf6e6', '#d9c9b4', '#ffffff', '#4a1a22', '#d9606c', '#fff3cf', '#e58f6c', '#b9dfe8'].map(hex);
/** 4 × 4 ordered dither, 0 … 1: the look of the game. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const tone = (ramp, v, x, y) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * (ramp.length - 1) + BAYER[(y % 4) * 4 + (x % 4)])))];

/** `scale`: how large he is; `y`: how far down. The maskable one keeps him in the circle that a phone may cut out. */
function draw(scale = 1, down = 0) {
  const grid = Array.from({ length: N * N }, () => WALL[0]);
  const put = (x, y, c) => x >= 0 && y >= 0 && x < N && y < N && (grid[y * N + x] = c);
  const each = (f) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = f((x + 0.5 - 32) / scale, (y + 0.5 - 34 - down) / scale, x, y);
      if (c) put(x, y, c);
    }
  };
  // The wall in the light of the lamp.
  each((u, v, x, y) => tone(WALL, 1.02 - Math.hypot(x - 24, y - 18) / 50, x, y));
  // A soft ball, wider below, a little higher on the left.
  const edge = (u, v) => {
    const wide = 24.5 + (v > 0 ? 1.6 * Math.sin((Math.min(v, 20) / 20) * Math.PI) : 0);
    const top = 21.5 + (u < 0 ? 1.2 : -0.8);
    return Math.hypot(u / wide, (v - 2) / (v < 2 ? top : 19.5));
  };
  const lock = ([ax, ay], [bx, by], w) => (u, v) => {
    const t = Math.max(0, Math.min(1, ((u - ax) * (bx - ax) + (v - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    return Math.hypot(u - ax - t * (bx - ax), v - ay - t * (by - ay)) - w * (1 - 0.72 * t);
  };
  // His three patches: on top, beside, and low on the other side.
  const locks = [
    lock([-14, -13], [-22, -20], 3.4), lock([-10, -16], [-14, -27], 3.6), lock([-5, -17], [-4, -29], 3.6), lock([-1, -17], [6, -26], 3.2),
    lock([-12, -14], [-19, -9], 3), lock([-6, -16], [-8, -9.5], 3), lock([-1, -17], [2, -11.5], 2.6),
    lock([22, -7], [29, -12], 2.8), lock([23, -4], [30, -4], 2.8), lock([23, -2], [28, 3], 2.4),
    lock([-23, 8], [-30, 6], 2.6), lock([-23, 11], [-29, 14], 2.6),
  ];
  const hair = (u, v) => Math.min(...locks.map((f) => f(u, v)));
  const line = 1.15 / scale;
  each((u, v) => (hair(u, v) < line || edge(u, v) < 1 + 0.048 / scale) && INK);
  each((u, v, x, y) => {
    const d = edge(u, v);
    if (d >= 1) return null;
    const z = Math.sqrt(1 - d * d);
    const light = (-0.52 * u) / 25 + (-0.6 * (v - 2)) / 21 + 0.62 * z;
    return tone(SKIN, 0.32 + 0.72 * light, x, y);
  });
  for (const [bx, by] of [[-17, 9], [16.5, 8]]) each((u, v, x, y) => Math.hypot((u - bx) / 3.6, (v - by) / 2.2) < 1 && (x + y) % 2 === 0 && BLUSH);
  each((u, v, x, y) => hair(u, v) < 0 && HAIR[Number(hair(u, v) < -0.9 && (x + 2 * y) % 5 < 2)]);
  // The larger eye and the smaller one; both look at you.
  for (const [ex, ey, r, pupil] of [[-9, -1, 9.4, 6.5], [11.2, -2.2, 6.9, 4.7]]) {
    each((u, v) => Math.hypot(u - ex, v - ey) < r + line && INK);
    each((u, v) => Math.hypot(u - ex, v - ey) < r && (v - ey > r * 0.62 ? SHADE : WHITE));
    each((u, v) => Math.hypot(u - ex - 0.8, v - ey - 0.8) < pupil && INK);
    const g = Math.round(pupil * 0.62);
    each((u, v) => u > ex - pupil * 0.55 && u < ex - pupil * 0.55 + g && v > ey - pupil * 0.6 && v < ey - pupil * 0.6 + g && GLINT);
    each((u, v) => Math.hypot(u - ex - pupil * 0.55, v - ey - pupil * 0.65) < 1.05 / scale && GLINT);
  }
  // A crooked smile with one tooth, a bit of tongue, and he drools.
  const mouth = (u, v) => {
    const at = 11.6 - 0.09 * u + 0.012 * (u - 1) ** 2 * -1;
    return u > -6.2 && u < 8.2 ? [at, at + 5.4 * Math.sqrt(Math.max(0, 1 - ((u - 1) / 7.2) ** 2))] : null;
  };
  const inMouth = (u, v, by = 0) => {
    const m = mouth(u, v);
    return !!m && v > m[0] - by && v < m[1] + by;
  };
  each((u, v) => (inMouth(u, v, line) || inMouth(u - line, v) || inMouth(u + line, v)) && INK);
  each((u, v) => inMouth(u, v) && (Math.hypot((u + 0.6) / 4, (v - 17.2) / 2.6) < 1 ? TONGUE : MOUTH));
  each((u, v) => u > 2.2 && u < 5.9 && v > mouth(u, v)?.[0] - 0.4 && v < 15 && TOOTH);
  each((u, v) => u > -5.4 && u < -3.4 && v > 14.4 && v < 18.6 && DROOL);
  return grid;
}

function png(size, colour) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) raw.set(colour(x, y), y * (size * 3 + 1) + 1 + x * 3);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
/** Whole pixels: `size` is a multiple of what is shown of the grid, `cut` pixels less on every side. */
const large = (grid, size, cut = 0) => {
  const k = size / (N - 2 * cut);
  if (!Number.isInteger(k)) throw new Error(`${size} is no multiple of ${N - 2 * cut}`);
  return png(size, (x, y) => grid[(Math.floor(y / k) + cut) * N + Math.floor(x / k) + cut]);
};
const small = (grid, size) => {
  const k = N / size;
  return png(size, (x, y) => [0, 1, 2].map((c) => {
    let sum = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) sum += grid[(y * k + j) * N + x * k + i][c];
    return Math.round(sum / (k * k));
  }));
};

mkdirSync(OUT, { recursive: true });
const own = draw();
const safe = draw(0.78, 0);
const files = {
  'icon-512.png': large(own, 512),
  'icon-192.png': large(own, 192),
  'maskable-512.png': large(safe, 512),
  'maskable-192.png': large(safe, 192),
  // An iPhone rounds the corners itself.
  'apple-touch-icon.png': large(draw(0.92), 180, 2),
  'favicon-32.png': small(own, 32),
};
for (const [name, data] of Object.entries(files)) writeFileSync(OUT + name, data);
console.log(Object.entries(files).map(([name, data]) => `${name} ${data.length}`).join('\n'));
