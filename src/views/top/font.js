/**
 * The letters of the box: 7 px high, the small ones 5, as wide as they need, one apart; a line is 12. English and French, with their accents.
 * A glyph is its rows, from the row it begins on (0: the top of a capital, 2: of a small letter; the line they stand on is under row 6).
 */
const GLYPHS = {
  A: '.##. #..# #..# #### #..# #..# #..#', B: '###. #..# #..# ###. #..# #..# ###.', C: '.### #... #... #... #... #... .###', D: '###. #..# #..# #..# #..# #..# ###.',
  E: '#### #... #... ###. #... #... ####', F: '#### #... #... ###. #... #... #...', G: '.### #... #... #.## #..# #..# .###', H: '#..# #..# #..# #### #..# #..# #..#',
  I: '### .#. .#. .#. .#. .#. ###', J: '..## ...# ...# ...# ...# #..# .##.', K: '#..# #..# #.#. ##.. #.#. #..# #..#', L: '#... #... #... #... #... #... ####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#', N: '#...# ##..# ##..# #.#.# #..## #..## #...#', O: '.##. #..# #..# #..# #..# #..# .##.', P: '###. #..# #..# ###. #... #... #...',
  Q: '.##. #..# #..# #..# #..# #.## .###', R: '###. #..# #..# ###. #.#. #..# #..#', S: '.### #... #... .##. ...# ...# ###.', T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#..# #..# #..# #..# #..# #..# .##.', V: '#...# #...# #...# #...# .#.#. .#.#. ..#..', W: '#...# #...# #...# #.#.# #.#.# ##.## #...#', X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..', Z: '#### ...# ..#. .#.. #... #... ####',
  a: '2 .##. ...# .### #..# .###', b: '#... #... ###. #..# #..# #..# ###.', c: '2 .## #.. #.. #.. .##', d: '...# ...# .### #..# #..# #..# .###', e: '2 .##. #..# #### #... .###',
  f: '.## .#. ### .#. .#. .#. .#.', g: '2 .### #..# #..# .### ...# .##.', h: '#... #... ###. #..# #..# #..# #..#', i: '# . # # # # #', j: '.# .. .# .# .# .# .# #.', k: '#... #... #..# #.#. ##.. #.#. #..#',
  l: '#. #. #. #. #. #. .#', m: '2 ####. #.#.# #.#.# #.#.# #.#.#', n: '2 ###. #..# #..# #..# #..#', o: '2 .##. #..# #..# #..# .##.', p: '2 ###. #..# #..# #..# ###. #... #...', q: '2 .### #..# #..# #..# .### ...# ...#',
  r: '2 #.# ##. #.. #.. #..', s: '2 .### #... .##. ...# ###.', t: '.#. .#. ### .#. .#. .#. .##', u: '2 #..# #..# #..# #..# .###', v: '2 #...# #...# .#.#. .#.#. ..#..', w: '2 #...# #.#.# #.#.# #.#.# .#.#.',
  x: '2 #..# #..# .##. #..# #..#', y: '2 #..# #..# #..# .### ...# .##.', z: '2 #### ..#. .#.. #... ####',
  ı: '2 # # # # #', æ: '2 .##.#. ...#.# .##### #..#.. .##.##', œ: '2 .##.#. #..#.# #..### #..#.. .##.##', Æ: '.##### #..#.. #..#.. ###### #..#.. #..#.. #..###', Œ: '.##### #..#.. #..#.. #..##. #..#.. #..#.. .#####',
  0: '.##. #..# #..# #..# #..# #..# .##.', 1: '.# ## .# .# .# .# .#', 2: '.##. #..# ...# ..#. .#.. #... ####', 3: '.##. #..# ...# .##. ...# #..# .##.', 4: '..## .#.# #..# #### ...# ...# ...#', 5: '#### #... ###. ...# ...# #..# .##.',
  6: '.##. #... #... ###. #..# #..# .##.', 7: '#### ...# ...# ..#. ..#. .#.. .#..', 8: '.##. #..# #..# .##. #..# #..# .##.', 9: '.##. #..# #..# .### ...# ...# .##.',
  '.': '6 #', ',': '6 .# .# #.', ':': '3 # . . #', ';': '3 .# .. .. .# #.', '!': '# # # # # . #', '?': '.##. #..# ...# ..#. .#.. .... .#..', '…': '6 #.#.#', '-': '4 ###', '–': '4 ####', '—': '4 ######',
  '’': '.# .# #.', "'": '# # #', '‘': '#. #. .#', '“': '.#.# #.#. #.#.', '”': '.#.# .#.# #.#.', '"': '#.# #.#', '«': '3 ..#.# .#.#. #.#.. .#.#. ..#.#', '»': '3 #.#.. .#.#. ..#.# .#.#. #.#..',
  '(': '.# #. #. #. #. #. .#', ')': '#. .# .# .# .# .# #.', '/': '..# ..# .#. .#. .#. #.. #..', '%': '##..# ##..# ...#. ..#.. .#... #..## #..##', '+': '2 ..#.. ..#.. ##### ..#.. ..#..', '=': '3 ### ... ###', '*': '1 #.# .#. #.#', '&': '.#... #.#.. #.#.. .#... #.#.# #..#. .##.#',
  '•': '3 ## ##', '✓': '1 ....# ....# ...#. #.#.. .#...', '►': '0 #... ##.. ###. #### ###. ##.. #...', '☐': '0 ##### #...# #...# #...# #...# #...# #####', '☑': '0 ##### #...# #..## ##.## #.#.# #...# #####',
};
/** Over a letter 4 wide: rows above its top, [x, y]. */
const MARKS = {
  '\u0300': [[1, -3], [2, -2]],
  '\u0301': [[2, -3], [1, -2]],
  '\u0302': [[1, -3], [2, -3], [0, -2], [3, -2]],
  '\u0303': [[1, -3], [3, -3], [0, -2], [2, -2]],
  '\u0304': [[0, -2], [1, -2], [2, -2], [3, -2]],
  '\u0308': [[0, -2], [3, -2]],
};
const CEDILLA = '\u0327';
const SPACE = 3;
export const LINE = 12;

