import { ladder, nearest, voicing } from './harmony.js';

/**
 * What the players of a band do in one bar. `c` is the bar (station.js): its chords, its place in the
 * section, the memory of the piece, and `c.add(inst, step, steps, midi, loud, more)`. A bar has 16 steps.
 */

const LOUD = { X: 1, x: 0.75, o: 0.35 };

/** "X... x..." with X loud, x normal, o faint, ? sometimes, . nothing. Spaces are only for the eye. */
export function hits(c, inst, pattern, loud = 1) {
  [...pattern.replaceAll(' ', '')].forEach((mark, step) => {
    if (mark === '?') mark = c.rnd.chance(0.3) ? c.rnd.pick(['x', 'o']) : '.';
    if (mark !== '.') c.add(inst, step, 1, 0, loud * LOUD[mark] * c.rnd.between(0.85, 1));
  });
}

/** A drum fill from step `from` on: another one each time. */
export function fill(c, from, { drums = ['snare', 'tom'], loud = 0.8, busy = 0.75 } = {}) {
  let height = 52;
  for (let step = from; step < 16; step++) {
    if (step !== from && !c.rnd.chance(busy)) continue;
    const drum = c.rnd.pick(drums);
    c.add(drum, step, 1, height, loud * c.rnd.between(0.6, 1) * (0.7 + (0.3 * (step - from)) / (16 - from)));
    if (c.rnd.chance(0.5)) height -= 3;
  }
}

/**
 * A bass line from a pattern of 16 marks: R root, 5 fifth, 8 octave, 7 the chord's seventh, a the way to the next chord,
 * o a faint muted root, ? sometimes a root, . nothing. Each note lasts until the next mark, - ends it.
 */
export function bass(c, inst, pattern, { lo = 28, loud = 0.9, hold = 0.9, longest = 16 } = {}) {
  const marks = [...pattern.replaceAll(' ', '')].map((m) => (m === '?' ? (c.rnd.chance(0.35) ? c.rnd.pick(['R', '8', '5']) : '.') : m));
  // A chord that comes in the middle of the bar gets its root.
  for (const { from } of c.chords) if (from) marks[from] = 'R';
  const last = (c.memory.bass ??= { midi: lo + 7 });
  marks.forEach((mark, step) => {
    if (mark === '.' || mark === '-') return;
    let end = step + 1;
    while (end < 16 && marks[end] === '.') end++;
    const chord = c.at(step);
    const root = nearest(ladder([chord.root], lo, lo + 17), last.midi);
    let midi = root;
    if (mark === '5') midi = nearest(ladder([chord.tones[2] ?? chord.tones[1]], lo, lo + 19), root);
    if (mark === '7') midi = nearest(ladder([chord.tones[3] ?? chord.root], lo, lo + 19), root);
    if (mark === '8') midi = root + 12;
    if (mark === 'a') midi = nearest(ladder([c.next.root], lo, lo + 17), root) + c.rnd.pick([-1, 1, -2, 2, 7]);
    if (mark !== '8' && mark !== 'a') last.midi = midi;
    const faint = mark === 'o';
    c.add(inst, step, faint ? 0.4 : Math.min(longest, end - step) * hold, midi, loud * (faint ? 0.35 : step ? c.rnd.between(0.7, 0.9) : 1));
  });
}

/** Chords on a rhythm [[step, steps], …]; `strum`: s from one string to the next. */
export function chords(c, inst, rhythm, { size = 4, lo = 52, hi = 72, loud = 0.6, strum = 0, change = 0 } = {}) {
  const memory = (c.memory.chords ??= {});
  for (const [step, steps] of rhythm) {
    const chord = c.at(step);
    const kept = memory[inst];
    const notes = kept && kept.name === chord.name && !c.rnd.chance(change) ? kept.notes : voicing(chord, kept?.notes, c.rnd, { size, lo, hi });
    memory[inst] = { name: chord.name, notes };
    const down = c.rnd.chance(0.75);
    const level = loud * c.rnd.between(0.75, 1);
    notes.forEach((midi, i) => c.add(inst, step, steps, midi, level, { late: strum * (down ? i : notes.length - 1 - i) }));
  }
}

/**
 * A melody that is made up as it goes: phrases of 2 or 4 bars that start from a motif, now and then an earlier one
 * again, and end on a long note. It moves mostly by step in the scale of the chord, rests on chord tones
 * where it counts, and turns around after a leap and at the ends of its range.
 *   cells   what a beat may hold: [[step, steps], …] each
 *   busy    0..1, how many beats hold something
 *   scale   pitch classes for the whole piece instead of the chords' own
 */
export function lead(c, inst, { lo, hi, cells, busy = 0.7, scale = null, loud = 0.7, slides = 0.12, phrases = [2, 2, 4] }) {
  const { rnd } = c;
  const m = ((c.memory.lead ??= {})[inst] ??= { midi: Math.round((lo + hi) / 2) + rnd.int(-3, 3), motifs: [], left: 0, way: 1 });
  if (!m.left || !c.bar) {
    m.length = m.left = rnd.pick(phrases);
    m.quote = m.motifs.length && rnd.chance(0.55) ? rnd.pick(m.motifs) : null;
  }
  const first = m.left === m.length;
  const closing = --m.left === 0;

  const move = () => {
    if (rnd.chance(0.3)) m.way *= -1;
    return m.way * rnd.weighted([[1, 11], [2, 4], [0, 2], [3, 2], [4, 1]]);
  };
  const invent = () => {
    const line = [];
    for (let beat = 0; beat < 4; beat++) if (rnd.chance(busy)) for (const [step, steps] of rnd.pick(cells)) line.push({ step: beat * 4 + step, steps, move: move() });
    return line.length ? line : [{ step: rnd.pick([0, 2, 4, 6]), steps: 6, move: move() }];
  };
  let line;
  if (first && m.quote) line = m.quote.filter((_, i) => !i || rnd.chance(0.92)).map((n) => (rnd.chance(0.22) ? { ...n, move: move() } : n));
  else line = invent();
  if (first && !m.quote) m.motifs = [...m.motifs, line].slice(-3);
  if (closing) {
    const stop = rnd.pick([4, 6, 8, 10]);
    line = line.filter(({ step }) => step <= stop);
    if (line.length) line = [...line.slice(0, -1), { ...line.at(-1), steps: rnd.int(5, 8) }];
  }

  line.forEach(({ step, steps, move: by }, i) => {
    const chord = c.at(step);
    const room = (line[i + 1]?.step ?? 18) - step;
    const rungs = ladder(scale ?? chord.scale, lo, hi);
    let at = rungs.indexOf(nearest(rungs, m.midi)) + by;
    if (at < 0 || at >= rungs.length) {
      m.way *= -1;
      at = Math.max(0, Math.min(rungs.length - 1, at - 2 * by));
    }
    let midi = rungs[at];
    if (Math.abs(by) > 2) m.way = -Math.sign(by); // after a leap, back
    if (step % 8 === 0 || steps >= 4) midi = nearest(ladder([...chord.tones, ...chord.colors.slice(0, 1)], lo, hi), midi);
    c.add(inst, step, Math.min(steps, room) * 0.94, midi, loud * rnd.between(0.7, 1) * (step % 4 ? 0.9 : 1), rnd.chance(slides) ? { from: rnd.pick([-1, -2]) } : {});
    m.midi = midi;
  });
}
