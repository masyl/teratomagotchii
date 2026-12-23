import { clamp } from '../util/math.js';
import { INKS } from '../util/inks.js';

/**
 * What the magnifying glass shows (ARCHITECTURE §9.9): small pictures drawn by hand, one for each kind of thing, not the scene drawn larger:
 * one pixel size for everything. A picture is a function of a texel and moves with the place that is looked at.
 */
export const LENS_TEXELS = 15;
const MIDDLE = (LENS_TEXELS - 1) / 2;

/** Always the same number, 0..1, for a place. */
const at = (x, y, s = 0) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
/** The same for a patch of `w` by `h` texels, its place in the patch too. */
const cell = (x, y, w, h, s) => {
  const [cx, cy] = [Math.floor(x / w), Math.floor(y / h)];
  return [at(cx, cy, s), x - cx * w, y - cy * h];
};

/** A flea, seen from its side, looking left: rows from the top. */
const FLEA = ['.##..', '####.', '#####', '#.#.#', '..#.#'];
/** The face: X an eye, o its white, m the mouth, t the only tooth. */
const FACE = ['.........', '.oo...oo.', '.oX...oX.', '.........', '....d....', '..mmmmm..', '...mtm...', '.........'];
const SHUT = { o: '.', X: 'd' };

/** `see`: { x, y } place of the texel in the thing; { u, v } in the lens; time; what is known of the thing. */
const VIEWS = {
  /** Pores, ridges between them, down; dirt between the ridges; and somebody who lives there. */
  skin({ x, y, u, v, time, skin, dirt, wet }) {
    // It sits still, then it is somewhere else.
    if (dirt > 0.15) {
      const hop = Math.floor(time / 0.9);
      const [fx, fy] = [2 + Math.floor(at(hop, 1) * 7), 3 + Math.floor(at(hop, 2) * 6)];
      const c = FLEA[v - fy]?.[u - fx];
      if (c === '#') return (u - fx + v - fy) % 3 ? '#4a2418' : '#7c4128';
    }
    const [pore, px, py] = cell(x + 2 * (Math.floor(y / 4) % 2), y, 5, 4, 3);
    if (wet > 0.15 && at(Math.floor(x / 3), Math.floor(y / 3), 9) < wet * 0.45) return (x % 3) + (y % 3) ? '#a9d2d8' : '#f2fbfa';
    if (pore < 0.8 && px === 2 && py === 1) return skin.deep;
    if (pore < 0.8 && py === 1 && (px === 1 || px === 3)) return skin.dark;
    if (pore < 0.28 && px === 3 - py + 1) return '#5a3b2c'; // a hair out of the pore
    if (at(Math.floor(x / 2), Math.floor(y / 2), 5) < dirt * 0.55) return '#6d5b2e';
    if (px === 0 || py === 3) return skin.dark;
    return at(x, y, 4) < 0.16 ? skin.light : skin.base;
  },
  /** Ropes, with what sticks to them when they are tangled. */
  hair({ x, y, tangle }) {
    const [strand, px] = cell(x + Math.floor(y / 2), 0, 4, 1, 6);
    const [nit, nx, ny] = cell(x, y, 5, 5, 8);
    if (nit < tangle * 0.6 && nx > 0 && nx < 3 && ny > 0 && ny < 4) return ny === 1 ? '#fbf6df' : '#d9cc9c';
    if (px === 3) return '#120c10';
    return px === 1 ? '#8a6a5c' : strand < 0.5 ? '#4b332e' : '#5d4138';
  },
  /** His one tooth is a mountain with a cave in it. */
  mouth({ u, v }) {
    if (v > 5 && u > 3 && u < 11) return u === 6 && v > 7 && v < 11 ? '#3a2a2a' : v === 6 ? '#fffdf0' : u > 8 ? '#cbbf96' : '#efe6c4';
    return at(u, v, 7) < 0.2 ? '#e08a92' : v < 2 ? '#5d1f30' : '#a8485a';
  },
  /** A second face, no larger than a pore, that looks back. */
  face({ x, y, u, v, time, skin }) {
    const row = FACE[v - 4]?.[u - 3];
    const blinks = time % 2.6 < 0.16;
    const c = blinks ? (SHUT[row] ?? row) : row;
    if (c === 'X') return '#1c1418';
    if (c === 'o') return '#f6f0e2';
    if (c === 'd') return skin.deep;
    if (c === 'm') return '#7c2c3c';
    if (c === 't') return '#f4ecca';
    if (Math.hypot(u - MIDDLE, v - MIDDLE) < 5.6) return at(x, y, 4) < 0.12 ? skin.light : skin.base;
    return skin.dark;
  },
  /** Inside-out: threads of blood, and something that beats. */
  lining({ x, y, time }) {
    const thread = Math.abs(((x + Math.round(2 * Math.sin(y * 0.7))) % 7) - 3);
    if (thread === 0) return time % 1.1 < 0.25 ? '#e2465a' : '#a92c44';
    return at(x, y, 2) < 0.15 ? '#f6b6ae' : '#df8a88';
  },
  /** Holes, and what is left of the last wash. */
  sponge({ x, y }) {
    const [hole, px, py] = cell(x + 3 * (Math.floor(y / 5) % 2), y, 6, 5, 2);
    if (hole < 0.85 && px > 0 && px < 5 && py > 0 && py < 4) return px === 1 || py === 1 ? '#6b4714' : hole < 0.2 && px === 3 ? '#9fb0a0' : '#8f631c';
    return at(x, y, 3) < 0.25 ? '#f7e08a' : '#dcae46';
  },
  cloth({ x, y }) {
    const over = (Math.floor(x / 2) + Math.floor(y / 2)) % 2;
    const edge = over ? y % 2 : x % 2;
    if (at(Math.floor(x / 5), Math.floor(y / 5), 6) < 0.12 && x % 5 === y % 5) return '#8c4740'; // a loose thread
    return over ? (edge ? '#e4cf9c' : '#f8ecc8') : edge ? '#b99b66' : '#d2b57c';
  },
  paper({ x, y, mark }) {
    if (mark) return at(x, y, 1) < 0.35 ? '#e8dcc0' : mark;
    if ((x + 2 * y) % 11 === 0 || (3 * x - y) % 13 === 0) return '#cdbb95';
    return at(x, y, 2) < 0.2 ? '#fffaf0' : '#efe4cb';
  },
  /** Dots of three colours, however near one looks. */
  photo({ x, y }) {
    const [dot, px, py] = cell(x + (Math.floor(y / 3) % 2), y, 3, 3, 2);
    if (px === 2 || py === 2) return '#e9e2d0';
    return ['#c8505a', '#4a86a8', '#d9b04a', '#3a3440'][Math.floor(dot * 4)];
  },
  /** The mush, and it is not still. */
  mush({ x, y, u, v, time }) {
    const bend = Math.round(Math.sin(u * 0.9 + time * 5) * 1.4);
    if (u > 2 && u < 12 && v - 7 === bend) return u === 3 ? '#3a2420' : '#f3dcc0';
    const [bit, px, py] = cell(x, y, 5, 4, 4);
    if (bit < 0.45 && px < 3 && py < 3) return px + py ? '#c25b34' : '#ef9a58';
    return at(x, y, 2) < 0.3 ? '#8f6a2a' : '#c09140';
  },
  /** Somebody swims in it. */
  water({ x, y, u, v, time }) {
    const swims = Math.floor(time * 5) % 26;
    const row = ['.##.', '###~', '.##.'][v - 6];
    const c = row?.[u + 5 - swims];
    if (c === '#') return '#dff0b4';
    if (c === '~') return time % 0.4 < 0.2 ? '#9dbb74' : '#6aa7bc';
    return at(Math.floor(x / 3), y, 3) < 0.18 ? '#bfe6ec' : at(x, y, 5) < 0.2 ? '#4787a8' : '#69a9c2';
  },
  wood({ x, y }) {
    const line = (y + Math.round(1.5 * Math.sin(x * 0.35))) % 6;
    if (line === 0) return '#4c2a1c';
    if (line === 1) return '#744128';
    const [crumb, px, py] = cell(x, y, 9, 7, 5);
    if (crumb < 0.35 && px < 3 && py < 2) return px + py ? '#c98f4a' : '#f0c67c';
    return at(Math.floor(x / 4), y, 2) < 0.25 ? '#b06a3c' : '#96542f';
  },
  /** The window of the tiny house, and who is at it. They wave. */
  globe({ x, y, u, v, time }) {
    const flakes = at(u, (v - Math.floor(time * 4)) % 97, 8) < 0.07;
    if (flakes) return '#ffffff';
    if (u < 3 || u > 11 || v < 3 || v > 11) return u === 2 || u === 12 || v === 2 || v === 12 ? '#6e4030' : at(x, y, 2) < 0.2 ? '#b0744f' : '#c98a64';
    const row = ['.......', '..###..', '.#o#o#.', '.#####.', '..#m#..', '.#####.'][v - 5];
    const c = row?.[u - 4];
    if (c === 'o') return '#1c1418';
    if (c === 'm') return '#7c2c3c';
    if (c === '#') return '#d99b7c';
    const [hx, hy] = [Math.floor(time * 3) % 2 ? 11 : 10, 6];
    if (u === hx && (v === hy || v === hy + 1)) return '#d99b7c';
    return '#ffd77c';
  },
  /** Scratches and dust, whatever it is made of. */
  thing({ x, y, colours: [base, dark, light] }) {
    if ((x + 3 * y) % 17 === 0 || (4 * x - y) % 23 === 0) return light;
    const [dust, px, py] = cell(x, y, 6, 6, 3);
    if (dust < 0.3 && px === 2 && py > 1 && py < 5) return '#d8d2c4';
    return at(x, y, 2) < 0.2 ? dark : base;
  },
};

