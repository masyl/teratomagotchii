import { bars } from '../harmony.js';
import { bass, chords, hits, lead } from '../players.js';

/** Bossa nova: a nylon guitar that leans over the bar, a soft bass in two, a stick on the rim, a flute. */

const VERSES = [
  'Cmaj7 | Cmaj7 | D7 | D7', 'Dm7 | G7 | Em7 | A7alt', 'Dm7 | Db7 | Cmaj7 | Cmaj7', 'Fmaj7 | Fm6 | Em7 | A7alt',
  'Em7 | Ebdim7 | Dm7 | G7', 'Cmaj7 | Dbdim7 | Dm7 | G7', 'Cmaj7 | Bm7b5 E7alt | Am7 | Gm7 C7',
];
const SAD = ['Am6 | Am6 | Bm7b5 | E7alt', 'Am7 | Dm7 | Bm7b5 | E7alt', 'Dm7 | G7 | Cmaj7 | Bm7b5 E7alt', 'Am6 | Abdim7 | Gm7 | C7', 'Fmaj7 | Bm7b5 | E7alt | Am6'];
const BRIDGES = ['Dbmaj7 | Dbmaj7 | Gb7 | Gb7', 'Fm7 | Bb7 | Ebmaj7 | Ebmaj7', 'Bm7b5 | E7alt | Am7 | D7', 'Dbm7 | Gb7 | Dm7 | G7', 'Gm7 | C7 | Fmaj7 | Fm6'];
/** Two bars each. */
const COMPING = [
  [[[0, 3], [6, 3], [12, 3]], [[2, 4], [8, 2], [12, 3]]],
  [[[0, 4], [6, 4], [14, 4]], [[4, 4], [10, 5]]],
  [[[2, 3], [6, 4], [12, 2]], [[0, 3], [6, 3], [10, 4]]],
  [[[0, 2], [4, 2], [10, 4]], [[2, 2], [6, 2], [12, 3]]],
];
const RIMS = [['X.....X.....X...', '....X.....X.....'], ['....X.....X.....', 'X.....X.....X...']];
const CELLS = [[[0, 4]], [[0, 2], [2, 2]], [[2, 2]], [[2, 4]], [[0, 2], [2, 4]], [], [[0, 1], [1, 1], [2, 2]]];

export const bossa = {
  id: 'bossa',
  gain: 0.47,
  bpm: [118, 142],
  compose(rnd) {
    const verses = rnd.chance(0.4) ? SAD : VERSES;
    const a = [...bars(rnd.pick(verses)), ...bars(rnd.pick(verses))];
    const b = [...bars(rnd.pick(BRIDGES)), ...bars(rnd.pick([...BRIDGES, ...verses]))];
    const second = rnd.pick(['nylon', 'vibes']);
    return {
      bpm: rnd.between(...this.bpm),
      key: rnd.int(0, 11),
      swing: rnd.between(0, 0.05),
      spice: 0.18,
      rim: rnd.pick(RIMS),
      comping: rnd.shuffle(COMPING).slice(0, 3),
      sections: [
        { name: 'intro', bars: a.slice(4) },
        { name: 'theme', bars: a, lead: 'flute', busy: 0.6 },
        { name: 'theme', bars: a, lead: 'flute', busy: 0.68 },
        { name: 'bridge', bars: b, lead: second, busy: 0.6 },
        { name: 'theme', bars: a, lead: 'flute', busy: 0.65 },
        { name: 'solo', bars: [...a, ...a, ...b], lead: second, busy: 0.82 },
        { name: 'theme', bars: a, lead: 'flute', busy: 0.6 },
        { name: 'end', bars: [[verses === SAD ? 'Am6' : 'Cmaj7']] },
      ],
    };
  },
  play(c) {
    const { rnd, piece, section, bar, memory } = c;
    if (section.name === 'end') {
      chords(c, 'nylonchord', [[0, 24]], { loud: 0.7, strum: 0.05, size: 5, lo: 50 });
      bass(c, 'softbass', 'R...............');
      c.add('rim', 0, 1, 0, 0.5);
      return;
    }
    const pair = bar % 2;
    if (!pair) memory.comping = rnd.pick(piece.comping);
    const thin = section.name === 'intro' && bar < 2;
    hits(c, 'shaker', rnd.pick(['x.o.x.o.x.o.x.o.', 'x.o.X.o.x.o.X.o.', 'o.o.x.ooo.o.x.o.']), 0.6);
    if (!thin) {
      hits(c, 'rim', piece.rim[pair], 0.5);
      hits(c, 'kick', 'x.....o.x.....o.', 0.32);
    }
    if (section.name === 'solo') hits(c, 'ride', 'o...o..?o...o...', 0.5);
    bass(c, 'softbass', rnd.pick(['R.....5.5.....a.', 'R.....5.5.....R.', 'R.....8.5.....a.', 'R.....R.5.....a.']), { loud: 0.85 });
    chords(c, 'nylonchord', memory.comping[pair], { loud: 0.6, strum: 0.004, change: 0.25, lo: 52, hi: 71 });
    if (section.lead) lead(c, section.lead, { ...RANGE[section.lead], cells: CELLS, busy: section.busy, phrases: [2, 4, 4] });
  },
};
const RANGE = { flute: { lo: 67, hi: 88, slides: 0.12 }, nylon: { lo: 60, hi: 81, slides: 0.1 }, vibes: { lo: 62, hi: 84, slides: 0 } };
