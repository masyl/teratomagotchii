/**
 * The paper of a water tattoo in pixels (docs/TATTOOS.md part 8): how each of its GRID × GRID spots looks, dry, wet and torn off. The picture shows faintly through
 * its back, the way round it will be on him. No DOM.
 */
import { SIZE, SPOTS } from '../game/tattoos.js';
import { COLOURS, GRID, pixelsOf } from './pixels.js';
import { PAPER as HALF, farFrom } from './water.js';

/** The sheet is so many times as wide as the picture on it. */
export const SHEET = HALF / SIZE;
export const PAPER = '#f4efe2';
/** Along its edge, so that one sees it on him. */
const EDGE = '#cfc6b0';
/** How much of a colour shows through dry paper, and through wet. */
const SHOWS = [0.3, 0.75];
/** So many of its white spots are gone where it is soaked: there one sees his skin. */
const CLEAR = 0.3;

const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
/** Paper full of water. */
const WET = '#b4bdb8';
const [WHITE, RIM, SOAKED] = [PAPER, EDGE, WET].map(rgb);
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

/**
 * Spot n of the layer 'sheet' or 'print', row by row from the top left → [r, g, b], or null where there is nothing. `wet`, `corner` and `front`: as src/tattoos/water.js has
 * them, or none; first: 0 … 1, which ones clear up first.
 */
export function sheetAt({ design, layer, wet, corner, front = 0 }, n, first = 1) {
  const [x, y] = [n % GRID, Math.floor(n / GRID)];
  const half = layer === 'sheet' ? HALF : SIZE;
  if (front > 0 && farFrom(corner, (((x + 0.5) / GRID) * 2 - 1) * half, (1 - ((y + 0.5) / GRID) * 2) * half) < front) return null;
  const soaked = wet ? wet[Math.floor(((GRID - 1 - y) * SPOTS) / GRID) * SPOTS + Math.floor((x * SPOTS) / GRID)] / 255 : 0;
  if (layer === 'sheet') {
    if (soaked * CLEAR > first) return null;
    return x === 0 || y === 0 || x === GRID - 1 || y === GRID - 1 ? RIM : mix(WHITE, SOAKED, soaked);
  }
  const letter = pixelsOf(design)[y][x];
  return letter === '.' ? null : mix(WHITE, rgb(COLOURS[letter]), SHOWS[0] + (SHOWS[1] - SHOWS[0]) * soaked);
}
/** What of the print the paper has kept, on its white: spot n → [r, g, b]. */
export function keptAt({ design, kept }, n) {
  const [x, y] = [n % GRID, Math.floor(n / GRID)];
  const letter = pixelsOf(design)[y][x];
  const share = kept[Math.floor(((GRID - 1 - y) * SPOTS) / GRID) * SPOTS + Math.floor((x * SPOTS) / GRID)] / 255;
  return letter === '.' ? WHITE : mix(WHITE, rgb(COLOURS[letter]), share);
}
export const hexOf = (colour) => `#${colour.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
