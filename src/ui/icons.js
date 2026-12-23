/** Pixel icons, one character per pixel ('#': drawn), as inline SVG in the text's colour. */

const RIGHT_HAND = [
  '.....#.....',
  '...#.#.#...',
  '...#.#.#.#.',
  '...#.#.#.#.',
  '...#.#.#.#.',
  '#..#######.',
  '##.#######.',
  '.#########.',
  '..########.',
  '...######..',
  '...######..',
];
const LEFT_HAND = RIGHT_HAND.map((row) => [...row].reverse().join(''));

const ICONS = {
  left: LEFT_HAND,
  right: RIGHT_HAND,
  both: LEFT_HAND.map((row, i) => `${row}.${RIGHT_HAND[i]}`),
  eye: [
    '....#####....',
    '..##.....##..',
    '.#...###...#.',
    '#...#..##...#',
    '#...#####...#',
    '.#...###...#.',
    '..##.....##..',
    '....#####....',
  ],
  pixels: [
    '####....###',
    '####....###',
    '####....###',
    '####....###',
    '....####...',
    '....####...',
    '....####...',
    '....####...',
    '####....###',
    '####....###',
    '####....###',
  ],
  sound: [
    '....#....#...',
    '...##..#..#..',
    '..###...#..#.',
    '#####.#..#.#.',
    '#####..#.#.#.',
    '#####..#.#.#.',
    '#####.#..#.#.',
    '..###...#..#.',
    '...##..#..#..',
    '....#....#...',
  ],
  muted: [
    '....#........',
    '...##........',
    '..###.#...#..',
    '#####..#.#...',
    '#####...#....',
    '#####...#....',
    '#####..#.#...',
    '..###.#...#..',
    '...##........',
    '....#........',
  ],
  forearm: [
    '..#.#.#..',
    '..#.#.#.#',
    '#.#.#.#.#',
    '#.#######',
    '#########',
    '.########',
    '..######.',
    '...####..',
    '...####..',
    '...####..',
    '...####..',
    '...####..',
    '...####..',
  ],
  noForearm: [
    '..#.#.#..',
    '..#.#.#.#',
    '#.#.#.#.#',
    '#.#######',
    '#########',
    '.########',
    '..######.',
    '...#.#...',
    '....#.#..',
    '.........',
    '...#.#...',
    '.........',
    '.........',
  ],
  lock: [
    '..###..',
    '.#...#.',
    '.#...#.',
    '#######',
    '###.###',
    '###.###',
    '#######',
  ],
  close: [
    '#.....#',
    '##...##',
    '.##.##.',
    '..###..',
    '.##.##.',
    '##...##',
    '#.....#',
  ],
};

const SVG = 'http://www.w3.org/2000/svg';
/** CSS px per icon pixel. */
const SCALE = 2;

export function icon(name) {
  const rows = ICONS[name];
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${rows[0].length} ${rows.length}`);
  svg.setAttribute('width', rows[0].length * SCALE);
  svg.setAttribute('height', rows.length * SCALE);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', rows.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join(''));
  path.setAttribute('fill', 'currentColor');
  svg.append(path);
  return svg;
}
