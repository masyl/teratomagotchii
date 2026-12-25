/**
 * The photos of the instant camera (docs/VIEWS.md part 6.5), a part of the game that every view shares: twelve at most. Each has a picture, what is drawn on it, whether it has come out all of the
 * way (developed), and the place where it was last. Where it is now, or which hand has it, is a fact (`Photo One is on Mirror.`), and so is `Photo One is Developed`. Pure: no DOM, no three.js.
 *
 * A picture is text, as src/render/snapshot.js writes it: 32 × 32, two characters each. A view with a lens says what it saw; `Toma pokes Camera.` in any other view makes a plain one here: Gotchii in the flash.
 */
import { INKS } from '../util/inks.js';

/** In the order of the ids of the 3D: photo-1 is Photo One. */
export const PHOTO_NAMES = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'].map((number) => `Photo ${number}`);
const SIDE = 32;
/** The whole card, squares across and down: what one draws on. */
export const CARD = [40, 43];
export const BARE = '.'.repeat(CARD[0] * CARD[1]);

/** Steps of a channel in the text of a picture: the look of the pixel 3D gives 14, so nothing is lost. */
export const LEVELS = 14;
export const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const isPicture = (text, size = SIDE) => typeof text === 'string' && text.length === size * size * 2 && /^[\w-]*$/.test(text);
/** The pixels of such a text: [r, g, b] for each, 0..255. */
export function pixelsOf(text) {
  const out = [];
  for (let i = 0; i < text.length; i += 2) {
    const all = (DIGITS.indexOf(text[i]) << 6) | DIGITS.indexOf(text[i + 1]);
    out.push([all >> 8, (all >> 4) & 15, all & 15].map((v) => Math.min(255, Math.round((v / (LEVELS - 1)) * 255))));
  }
  return out;
}
const isMarks = (text) => typeof text === 'string' && text.length === BARE.length && new RegExp(`^[.0-${INKS.length - 1}]*$`).test(text);

/**
 * Him in the flash, and nobody else: a lump that is wider than it is high and has no neck, no ears and no nose; one large round eye, one small one, three dark tufts that stand away from him, spots,
 * and a mouth to one side with a single tooth and a drip. (No picture may look like Toma: docs/VIEWS.md part 11.)
 */