const glyphs = Object.fromEntries(
  Object.entries(GLYPHS).map(([letter, text]) => {
    const parts = text.split(' ');
    const top = /^\d$/.test(parts[0]) && letter !== '1' ? Number(parts.shift()) : 0;
    return [letter, { top, wide: parts[0].length, dots: parts.flatMap((row, y) => [...row].flatMap((dot, x) => (dot === '#' ? [[x, top + y]] : []))) }];
  }),
);

const known = new Map();
/** One character → { wide, dots: [[x, y], …] }, or null when there is no such letter. A space has no dots. */
function letterOf(character) {
  if (known.has(character)) return known.get(character);
  const [base, ...marks] = [...character.normalize('NFD')];
  let letter = null;
  if (/^\s$/.test(base)) letter = { wide: SPACE - 1, dots: [] };
  else if (glyphs[base]) {
    const over = marks.filter((mark) => MARKS[mark]);
    const { top, wide, dots } = glyphs[base === 'i' && over.length ? 'ı' : base];
    const wider = base === 'i' && over.length ? 3 : wide;
    const shift = Math.floor((wider - wide) / 2);
    letter = {
      wide: wider,
      dots: [
        ...dots.map(([x, y]) => [x + shift, y]),
        ...over.flatMap((mark) => MARKS[mark].filter(([x]) => wider > 3 || x < 3 || mark === '\u0308').map(([x, y]) => [Math.min(wider - 1, x + Math.max(0, Math.floor((wider - 4) / 2))), y + top + (top ? 0 : 1)])),
        ...(marks.includes(CEDILLA) ? [[Math.floor(wide / 2), 7], [Math.floor(wide / 2) - 1, 8]] : []),
      ],
    };
  }
  known.set(character, letter);
  return letter;
}

/** Whether every character of a text can be written; the ones that cannot. */
export const missing = (text) => [...new Set([...text.normalize('NFC')])].filter((c) => !letterOf(c));
const lettersOf = (text) => [...text.normalize('NFC')].map((c) => letterOf(c) ?? letterOf('?'));
export const widthOf = (text) => lettersOf(text).reduce((sum, { wide }) => sum + wide + 1, 0) - (text ? 1 : 0);

/** Writes a text, the top of its capitals at y. → the x after it */
export function write(screen, text, x, y, colour) {
  for (const { wide, dots } of lettersOf(text)) {
    for (const [dx, dy] of dots) screen.put(x + dx, y + dy, colour);
    x += wide + 1;
  }
  return x;
}

/** A text in lines no wider than this; a space that keeps two words together (French) stays one. */
export function wrap(text, width) {
  const lines = [];
  let line = '';
  // In French a sign with a space before it stays with its word.
  for (const word of text.replace(/ (?=[:;!?»](?: |$|[.,]))|(?<=«) /g, '\u00a0').split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (line && widthOf(longer) > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  return [...lines, line];
}
/** A text cut off with … where it is wider. */
export function fit(text, width) {
  if (widthOf(text) <= width) return text;
  let short = text;
  while (short && widthOf(`${short}…`) > width) short = short.slice(0, -1).trimEnd();
  return `${short}…`;
}
