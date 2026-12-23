/**
 * Capitals, figures and accents for what is printed or written on things: 5 texels high, one apart, most of them 3 wide.
 * An accent stands over its letter, 3 texels above it. What is on the screen itself is the HUD's font, not this one.
 */
const HIGH = 5;
const GLYPHS = {
  A: '.#.#.#####.##.#', B: '##.#.###.#.###.', C: '.###..#..#...##', D: '##.#.##.##.###.', E: '####..##.#..###', F: '####..##.#..#..',
  G: '.###..#.##.#.##', H: '#.##.#####.##.#', I: '#####', J: '..#..#..##.#.#.', K: '#.##.###.#.##.#', L: '#..#..#..#..###',
  M: '#...###.###.#.##...##...#', N: '#..###.##.###..##..#', O: '.#.#.##.##.#.#.', P: '##.#.###.#..#..', Q: '.#.#.##.####.##', R: '##.#.###.#.##.#',
  S: '.###...#...###.', T: '###.#..#..#..#.', U: '#.##.##.##.####', V: '#.##.##.##.#.#.', W: '#...##...##.#.###.###...#', X: '#.##.#.#.#.##.#',
  Y: '#.##.#.#..#..#.', Z: '###..#.#.#..###',
  0: '####.##.##.####', 1: '.#.##..#..#.###', 2: '###..#####..###', 3: '###..####..####', 4: '#.##.####..#..#', 5: '####..###..####',
  6: '####..####.####', 7: '###..#..#..#..#', 8: '####.#####.####', 9: '####.####..####',
  '-': '......###......', ':': '.#.#.', '.': '....#', ' ': '..........', '?': '###..#.#.....#.', '\'': '##...', '’': '##...',
};
/** [x, y] over a letter 3 wide. */
const ACCENTS = {
  '\u0300': [[0, -3], [1, -2]], // grave
  '\u0301': [[2, -3], [1, -2]], // acute
  '\u0302': [[1, -3], [0, -2], [2, -2]], // circumflex
  '\u0308': [[0, -2], [2, -2]], // diaeresis
};

/** → [{ glyph, wide, accents }]; a character that is not there is a space. */
const letters = (text) =>
  [...text.toUpperCase().normalize('NFD').replace(/\u00a0/g, ' ')].reduce((out, c) => {
    if (ACCENTS[c]) out.at(-1)?.accents.push(...ACCENTS[c]);
    else {
      const glyph = GLYPHS[c] ?? GLYPHS[' '];
      out.push({ glyph, wide: glyph.length / HIGH, accents: [] });
    }
    return out;
  }, []);

export const textWidth = (text, scale = 1) => letters(text).reduce((sum, { wide }) => sum + wide + 1, -1) * scale;

/** Prints with `put` of a pixelTexture, the top left of the letters (without their accents) at [x, y]. */
export function print(put, text, x, y, color, scale = 1) {
  for (const { glyph, wide, accents } of letters(text)) {
    [...glyph].forEach((dot, k) => dot === '#' && put(x + (k % wide) * scale, y + Math.floor(k / wide) * scale, color, scale, scale));
    for (const [dx, dy] of accents) put(x + (dx + (wide - 3) / 2) * scale, y + dy * scale, color, scale, scale);
    x += (wide + 1) * scale;
  }
}
