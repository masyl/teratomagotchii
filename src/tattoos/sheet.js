/**
 * The paper of a water tattoo in pixels (docs/TATTOOS.md part 8): how each of its GRID × GRID spots looks, dry, wet and torn off. The picture shows faintly through
 * its back, the way round it will be on him. No DOM.
 */
import { COLOURS, GRID, pixelsOf } from './pixels.js';

/** The sheet is so many times as wide as the picture on it. */
export const SHEET = 1.125;
export const PAPER = '#f4efe2';
/** Along its edge, so that one sees it on him. */
const EDGE = '#cfc6b0';
/** How much of a colour shows through dry paper, and through wet. */
const SHOWS = [0.3, 0.92];
/** So many of its white spots are gone where it is soaked: there one sees his skin. */
const CLEAR = 0.72;

const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
const [WHITE, RIM] = [PAPER, EDGE].map(rgb);
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

/** Spot n of the layer 'sheet' or 'print', row by row from the top left → [r, g, b], or null where there is nothing. wet(n), 0 … 1, isGone(n): of that spot; first: 0 … 1, which ones clear up first. */
export function sheetAt({ design, layer, wet, isGone }, n, first = 1) {
  if (isGone?.(n)) return null;
  const soaked = wet?.(n) ?? 0;
  const [x, y] = [n % GRID, Math.floor(n / GRID)];
  if (layer === 'sheet') {
    if (soaked * CLEAR > first) return null;
    return x === 0 || y === 0 || x === GRID - 1 || y === GRID - 1 ? RIM : WHITE;
  }
  const letter = pixelsOf(design)[y][x];
  return letter === '.' ? null : mix(WHITE, rgb(COLOURS[letter]), SHOWS[0] + (SHOWS[1] - SHOWS[0]) * soaked);
}
export const hexOf = (colour) => `#${colour.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
