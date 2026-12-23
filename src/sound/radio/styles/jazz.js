import { bars } from '../harmony.js';
import { bass, chords, fill, hits, lead } from '../players.js';

/** Smooth jazz: an electric piano, a soft backbeat, and a saxophone or a clean guitar that takes its time. */

const VERSES = [
  'Dm7 | G7 | Cmaj7 | Am7',
  'Fmaj7 | Em7 | Dm7 G7 | Cmaj7',
  'Fmaj7 | E7alt | Am7 | Gm7 C7',
  'Cmaj7 | Am7 | Dm7 | Gsus',
  'Fmaj7 | Gsus | Em7 | Am7',
  'Dm7 | Em7 | Fmaj7 | Gsus',
  'Abmaj7 | Bb7 | Cmaj7 | Cmaj7',
  'Am7 | D7 | Dm7 | G7',
];
const BRIDGES = ['Ebmaj7 | Abmaj7 | Dm7b5 | G7alt', 'Fm7 | Bb7 | Ebmaj7 | Dm7 G7', 'Bm7b5 | E7alt | Am7 | D7', 'Dbmaj7 | Cmaj7 | Dbmaj7 | Gsus'];
const COMPING = [
  [[0, 6], [10, 4]], [[0, 3], [6, 8]], [[2, 2], [6, 6]], [[0, 14]], [[0, 4], [7, 2], [11, 4]], [[3, 4], [10, 5]],
];
const BASS = ['R.....5.8.....a.', 'R..o..R.5.....aa', 'R.....R.R..5..a.', 'R.......5..5..a.', 'R..R....8..7..a.'];
const CELLS = [
  [[0, 4]], [[0, 2], [2, 2]], [[2, 2]], [[0, 3], [3, 1]], [[0, 1], [1, 1], [2, 2]], [[1, 1], [2, 2]], [[0, 2], [2, 1], [3, 1]], [[2, 4]], [[0, 1], [1, 1], [2, 1], [3, 1]],
];

export const jazz = {
  id: 'jazz',
  gain: 0.43,
  bpm: [82, 102],
  compose(rnd) {
    const verse = () => bars(rnd.pick(VERSES));
    const [a, b] = [[...verse(), ...verse()], bars(rnd.pick(BRIDGES))];
    const bridge = [...b, ...bars(rnd.pick(BRIDGES))];
    const [first, second] = rnd.shuffle(['sax', 'guitar']);
    return {
      bpm: rnd.between(...this.bpm),
      key: rnd.int(0, 11),
      swing: rnd.between(0.08, 0.2),
      spice: 0.22,
      kick: rnd.pick(['X.....o.x.?.....', 'X..?..x...x.....', 'X.........x..?..']),
      hat: rnd.pick(['x.oox.oox.oox.oo', 'x.x.x.x.x.x.x.x?', 'o.x.o.xoo.x.o.xo']),
      sections: [
        { name: 'intro', bars: a.slice(0, 4) },
        { name: 'theme', bars: a, lead: first, busy: 0.6 },
        { name: 'theme', bars: a, lead: first, busy: 0.7 },
        { name: 'bridge', bars: bridge, lead: second, busy: 0.6 },
        { name: 'solo', bars: [...a, ...(rnd.chance(0.5) ? a : bridge)], lead: rnd.pick([first, second]), busy: 0.88 },
        { name: 'theme', bars: a, lead: first, busy: 0.65 },
        { name: 'end', bars: [['Cmaj7']] },
      ],
    };
  },
  play(c) {
    const { rnd, piece, section, last } = c;
    if (section.name === 'end') {
      chords(c, 'epiano', [[0, 20]], { loud: 0.36, strum: 0.03 });
      bass(c, 'bass', 'R...............', { loud: 0.8 });
      c.add('ride', 0, 1, 0, 0.6);
      return;
    }
    const intro = section.name === 'intro';
    hits(c, 'hat', piece.hat, 0.42);
    if (!intro || c.bar > 1) {
      hits(c, 'kick', piece.kick, 0.6);
      hits(c, 'rim', '....x.......x..?', 0.6);
    }
    if (section.name === 'solo') hits(c, 'ride', 'x...x..ox...x..?', 0.35);
    if (last) fill(c, rnd.pick([12, 13, 14]), { drums: ['brush', 'tom', 'brush'], loud: 0.5 });
    bass(c, 'bass', rnd.pick(BASS), { loud: 0.85 });
    chords(c, 'epiano', rnd.pick(COMPING), { loud: 0.26, strum: 0.006, change: 0.3 });
    if (intro && c.bar === 3) lead(c, piece.sections[1].lead, { ...RANGE[piece.sections[1].lead], cells: [[[2, 1], [3, 1]], [[0, 2], [2, 2]]], busy: 0.5, phrases: [2] });
    if (section.lead) lead(c, section.lead, { ...RANGE[section.lead], cells: CELLS, busy: section.busy });
  },
};
const RANGE = { sax: { lo: 60, hi: 82, slides: 0.2 }, guitar: { lo: 57, hi: 79, slides: 0.08 } };
