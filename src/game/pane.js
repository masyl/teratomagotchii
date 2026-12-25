/**
 * The fog on the glass of the window and what a finger drew in it (docs/VIEWS.md part 6.5), a part of the game that every view shares: small squares across and down, each with so
 * much fog, 0 to 4. It dries by the game's clock. A view with a spray and a finger says how the glass is then (`set`); `Toma mists Pane.` fogs all of it here, `Toma draws on Pane.`
 * draws Gotchii in the fog. Pure: no DOM, no three.js.
 */
import { FACE } from './sheet.js';

/** Squares across and down: 0.8 cm each of the glass in the pixel 3D. */
export const GLASS = [107, 55];
const COUNT = GLASS[0] * GLASS[1];
export const MOST = 4;
/** So long one of the four steps takes to dry, ms. */
const DRIES = 75 * 1000;
/** How large he is drawn, squares for each of the picture, and where there is room for one: low on either pane, where every view has the glass before it. */
const SCALE = 3;
const ROOM = [[66, 25], [20, 25]];
/** So much of the glass has to have fog on it to be called fogged. */
const SEEN = 0.02;

/** Marks as text, a digit for each square, row by row from the top left; '': the glass is clear. */
const FORM = new RegExp(`^[0-${MOST}]{${COUNT}}$`);
export const isGlass = (marks) => marks === '' || (typeof marks === 'string' && marks.length === COUNT && FORM.test(marks));

/** What the pixel 3D kept of it when only it knew: 213 x 110 texels from the lower left, 0 to 9 → marks */
function glassOf(record) {
  const [w, h] = [213, 110];
  const fog = record?.fog;
  if (typeof fog !== 'string' || fog.length !== w * h || !/^\d+$/.test(fog)) return '';
  return Array.from({ length: COUNT }, (_, i) => Math.round((Number(fog[(h - 1 - Math.floor(i / GLASS[0]) * 2) * w + Math.min(w - 1, (i % GLASS[0]) * 2)]) / 9) * MOST)).join('');
}

/** saved: what save() gave; before: the record `pane` of the pixel 3D. */
export function createGlass({ saved = null, before = null } = {}) {
  let marks = isGlass(saved?.marks) ? saved.marks : saved === null ? glassOf(before) : '';
  let isDrawn = marks !== '' && saved?.isDrawn === true;
  /** Since when it is so, by the clock, ms. */
  let at = Number.isFinite(saved?.at) ? saved.at : null;
  /** Counts what was done to it here: a view that has its own fog takes this one then. */
  let of = 0;
  const clear = () => {
    if (marks) of += 1;
    [marks, isDrawn] = ['', false];
  };
  return {
    /** What the time since then dried of it. A clock that was set back changes nothing. */
    live(now) {
      if (at === null || !marks || now < at) return void (at = now);
      const steps = Math.floor((now - at) / DRIES);
      if (!steps) return;
      at += steps * DRIES;
      const left = steps >= MOST ? '' : marks.replace(/[1-9]/g, (one) => Math.max(0, one - steps));
      if (/[1-9]/.test(left)) marks = left;
      else clear();
    },
    /** All of it fogged anew: what was drawn is gone. */
    mist(now) {
      [marks, isDrawn, at] = [String(MOST).repeat(COUNT), false, now];
      of += 1;
    },
    /** Gotchii with a finger, where there is fog for one, else over the first. */
    draw() {
      if (!marks) return;
      const squares = ([x0, y0]) => FACE.flatMap((row, y) => [...row].flatMap((one, x) => (one === '#' ? Array.from({ length: SCALE * SCALE }, (_, i) => (y0 + y * SCALE + Math.floor(i / SCALE)) * GLASS[0] + x0 + x * SCALE + (i % SCALE)) : [])));
      const his = squares(ROOM.find((room) => squares(room).every((i) => marks[i] !== '0')) ?? ROOM[0]);
      const next = [...marks];
      for (const i of his) next[i] = '0';
      [marks, isDrawn] = [next.join(''), true];
      of += 1;
    },
    /** → null, or why not */
    set(to, now) {
      if (!isGlass(to?.marks)) return 'it is not said what is on the glass';
      marks = /[1-9]/.test(to.marks) ? to.marks : '';
      isDrawn = marks !== '' && to.isDrawn === true;
      at = now;
      return null;
    },
    reset: clear,
    /** What the text says of it: fact → whether it is so. */
    told() {
      const isFogged = marks !== '' && marks.replaceAll('0', '').length > COUNT * SEEN;
      return { 'Pane is Fogged': isFogged, 'Pane is Drawn On': isFogged && isDrawn };
    },
    /** As `state.pane` has it. */
    look: () => ({ marks, isDrawn, of }),
    save: () => (marks ? { marks, isDrawn, at } : null),
  };
}
