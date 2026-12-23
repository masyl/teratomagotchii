import { bars, ladder, nearest } from '../harmony.js';
import { chords, fill, hits, lead } from '../players.js';

/** Funk: everything on the one. A slapped bass riff, a scratching guitar, a clavinet, horns that stab, a buzzing lead. */

const MINOR = { scale: [0, 2, 3, 5, 7, 9, 10], blues: [0, 3, 5, 6, 7, 10], vamps: ['Cm7 | F7 | Cm7 | F7', 'Cm7 | Cm7 | Cm7 | F7', 'Cm7 | Bb7 | Cm7 | Bb7', 'Cm7 | Cm7 | Eb7 | F7'], bridges: ['F7 | F7 | G7alt | G7alt', 'Abmaj7 | Gm7 | Fm7 | G7alt', 'Eb7 | F7 | Ab7 | G7'] };
const MAJOR = { scale: [0, 2, 4, 5, 7, 9, 10], blues: [0, 3, 4, 5, 7, 10], vamps: ['C7 | C7 | C7 | F7', 'C7 | F7 | C7 | F7', 'C7 | C7 | Bb7 | F7', 'C7 | C7 | Gm7 | C7'], bridges: ['F7 | F7 | D7 | G7', 'Bb7 | F7 | C7 | C7', 'Am7 | D7 | Gm7 | C7'] };
const KICKS = ['X..x..x...x..x..', 'X.....x.x.x....x', 'X.x....x..x..x..', 'X..x....x.x...?.', 'X......x..xx....'];
const SNARES = ['....X..o.o..X..o', '....X..o.o.oX...', '....X.......X.?o', '..o.X..o....X.o.'];
const HATS = ['xoxoxoxoxoxoxoxo', 'x.xxx.xxx.xxx.xx', 'xxoxxxoxxxoxxxox'];
const SCRATCHES = ['..x.X.xx..x.X.x.', 'x.xX..x.x.xX..xx', '..xx..X...xx..X.', 'xxX.xxX.xx.Xx.X.', '...X..x....X.xx.'];
const CELLS = [[[0, 1], [1, 1], [2, 2]], [[0, 2], [2, 1], [3, 1]], [[1, 1], [2, 1], [3, 1]], [[2, 2]], [[0, 3], [3, 1]], [[0, 1], [3, 1]], [[0, 4]], [[0, 2], [2, 2]]];

/** A bass riff of one bar: always the one, then a few places among the sixteenths. */
const riff = (rnd) => [0, ...[2, 3, 5, 6, 7, 8, 10, 11, 13, 14, 15].filter((step) => rnd.chance(step % 4 === 2 || step === 3 || step === 11 ? 0.5 : 0.28))]
  .map((step) => ({ step, does: step ? rnd.weighted([['root', 5], ['octave', 4], ['seventh', 3], ['fifth', 2], ['fourth', 2], ['ghost', 3]]) : 'root' }));
const horns = (rnd) => {
  const steps = rnd.pick([[0], [6], [2, 3], [0, 3], [10, 11], [4, 7], [6, 8, 11], [0, 6]]);
  return steps.map((step, i) => [step, i === steps.length - 1 && rnd.chance(0.4) ? 4 : 1]);
};