/** Which picture belongs to an object, by its id. */
export const VIEW_OF = { sponge: 'sponge', towel: 'cloth', blanket: 'cloth', pillow: 'cloth', rabbit: 'cloth', paper: 'paper', bowl: 'mush', spoon: 'mush', basin: 'water', globe: 'globe', hat: 'cloth', sock: 'cloth' };
export const PLAIN = {
  brush: ['#7d559c', '#5b3b78', '#b48ad0'], ball: ['#c8473f', '#a9342f', '#e88a7c'], bottle: ['#b4504a', '#8a3a38', '#dc8278'], markers: INKS, mister: ['#7fae86', '#5c8a66', '#b9d8b4'],
  scissors: ['#b4bcc6', '#7f8894', '#e08a34'], comb: ['#d8779a', '#a94f72', '#efa9c0'],
  handfan: ['#d98c78', '#c2745f', '#f0bca8'], camera: ['#4a4650', '#34303a', '#8a8694'],
};
const ANY = ['#8d8a92', '#6b6872', '#c4c0c8'];

/** Paints `what` with `put` (pixelTexture): { view, x, y (texels, whole), time, id, …what the view asks }. The corners stay out of the round glass. */
export function paintLens(put, what) {
  const view = VIEWS[what.view] ?? VIEWS.thing;
  const see = { ...what, colours: PLAIN[what.id] ?? ANY };
  for (let v = 0; v < LENS_TEXELS; v++) {
    for (let u = 0; u < LENS_TEXELS; u++) {
      // Bent at the edge, as glass does.
      const far = Math.hypot(u - MIDDLE, v - MIDDLE) / MIDDLE;
      const bend = 1 + 0.35 * clamp(far - 0.6) ** 2 * 4;
      see.u = u;
      see.v = v;
      see.x = 1000 + what.x + Math.round((u - MIDDLE) * bend);
      see.y = 1000 + what.y + Math.round((v - MIDDLE) * bend);
      put(u, v, view(see));
    }
  }
  // The window in it.
  for (const [u, v, w] of [[4, 2, 3], [3, 3, 2], [2, 4, 1]]) put(u, v, '#f4fbf6', w, 1);
}
