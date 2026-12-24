/** The page of his four numbers: over the picture, while the button for it is held or until the next press (docs/VIEWS.md part 12). */
import { bandOf, value } from '../../game/read.js';
import { createPainter, WIDE } from './dots.js';
import { write } from './font.js';

/** Ten cells each, a full bar is the worst; as many are lit as the number has whole tenths, so that a band begins at its mark. Under it, where the middle and the high band begin. */
const CELLS = 10;
const [FROM, CELL] = [41, 5];
const WARNING = ['#', '#', '#', '.', '#'];

/** say(key): the word of each. → the painter; each bar has the name of the fact it shows. */
export function drawBars({ state, say, beat = 0 }) {
  const p = createPainter();
  ['Hunger', 'Dirt', 'Tangle', 'Fatigue'].forEach((what, i) => {
    const number = value(state, 'Gotchii', what) ?? 0;
    const band = bandOf(number);
    const y = 3 + i * 15;
    p.part(`Gotchii has ${what} "${band}".`, () => {
      p.rows(write(say(`bar.${what}`)), 3, y);
      const full = number > 0 ? Math.max(1, Math.floor(number * CELLS + 1e-9)) : 0;
      p.line(FROM - 2, y + 1, FROM + CELLS * CELL, y + 1);
      p.line(FROM - 2, y + 9, FROM + CELLS * CELL, y + 9);
      p.line(FROM - 2, y + 1, FROM - 2, y + 9);
      p.line(FROM + CELLS * CELL, y + 1, FROM + CELLS * CELL, y + 9);
      for (let cell = 0; cell < full; cell++) for (let cy = 3; cy <= 7; cy++) p.line(FROM + cell * CELL, y + cy, FROM + cell * CELL + CELL - 2, y + cy);
    });
    for (const share of [0.3, 0.7]) p.line(FROM + share * CELLS * CELL - 1, y + 10, FROM + share * CELLS * CELL - 1, y + 11);
    if (band === 'high' && !beat) p.rows(WARNING, WIDE - 3, y + 3);
  });
  return p;
}
