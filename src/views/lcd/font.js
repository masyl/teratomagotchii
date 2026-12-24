/** The letters of the screen: capitals, six dots high, each as wide as it needs. Accents stand on two dots over them, a cedilla hangs one under. */
const LETTERS = {
  A: '.##.|#..#|#..#|####|#..#|#..#', B: '###.|#..#|###.|#..#|#..#|###.', C: '.###|#...|#...|#...|#...|.###', D: '###.|#..#|#..#|#..#|#..#|###.',
  E: '####|#...|###.|#...|#...|####', F: '####|#...|###.|#...|#...|#...', G: '.###|#...|#.##|#..#|#..#|.###', H: '#..#|#..#|####|#..#|#..#|#..#',
  I: '#|#|#|#|#|#', J: '..#|..#|..#|..#|#.#|.#.', K: '#..#|#.#.|##..|##..|#.#.|#..#', L: '#..|#..|#..|#..|#..|###', M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#',
  N: '#..#|##.#|##.#|#.##|#.##|#..#', O: '.##.|#..#|#..#|#..#|#..#|.##.', P: '###.|#..#|#..#|###.|#...|#...', Q: '.##.|#..#|#..#|#..#|#.#.|.#.#',
  R: '###.|#..#|#..#|###.|#.#.|#..#', S: '.###|#...|.##.|...#|...#|###.', T: '###|.#.|.#.|.#.|.#.|.#.', U: '#..#|#..#|#..#|#..#|#..#|.##.',
  V: '#...#|#...#|#...#|.#.#.|.#.#.|..#..', W: '#...#|#...#|#.#.#|#.#.#|##.##|#...#', X: '#..#|#..#|.##.|.##.|#..#|#..#', Y: '#.#|#.#|#.#|.#.|.#.|.#.',
  Z: '####|...#|..#.|.#..|#...|####', Œ: '.######|#..#...|#..###.|#..#...|#..#...|.######', Æ: '.######|#..#...|######.|#..#...|#..#...|#..####',
  0: '.##.|#..#|#..#|#..#|#..#|.##.', 1: '.#|##|.#|.#|.#|.#', 2: '###.|...#|..#.|.#..|#...|####', 3: '###.|...#|.##.|...#|...#|###.', 4: '#..#|#..#|####|...#|...#|...#',
  5: '####|#...|###.|...#|...#|###.', 6: '.##.|#...|###.|#..#|#..#|.##.', 7: '####|...#|..#.|..#.|.#..|.#..', 8: '.##.|#..#|.##.|#..#|#..#|.##.', 9: '.##.|#..#|#..#|.###|...#|.##.',
  ' ': '..|..|..|..|..|..', "'": '#|#|.|.|.|.', '-': '...|...|###|...|...|...', '.': '.|.|.|.|.|#', ',': '.|.|.|.|#|#', '!': '#|#|#|#|.|#', '?': '###|..#|.##|.#.|...|.#.',
  ':': '.|#|.|.|#|.', '(': '.#|#.|#.|#.|#.|.#', ')': '#.|.#|.#|.#|.#|#.', '…': '.....|.....|.....|.....|.....|#.#.#', '"': '#.#|#.#|...|...|...|...', '%': '#..#|...#|..#.|.#..|#...|#..#',
};
/** Over the letter, by combining mark; the cedilla is drawn under it. */
const MARKS = { '\u0301': '..#|.#.', '\u0300': '#..|.#.', '\u0302': '.#.|#.#', '\u0308': '#.#|...', '\u0304': '###|...', '\u0327': '.#' };
const SAME = { '’': "'", '‘': "'", '“': '"', '”': '"', '«': '"', '»': '"', '–': '-', '\u00a0': ' ', '\u202f': ' ' };

/** How high a line is: two dots of accents, six of letters, one under. */
export const LINE = 9;

const cells = (text) => [...text.toUpperCase().normalize('NFC')].map((one) => SAME[one] ?? one).map((one) => ({ one, base: LETTERS[one] ? one : one.normalize('NFD')[0], marks: LETTERS[one] ? [] : [...one.normalize('NFD')].slice(1) }));

/** The characters of a text that the screen has no letter for. */
export const missing = (text) => cells(text).filter(({ base, marks }) => !LETTERS[base] || marks.some((mark) => !MARKS[mark])).map(({ one }) => one);

/** A text → rows of characters for the painter, LINE high. */
export function write(text) {
  const rows = Array.from({ length: LINE }, () => '');
  cells(text).forEach(({ base, marks }, i) => {
    const letter = (LETTERS[base] ?? '####|#..#|#..#|#..#|#..#|####').split('|');
    const width = Math.max(letter[0].length, marks.length ? 3 : 1);
    const line = ['', '', ...letter, ''].map((row) => row.padStart(Math.floor((width + row.length) / 2), '.').padEnd(width, '.'));
    for (const mark of marks) {
      const over = MARKS[mark]?.split('|');
      if (!over) continue;
      const at = Math.floor((width - over[0].length) / 2);
      const put = (row, bits) => (line[row] = [...line[row]].map((was, x) => (bits[x - at] === '#' ? '#' : was)).join(''));
      if (over.length === 1) put(LINE - 1, over[0]);
      else over.forEach((bits, y) => put(y, bits));
    }
    line.forEach((row, y) => (rows[y] += (i ? '.' : '') + row));
  });
  return rows;
}
