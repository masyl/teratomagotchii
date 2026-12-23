/**
 * Chords and scales for the radio's stations. Chords are written as names in the key of C ("Dm7 G7 | Cmaj7",
 * a bar between bars) and moved to the key of the piece when it is played.
 */

/** Semitones over the root. tones: the chord. colors: what may go on top. scale: what a melody uses over it. */
const KINDS = {
  'maj7': { tones: [0, 4, 7, 11], colors: [2, 9], scale: [0, 2, 4, 7, 9, 11] },
  '6': { tones: [0, 4, 7, 9], colors: [2], scale: [0, 2, 4, 7, 9, 11] },
  'm7': { tones: [0, 3, 7, 10], colors: [2, 5], scale: [0, 2, 3, 5, 7, 10] },
  'm6': { tones: [0, 3, 7, 9], colors: [2], scale: [0, 2, 3, 5, 7, 9, 11] },
  '7': { tones: [0, 4, 7, 10], colors: [2, 9], scale: [0, 2, 4, 7, 9, 10] },
  '7alt': { tones: [0, 4, 8, 10], colors: [3, 1], scale: [0, 1, 3, 4, 6, 8, 10] },
  'sus': { tones: [0, 5, 7, 10], colors: [2, 9], scale: [0, 2, 5, 7, 9, 10] },
  'm7b5': { tones: [0, 3, 6, 10], colors: [5], scale: [0, 3, 5, 6, 8, 10] },
  'dim7': { tones: [0, 3, 6, 9], colors: [2], scale: [0, 2, 3, 5, 6, 8, 9, 11] },
  '5': { tones: [0, 7], colors: [], scale: [0, 2, 5, 7, 9] },
};
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const mod12 = (n) => ((n % 12) + 12) % 12;

/** "Bbm7" → [10, 'm7'] */
function split(name) {
  const [, letter, sign, kind] = /^([A-G])([b#]?)(.*)$/.exec(name);
  return [mod12(NAMES.indexOf(letter) + { '': 0, b: -1, '#': 1 }[sign]), kind];
}

/** → { name, root, tones, colors, scale }: root and all the lists are pitch classes 0..11. */
export function chordOf(name, key) {
  const [root, kind] = split(name);
  const at = (steps) => mod12(root + key + steps);
  const { tones, colors, scale } = KINDS[kind];
  return { name, root: at(0), tones: tones.map(at), colors: colors.map(at), scale: scale.map(at) };
}

/** "Dm7 G7 | Cmaj7" → [['Dm7', 'G7'], ['Cmaj7']] */
export const bars = (text) => text.split('|').map((bar) => bar.trim().split(/\s+/));

/**
 * The same bars with other chords that do the same job, as a player would vary them: each one with the
 * chance `spice`.
 */
export function reharmonize(list, rnd, spice) {
  return list.map((bar, i) => {
    const following = list[(i + 1) % list.length][0];
    return bar.flatMap((name, j) => {
      if (!rnd.chance(spice)) return [name];
      const [root, kind] = split(name);
      const [target, goal] = split(bar[j + 1] ?? following);
      const alone = bar.length === 1;
      const other = (steps, as) => NAMES[mod12(root + steps)] + as;
      if ((kind === '7' || kind === '7alt') && target === mod12(root + 5)) {
        const minor = goal.startsWith('m') && !goal.startsWith('maj');
        const choices = [[other(6, '7')]]; // a tritone away: the same third and seventh
        if (alone) choices.push([other(7, minor ? 'm7b5' : 'm7'), minor ? other(0, '7alt') : name], [other(0, 'sus'), name]);
        return rnd.pick(choices);
      }
      if (kind === 'maj7' && alone) return rnd.pick([[other(0, '6')], [name, other(0, '6')], [name, other(-3, 'm7')]]);
      if (kind === 'sus' && alone) return [name, other(0, '7')];
      if (kind === 'm7' && alone && target === mod12(root + 5)) return [name, other(6, '7')].slice(0, rnd.chance(0.5) ? 2 : 1);
      return [name];
    }).slice(0, 2);
  });
}

/** Every note from lo to hi (MIDI) whose pitch class is in `classes`. */
export function ladder(classes, lo, hi) {
  const out = [];
  for (let midi = lo; midi <= hi; midi++) if (classes.includes(midi % 12)) out.push(midi);
  return out;
}

export const nearest = (list, midi) => list.reduce((best, m) => (Math.abs(m - midi) < Math.abs(best - midi) ? m : best));

/**
 * `size` notes of a chord between lo and hi, close to the notes before (`last`), without the root when
 * there is enough else: the bass has it.
 */
export function voicing(chord, last, rnd, { size = 4, lo = 52, hi = 72 } = {}) {
  const [root, third, fifth, seventh] = chord.tones;
  const rest = rnd.shuffle([...chord.colors, fifth]);
  const classes = [...new Set([third, seventh, ...rest, root].filter((c) => c !== undefined))].slice(0, size);
  let best = null;
  let cost = Infinity;
  for (let low = lo; low < lo + 12; low++) {
    if (!classes.includes(low % 12)) continue;
    const notes = classes.map((c) => low + mod12(c - low)).sort((a, b) => a - b);
    if (notes.at(-1) > hi) continue;
    const far = last?.length ? notes.reduce((sum, n) => sum + Math.abs(nearest(last, n) - n), 0) : 0;
    const muddy = notes.some((n, i) => i && n - notes[i - 1] === 1) ? 2 : 0;
    const c = far + muddy + 3 * rnd();
    if (c < cost) [best, cost] = [notes, c];
  }
  return best ?? classes.map((c) => lo + mod12(c - lo)).sort((a, b) => a - b);
}
