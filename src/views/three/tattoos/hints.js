import { seen } from '../../shared/vision.js';

/**
 * The moving pictures of what is to be done, in the game's own pixels (docs/TATTOOS.md part 8): the same steps as those of the view `real`, so that nobody has to read.
 * Each is a strip of pictures of WIDE × HIGH pixels.
 */
const [WIDE, HIGH] = [18, 16];
const INKS = { k: '#1b1620', n: '#d2a184', h: '#b98468', w: '#f4efe2', e: '#cfc6b0', r: '#e2553f', y: '#edc64a', d: '#c39a2a', s: '#84c6de', a: '#f7f4ef' };

const STAR = ['..r..', '.rrr.', 'rrrrr', '.rrr.', '.r.r.'];
const rows = (put, x, y, picture) => picture.forEach((row, j) => [...row].forEach((ink, i) => ink !== '.' && put(x + i, y + j, ink)));
/** Him, from near: a round thing that goes on below. */
function him(put) {
  for (const [y, x, w] of [[5, 6, 6], [6, 4, 10], [7, 3, 12], [8, 2, 14], [9, 1, 16], [10, 1, 16], [11, 1, 16], [12, 1, 16], [13, 1, 16], [14, 2, 14], [15, 3, 12]]) put(x, y, 'n', w);
  for (const [x, y, w] of [[2, 14, 14], [3, 15, 12]]) put(x, y, 'h', w);
}
function paper(put, x, y) {
  put(x, y, 'e', 7, 7);
  put(x + 1, y + 1, 'w', 5, 5);
}
const sponge = (put, x, y) => (put(x, y, 'k', 8, 5), put(x + 1, y + 1, 'y', 6, 3), put(x + 2, y + 2, 'd'), put(x + 5, y + 1, 'd'));

const PICTURES = {
  lay: [[1, 0], [3, 3], [5, 7], [5, 7]].map(([x, y], i) => (put) => {
    him(put);
    paper(put, x, y);
    if (i > 1) rows(put, x + 1, y + 1, ['..e..', '.eee.', 'eeeee', '.eee.', '.e.e.']);
  }),
  wet: [1, 4, 8, 4].map((x, i) => (put) => {
    him(put);
    paper(put, 5, 7);
    rows(put, 6, 8, STAR);
    sponge(put, x, 5 + (i % 2) * 2);
    for (const [dx, dy] of [[1, 6], [4, 7], [7, 6]]) put(x + dx, 5 + dy - (i % 2), 's');
  }),
  peel: [2, 5, 8, 11].map((far) => (put) => {
    him(put);
    rows(put, 6, 8, STAR);
    // What is still down, the part that is folded over it, and the fingers on its corner.
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (x + y >= far && STAR[y - 1]?.[x - 1] !== 'r') put(5 + x, 7 + y, 'w');
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (x + y >= far && x < far && y < far && x + y < far + 4) put(5 + x, 7 + y, 'e');
    put(4 + Math.min(9, far), 6 + Math.min(8, far), 'a', 3, 3);
  }),
  there: [0, 1].map((up) => (put) => {
    him(put);
    rows(put, 6, 8 - up, STAR);
    if (up) for (const [x, y] of [[3, 7], [13, 7], [8, 4], [3, 12], [14, 12]]) put(x, y, 'a');
  }),
};

/** A canvas element that shows `step`; it stands still with `fast`. */
export function hintOf(step, { vision, fast, scale = 3 }) {
  const all = PICTURES[step];
  const strip = document.createElement('canvas');
  [strip.width, strip.height] = [WIDE * all.length, HIGH];
  const g = strip.getContext('2d');
  all.forEach((draw, i) => {
    g.save();
    g.beginPath();
    g.rect(i * WIDE, 0, WIDE, HIGH);
    g.clip();
    draw((x, y, ink, w = 1, h = 1) => ((g.fillStyle = seen(INKS[ink], vision)), g.fillRect(i * WIDE + x, y, w, h)));
    g.restore();
  });
  strip.style.cssText = `width: ${strip.width * scale}px; height: ${HIGH * scale}px`;
  const node = document.createElement('div');
  node.className = 'tattoo-hint';
  node.setAttribute('aria-hidden', 'true');
  node.style.cssText = `width: ${WIDE * scale}px; height: ${HIGH * scale}px; --wide: ${-strip.width * scale}px; --many: ${all.length}`;
  if (!fast) node.dataset.goes = '';
  node.append(strip);
  return node;
}
