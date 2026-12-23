import { bars } from '../harmony.js';
import { bass, chords, hits, lead } from '../players.js';

/** Lo-fi hip hop: a few warm chords from a worn tape, late dusty drums, a soft round bass, a melody that hardly wakes up. */

const LOOPS = [
  'Dm7 | G7 | Cmaj7 | Am7', 'Fmaj7 | Em7 | Am7 | Am7', 'Fmaj7 | Fm6 | Em7 | A7alt', 'Cmaj7 | Bm7b5 E7alt | Am7 | Gm7 C7',
  'Fmaj7 | E7alt | Am7 | C7', 'Dm7 | Em7 | Fmaj7 | Em7', 'Am7 | Dm7 | Fmaj7 | E7alt', 'Abmaj7 | Gm7 | Fm7 | Gm7', 'Cmaj7 | Am7 | Dm7 | Gsus',
];
const COMPING = [[[0, 15]], [[0, 7], [10, 6]], [[0, 5], [7, 8]], [[0, 10], [11, 4]], [[0, 3], [3, 12]], [[2, 13]]];
const KICKS = ['X......x..x.....', 'X..x......x..?..', 'X.....x...X.....', 'X......xx.......', 'X.x.......x....?'];
const CELLS = [[[0, 2], [2, 2]], [[0, 4]], [[2, 2]], [], [[3, 3]], [[0, 1], [1, 3]], [[0, 3], [3, 1]]];

export const lofi = {
  id: 'lofi',
  gain: 0.58,
  bpm: [68, 86],
  compose(rnd) {
    const loop = bars(rnd.pick(LOOPS));
    const other = rnd.chance(0.5) ? bars(rnd.pick(LOOPS)) : loop;
    const twice = (list) => [...list, ...list];
    const [first, second] = rnd.shuffle(['vibes', 'felt', 'felt']);
    return {
      bpm: rnd.between(...this.bpm),
      key: rnd.int(0, 11),
      swing: rnd.between(0.18, 0.36),
      spice: 0.12,
      lazy: rnd.between(0.012, 0.03),
      kick: rnd.shuffle(KICKS).slice(0, 2),
      hat: rnd.pick(['x.x.x.x.x.x.x.x.', 'x.x.x.xxx.x.x.x.', 'x.xox.x.x.xox.x.']),
      sections: [
        { name: 'intro', bars: loop },
        { name: 'beat', bars: twice(loop), beat: true },
        { name: 'theme', bars: twice(loop), beat: true, lead: first, busy: 0.6 },
        { name: 'break', bars: other, lead: second, busy: 0.5 },
        { name: 'theme', bars: twice(other), beat: true, lead: second, busy: 0.65 },
        { name: 'theme', bars: twice(loop), beat: true, lead: first, busy: 0.6 },
        { name: 'end', bars: [loop[2]] },
      ],
    };
  },
  play(c) {
    const { rnd, piece, section, last } = c;
    for (let i = rnd.int(1, 5); i > 0; i--) c.add('dust', rnd.int(0, 15), 1, 0, rnd.between(0.1, 0.9) ** 2);
    // A tape that turns unevenly: the pitch wanders, a little further each bar, and comes back. Cents.
    const drift = 9 * Math.sin((c.memory.tape = (c.memory.tape ?? rnd.between(0, 6)) + rnd.between(0.4, 0.9)));
    const tape = { add: (inst, step, steps, midi, loud, more) => c.add(inst, step, steps, midi, loud, { drift, ...more }) };
    const player = { ...c, ...tape };
    if (section.name === 'end') {
      chords(player, 'keys', [[0, 20]], { loud: 0.6, strum: 0.05, size: 5 });
      return;
    }
    if (section.beat) {
      const lazy = { add: (inst, step, steps, midi, loud) => c.add(inst, step, steps, midi, loud, { late: piece.lazy }) };
      hits(c, 'kick', rnd.pick(piece.kick), 0.8);
      hits({ ...c, ...lazy }, 'dusty', last ? '....X.......X.xo' : '....X.......X..?', 0.7);
      hits(c, 'hat', rnd.chance(0.15) ? 'x.x.x.x.x.x.xxx.' : piece.hat, 0.45);
    }
    if (section.beat || section.name === 'break') bass(player, 'round', rnd.pick(['R......5R.....a.', 'R.........R...a.', 'R......R..5.....', 'R...........8.a.']), { loud: 0.85 });
    chords(player, 'keys', rnd.pick(COMPING), { loud: 0.36, strum: rnd.between(0.008, 0.03), size: rnd.pick([4, 4, 5]), change: 0.25, lo: 50, hi: 71 });
    if (section.lead) lead(player, section.lead, { ...RANGE[section.lead], cells: CELLS, busy: section.busy, phrases: [2, 2, 4] });
  },
};
const RANGE = { vibes: { lo: 64, hi: 83, slides: 0 }, felt: { lo: 62, hi: 81, slides: 0.04 } };