export const funk = {
  id: 'funk',
  gain: 0.47,
  bpm: [96, 114],
  compose(rnd) {
    const mood = rnd.chance(0.55) ? MINOR : MAJOR;
    const key = rnd.int(0, 11);
    const vamp = bars(rnd.pick(mood.vamps));
    const bridge = bars(rnd.pick(mood.bridges));
    const [first, second] = rnd.shuffle(['buzz', 'organ']);
    return {
      bpm: rnd.between(...this.bpm),
      key,
      swing: rnd.between(0.04, 0.2),
      spice: 0.08,
      blues: mood.blues.map((s) => (s + key) % 12),
      riffs: [riff(rnd), riff(rnd), riff(rnd)],
      stabs: [horns(rnd), horns(rnd), horns(rnd)],
      kick: rnd.shuffle(KICKS).slice(0, 2),
      hat: rnd.pick(HATS),
      scratch: rnd.shuffle(SCRATCHES).slice(0, 2),
      sections: [
        { name: 'break', bars: vamp },
        { name: 'groove', bars: [...vamp, ...vamp], horns: true },
        { name: 'theme', bars: [...vamp, ...vamp], lead: first, busy: 0.6 },
        { name: 'bridge', bars: [...bridge, ...bridge], horns: true, other: true },
        { name: 'solo', bars: [...vamp, ...vamp, ...vamp, ...vamp], lead: second, busy: 0.85 },
        { name: 'break', bars: vamp },
        { name: 'theme', bars: [...vamp, ...vamp], lead: first, busy: 0.7, horns: true },
        { name: 'bridge', bars: [...bridge, ...bridge], horns: true, other: true },
        { name: 'groove', bars: [...vamp, ...vamp], lead: first, busy: 0.5, horns: true },
        { name: 'end', bars: [vamp[0]] },
      ],
    };
  },
  play(c) {
    const { rnd, piece, section, bar, last } = c;
    if (section.name === 'end') {
      for (const [inst, size] of [['brass', 4], ['clav', 3]]) chords(c, inst, [[0, 3]], { size, loud: 0.9, lo: 58, hi: 78 });
      c.add('slap', 0, 6, nearest(ladder([c.at(0).root], 28, 45), 34), 1);
      for (const drum of ['kick', 'snare', 'crash']) c.add(drum, 0, 1, 0, 0.8);
      return;
    }
    const bare = section.name === 'break';
    const from = last ? rnd.pick([10, 12, 12, 14]) : 16;
    if (bar === 0 && !bare) c.add('crash', 0, 1, 0, 0.6);
    hits(c, 'kick', rnd.pick(piece.kick), 0.9);
    hits(c, 'snare', rnd.pick(SNARES).slice(0, from).padEnd(16, '.'), 0.85);
    hits(c, 'hat', piece.hat.slice(0, from).padEnd(16, '.'), 0.65);
    if (rnd.chance(0.3)) c.add('open', rnd.pick([2, 6, 10, 14]), 1, 0, 0.45);
    if (last) fill(c, from, { busy: 0.8, loud: 0.75 });

    // The riff, now and then with other notes; the bridge has one of its own.
    const line = piece.riffs[section.other ? 2 : bar % 4 === 3 ? 1 : 0].map((n) => (n.step && rnd.chance(0.14) ? { ...n, does: rnd.pick(['octave', 'seventh', 'fifth', 'ghost']) } : n));
    if (rnd.chance(0.2)) line.push({ step: 15, does: 'next' });
    const steps = [...new Map(line.map((n) => [n.step, n])).values()].sort((a, b) => a.step - b.step);
    steps.forEach(({ step, does }, i) => {
      const chord = c.at(step);
      const root = nearest(ladder([chord.root], 28, 45), 34);
      const up = { root: 0, ghost: 0, octave: 12, fifth: 7, fourth: 5, seventh: 10 }[does];
      const midi = does === 'next' ? nearest(ladder([c.next.root], 28, 45), root) + rnd.pick([-1, 1]) : root + up;
      const room = (steps[i + 1]?.step ?? 16) - step;
      c.add(does === 'octave' ? 'pop' : 'slap', step, does === 'ghost' ? 0.4 : Math.min(room, step ? 2 : 3) * 0.8, midi, does === 'ghost' ? 0.35 : step ? rnd.between(0.65, 0.85) : 1);
    });

    if (!bare || bar > 1) {
      // X: the chord rings; x: the strings are only scratched.
      [...rnd.pick(piece.scratch)].forEach((mark, step) => {
        if (mark === 'x') c.add('scratch', step, 1, 60, rnd.between(0.4, 0.8));
        if (mark === 'X') chords(c, 'chank', [[step, 1]], { size: 3, lo: 60, hi: 77, loud: 0.8, strum: 0.004 });
      });
    }
    if (!bare && section.name !== 'solo') chords(c, 'clav', rnd.pick([[[0, 1], [3, 1], [6, 2]], [[2, 1], [5, 1], [10, 1], [11, 2]], [[7, 1], [10, 2]], [[0, 2], [6, 1], [9, 1], [14, 1]]]), { size: 3, lo: 50, hi: 67, loud: 0.6, change: 0.15 });
    if (section.horns && (bar % 2 || rnd.chance(0.3))) chords(c, 'brass', piece.stabs[bar % 4 === 3 ? 1 : section.other ? 2 : 0], { size: 4, lo: 60, hi: 79, loud: 0.85, change: 0.1 });
    if (section.lead) lead(c, section.lead, { ...RANGE[section.lead], cells: CELLS, scale: rnd.chance(0.6) ? piece.blues : null, busy: section.busy });
  },
};
const RANGE = { buzz: { lo: 55, hi: 79, slides: 0.3 }, organ: { lo: 62, hi: 84, slides: 0.08 } };
