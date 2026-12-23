import { bars, ladder, nearest } from '../harmony.js';
import { bass, fill, hits, lead } from '../players.js';

/** Rock: two loud guitars, a bass on the eighths and a drummer who hits hard. Power chords, a riff, pentatonic solos. */

const MINOR = { scale: [0, 3, 5, 7, 10], verses: ['C5 | C5 | Bb5 | F5', 'C5 | Eb5 | F5 | C5', 'C5 | Ab5 | Bb5 | C5', 'C5 | C5 | Ab5 | Bb5', 'C5 | Bb5 | Ab5 | G5'], choruses: ['Ab5 | Bb5 | C5 | C5', 'C5 | Ab5 | Eb5 | Bb5', 'F5 | Ab5 | C5 | Bb5', 'Eb5 | Bb5 | F5 | C5'] };
const MAJOR = { scale: [0, 2, 4, 7, 9], verses: ['C5 | C5 | F5 | C5', 'C5 | F5 | C5 | G5', 'C5 | Bb5 | F5 | C5', 'C5 | G5 | F5 | F5'], choruses: ['C5 | G5 | A5 | F5', 'F5 | G5 | C5 | A5', 'F5 | C5 | G5 | G5', 'A5 | F5 | C5 | G5'] };
/** Good keys for a guitar: E, F, G, A, C, D. */
const KEYS = [4, 5, 7, 9, 0, 2];
const STRUMS = [[[0, 6], [6, 4], [10, 6]], [[0, 4], [4, 2], [6, 6], [12, 4]], [[0, 8], [8, 6], [14, 2]], [[0, 3], [3, 3], [6, 4], [10, 2], [12, 4]]];
const CHUGS = ['X.x.x.x.x.x.x.x.', 'X.xxx.x.X.xxx.x.', 'X..xx.x.x..xx.x?', 'X.x.x.X.x.X.x.x.', 'X.xx..x.X.xx..x.'];
const KICKS = ['X.....x.X.x.....', 'X.....X.x.?...x.', 'X..x....X.x...?.', 'X.x.....X.....x.'];
const CELLS = [[[0, 2], [2, 2]], [[0, 4]], [[0, 1], [1, 1], [2, 2]], [[0, 2], [2, 1], [3, 1]], [[2, 2]], [[0, 1], [1, 1], [2, 1], [3, 1]], [[0, 3], [3, 1]]];
const TUNEFUL = [[[0, 4]], [[0, 2], [2, 2]], [[2, 2]], [[0, 3], [3, 1]]];

/** A bar of a riff: low notes of the scale on a rhythm of its own. */
const riff = (rnd) => {
  const steps = [0];
  while (steps.at(-1) < 13) steps.push(steps.at(-1) + rnd.weighted([[2, 6], [1, 2], [3, 3], [4, 1]]));
  return steps.filter((s) => s < 16).map((step, i) => ({ step, rung: i && rnd.chance(0.65) ? rnd.int(0, 5) : 0 }));
};