function plainPicture() {
  const [WALL, TABLE, SHADE, LINE, DARK, SKIN, LIT, SPOT, WHITE] = [[5, 5, 6], [6, 4, 3], [3, 2, 2], [2, 1, 1], [3, 2, 1], [10, 8, 5], [12, 10, 7], [7, 5, 3], [13, 13, 12]];
  const within = (x, y, [cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
  const TUFTS = [[4, 10, -4, 3], [14, 7, 1, 4], [27, 11, 4, 3]];
  const at = (x, y) => {
    // Hairs as strokes, from a foot on him outward.
    if (TUFTS.some(([cx, cy, dx]) => [-2, 0, 2].some((k) => [0, 1, 2, 3, 4].some((n) => x === Math.round(cx + k + (dx * n) / 4) && y === cy + 2 - n)))) return DARK;
    if (within(x, y, [9.5, 16, 5, 5])) return within(x, y, [10.5, 16.5, 2.6, 2.6]) ? (x === 9 && y === 15 ? WHITE : LINE) : within(x, y, [9.5, 16, 4.1, 4.1]) ? WHITE : LINE;
    if (within(x, y, [21.5, 15.5, 3, 3])) return within(x, y, [21.5, 15.7, 1.3, 1.3]) ? LINE : within(x, y, [21.5, 15.5, 2.2, 2.2]) ? WHITE : LINE;
    if (y >= 22 && y <= 23 && x >= 15 && x <= 21) return x >= 18 && x <= 19 ? WHITE : LINE;
    if (y >= 24 && y <= 26 && x === 16) return WHITE;
    const body = [15.5, 18.5, 15, 9.5];
    if (within(x, y, body)) {
      if (!within(x, y, [15.5, 18.5, 14.1, 8.6])) return LINE;
      if (within(x, y, [5, 23, 2.4, 1.8]) || within(x, y, [26, 21, 2, 2.4]) || within(x, y, [15, 12, 2, 1.2])) return SPOT;
      return y < 14 + (x % 2) ? LIT : SKIN;
    }
    return y > 25 && y < 30 && within(x, y, [17, 27.5, 15, 3]) ? SHADE : y > 20 ? TABLE : WALL;
  };
  let text = '';
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const [r, g, b] = at(x, y);
    const all = (r << 8) | (g << 4) | b;
    text += DIGITS[all >> 6] + DIGITS[all & 63];
  }
  return text;
}

let plain = null;
/** saved: what save() gave; before: [{ n, place, own }] of the 3D's record, when only it knew. */
export function createPhotos({ saved = null, before = [] } = {}) {
  /** name → { picture, marks, isDeveloped, at } */
  const album = new Map();
  const entry = ({ picture, marks, isDeveloped, at }) => ({ picture: isPicture(picture) ? picture : null, marks: isMarks(marks) ? marks : BARE, isDeveloped: isDeveloped !== false, at: typeof at === 'string' ? at : null });
  if (saved) for (const name of PHOTO_NAMES) if (saved[name]) album.set(name, entry(saved[name]));
  if (!saved) for (const { n, place, own } of before) if (PHOTO_NAMES[n - 1]) album.set(PHOTO_NAMES[n - 1], entry({ picture: own.picture, marks: own.marks, isDeveloped: !(own.seen < 1), at: place }));
  let shown = null;
  const change = (name, to) => {
    shown = null;
    if (to) album.set(name, to);
    else album.delete(name);
  };

  /** What does not agree with the facts yet, as sentences. here: the place where Toma is. */
  function owed(facts, here) {
    const said = [];
    const had = new Set(facts);
    const all = facts.filter((fact) => /Photo /.test(fact));
    for (const name of PHOTO_NAMES) {
      const one = album.get(name);
      const place = all.map((fact) => (fact.startsWith(`${name} is on `) ? fact.slice(name.length + 7, -1) : null)).find(Boolean) ?? null;
      const isHeld = had.has(`Toma holds ${name}.`);
      if (!one) {
        if (place) said.push(`${name} is not on ${place}.`);
        if (isHeld) said.push(`Toma does not hold ${name}.`);
        for (const word of ['Developed', 'Prop']) if (had.has(`${name} is ${word}.`)) said.push(`${name} is not ${word}.`);
        continue;
      }
      if (!had.has(`${name} is Prop.`)) said.push(`${name} is Prop.`);
      if (!place && !isHeld) said.push(`${name} is on ${one.at ?? here}.`);
      else one.at = isHeld ? null : place;
      if (had.has(`${name} is Developed.`)) one.isDeveloped = true;
      else if (one.isDeveloped) said.push(`${name} is Developed.`);
    }
    const isEmpty = album.size === PHOTO_NAMES.length;
    if (had.has('Camera is Empty.') !== isEmpty) said.push(`Camera is ${isEmpty ? '' : 'not '}Empty.`);
    return said;
  }

  return {
    owed,
    /** One more, at that place. → its name, or null: the film is used up */
    take(at) {
      const name = PHOTO_NAMES.find((one) => !album.has(one));
      if (name) change(name, entry({ picture: (plain ??= plainPicture()), isDeveloped: false, at }));
      return name ?? null;
    },
    /** As a view has it: { name, picture, marks, isDeveloped }, at that place if it is a new one; isGone: it is torn. → null, or why not */
    set({ name, isGone = false, ...given } = {}, here) {
      if (!PHOTO_NAMES.includes(name)) return 'there is no such photo';
      const was = album.get(name);
      if (isGone) change(name, null);
      else change(name, { ...entry({ at: here, ...was, ...given }), at: was ? was.at : here });
      return null;
    },
    tear: (name) => change(name, null),
    /** Time went by. */
    develop() {
      for (const one of album.values()) one.isDeveloped = true;
    },
    /** As `state.photos` has them: { 'Photo One': { picture, marks } }. The same object until something changes. */
    look: () => (shown ??= Object.fromEntries([...album].map(([name, { picture, marks }]) => [name, { picture, marks }]))),
    save: () => Object.fromEntries([...album].map(([name, { picture, marks, isDeveloped, at }]) => [name, { picture, ...(marks !== BARE && { marks }), isDeveloped, at }])),
  };
}