export const rock = {
  id: 'rock',
  gain: 0.35,
  bpm: [116, 148],
  compose(rnd) {
    const mood = rnd.chance(0.6) ? MINOR : MAJOR;
    const key = rnd.pick(KEYS);
    const verse = bars(rnd.pick(mood.verses));
    const chorus = bars(rnd.pick(mood.choruses));
    const home = [['C5'], ['C5'], ['C5'], ['C5']];
    const bridge = bars(rnd.pick(mood.choruses));
    return {
      bpm: rnd.between(...this.bpm),
      key,
      swing: 0,
      scale: mood.scale.map((s) => (s + key) % 12),
      riffs: [riff(rnd), riff(rnd)],
      kick: rnd.shuffle(KICKS).slice(0, 2),
      chug: rnd.shuffle(CHUGS).slice(0, 2),
      sections: [
        { name: 'riff', bars: home },
        { name: 'verse', bars: [...verse, ...verse] },
        { name: 'chorus', bars: [...chorus, ...chorus] },
        { name: 'riff', bars: home },
        { name: 'verse', bars: [...verse, ...verse] },
        { name: 'chorus', bars: [...chorus, ...chorus] },
        { name: 'bridge', bars: [...bridge, ...bridge] },
        { name: 'solo', bars: [...verse, ...verse, ...chorus, ...chorus] },
        { name: 'chorus', bars: [...chorus, ...chorus] },
        { name: 'end', bars: [['C5']] },
      ],
    };
  },
  play(c) {
    const { rnd, piece, section, last, bar } = c;
    const chord = c.at(0);
    const power = (step, steps, loud, inst = 'power') => {
      const root = nearest(ladder([c.at(step).root], 38, 50), 43);
      for (const midi of [root, root + 7, root + 12]) c.add(inst, step, steps * 0.95, midi, loud);
    };
    if (section.name === 'end') {
      power(0, 22, 1);
      bass(c, 'rockbass', 'R...............');
      for (const drum of ['kick', 'crash', 'snare']) c.add(drum, 0, 1, 0, 1);
      return;
    }
    // --- Drums ---
    const half = section.name === 'bridge';
    const loud = section.name === 'chorus' || section.name === 'solo';
    if (bar === 0) c.add('crash', 0, 1, 0, 0.9);
    const from = last ? rnd.pick([8, 10, 12]) : rnd.chance(0.12) ? 14 : 16;
    const until = (pattern) => pattern.slice(0, from).padEnd(16, '.');
    hits(c, 'kick', half ? 'X.........?.....' : rnd.pick(piece.kick), 0.95);
    hits(c, 'snare', until(half ? '........X.......' : rnd.chance(0.15) ? '....X..o.o..X...' : '....X.......X...'), 0.95);
    hits(c, loud ? 'open' : 'hat', until(half ? 'x...x...x...x...' : rnd.chance(0.2) ? 'X.x.X.x.X.x.X.xx' : 'X.x.X.x.X.x.X.x.'), loud ? 0.55 : 0.7);
    if (from < 16) fill(c, from, { busy: 0.85 });

    // --- Guitars and bass ---
    if (section.name === 'riff') {
      const rungs = ladder(piece.scale, 40, 60);
      const line = (bar % 2 ? piece.riffs[1] : piece.riffs[0]).map((n) => (rnd.chance(0.1) ? { ...n, rung: rnd.int(0, 5) } : n));
      const home = rungs.indexOf(nearest(rungs.filter((m) => m % 12 === piece.key), 43));
      line.forEach(({ step, rung }, i) => {
        const steps = (line[i + 1]?.step ?? 16) - step;
        const midi = rungs[Math.min(rungs.length - 1, home + rung)];
        c.add('power', step, steps * 0.9, midi, 0.9);
        c.add('power', step, steps * 0.9, midi + 7, 0.6);
        c.add('rockbass', step, steps * 0.9, midi - 12, 0.9);
      });
      if (bar === 3) lead(c, 'solo', { lo: 60, hi: 80, cells: CELLS, scale: piece.scale, busy: 0.8, phrases: [2] });
      return;
    }
    if (section.name === 'verse') {
      [...rnd.pick(piece.chug)].forEach((mark, step) => {
        if (mark === 'X') power(step, 1.6, 0.9);
        else if (mark === 'x' || (mark === '?' && rnd.chance(0.4))) c.add('chug', step, 1, nearest(ladder([chord.root], 38, 50), 43), 0.8);
      });
      bass(c, 'rockbass', rnd.pick(['R.R.R.R.R.R.R.R.', 'R.R.R.R.R.R.R.a.', 'R.RRR.R.R.RRR.R.', 'R.R.R.8.R.R.5.a.']));
      lead(c, 'clean', { lo: 57, hi: 76, cells: TUNEFUL, scale: piece.scale, busy: 0.55, phrases: [2, 4] });
      return;
    }
    for (const [step, steps] of half ? [[0, 16]] : rnd.pick(STRUMS)) power(step, steps, step ? 0.8 : 1);
    bass(c, 'rockbass', half ? 'R.......R...5.a.' : rnd.pick(['R.R.R.R.R.R.R.R.', 'R.R.R.R.R.R.8.a.', 'R.R.R.R.5.5.R.a.']));
    if (section.name === 'solo') lead(c, 'solo', { lo: 60, hi: 86, cells: CELLS, scale: piece.scale, busy: 0.95, slides: 0.3 });
    else lead(c, 'solo', { lo: 60, hi: 79, cells: TUNEFUL, scale: piece.scale, busy: 0.65, slides: 0.2, phrases: [2, 4] });
  },
};
