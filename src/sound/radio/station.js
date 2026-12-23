import { mulberry32 } from '../../util/rng.js';
import { chordOf, reharmonize } from './harmony.js';

/**
 * A station: a band that makes up its music as time goes by, one bar after the other, piece after piece, from
 * seeded random numbers. Pure numbers, no audio: notes on the station's own clock, in seconds.
 *
 * A style (styles/*.js) is { id, bpm: [least, most], compose(rnd) → piece, play(c) }:
 *   piece   { bpm, key, swing, eighths, spice, sections: [{ name, bars: [[chord name, …], …], … }], … }
 *           swing: how late the off-beat sixteenths (or eighths, with `eighths`) come, of their own length
 *   play(c) puts the notes of one bar in (players.js says what `c` is for)
 */

/** After a gap longer than this, s, the station is found somewhere in a new piece instead of composing all it missed. */
const MISSED = 600;
/** How far into a piece one can come in, s. */
const INTO = 100;
/** Bars that are over are kept this long, s: another listener may still be behind. */
const KEPT = 12;
/** No two players are exactly together, s. */
const LOOSE = 0.009;

/** Random choices from a generator of floats in [0, 1). */
function choices(next) {
  const rnd = () => next();
  rnd.between = (lo, hi) => lo + (hi - lo) * next();
  rnd.int = (lo, hi) => lo + Math.floor((hi - lo + 1) * next());
  rnd.pick = (list) => list[Math.floor(next() * list.length)];
  rnd.chance = (p) => next() < p;
  rnd.weighted = (pairs) => {
    let left = next() * pairs.reduce((sum, [, w]) => sum + w, 0);
    return pairs.find(([, w]) => (left -= w) < 0)?.[0] ?? pairs[0][0];
  };
  rnd.shuffle = (list) => list.map((v) => [next(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  return rnd;
}

export function createStation(style, seed) {
  const rnd = choices(mulberry32(seed));
  let made = 0;
  /** Bars composed and not yet long over: { start, end, notes }. */
  let bars = [];
  let end = null;
  let music = null;

  /** One piece after the other, a bar at a time, each from where the last one ended. */
  function* playing() {
    for (;;) {
      const piece = { ...style.compose(rnd), number: ++made };
      const memory = {};
      const beat = 60 / piece.bpm;
      const list = piece.sections.flatMap((section) => {
        const names = reharmonize(section.bars, rnd, piece.spice ?? 0);
        return names.map((chords, bar) => ({ section, chords, bar, last: bar === names.length - 1 }));
      });
      for (const [index, { section, chords, bar, last }] of list.entries()) {
        const start = end;
        const notes = [];
        const parts = chords.map((name, i) => ({ from: (i * 16) / chords.length, chord: chordOf(name, piece.key) }));
        const next = chordOf((list[index + 1] ?? list[0]).chords[0], piece.key);
        const late = (step) => ((piece.eighths ? step % 4 === 2 : step % 2 === 1) ? piece.swing * (piece.eighths ? 2 : 1) : 0);
        style.play({
          rnd, piece, section, bar, last, memory, next,
          chords: parts,
          at: (step) => parts.findLast(({ from }) => from <= step).chord,
          add(inst, step, steps, midi, loud, { late: behind = 0, ...more } = {}) {
            const at = start + ((step + late(step)) * beat) / 4 + behind + LOOSE * rnd();
            notes.push({ at, inst, midi, long: (steps * beat) / 4, loud, beat: index * 4 + step / 4, piece: piece.number, bpm: piece.bpm, ...more });
          },
        });
        // The last bar rings out, then there is a breath before the next piece.
        end = start + 4 * beat + (index === list.length - 1 ? rnd.between(1.2, 2.6) : 0);
        yield { start, end, notes, now: { piece: piece.number, bpm: piece.bpm, section: section.name, bar: index } };
      }
    }
  }

  function goTo(time) {
    if (end === null || time - end > MISSED) {
      end = time - rnd.between(0, INTO);
      bars = [];
      music = playing();
    }
  }

  return {
    id: style.id,
    /** The notes that start in [from, until), on the station's clock. */
    notes(from, until) {
      goTo(from);
      while (end < until) {
        bars.push(music.next().value);
        if (bars[0].end < from - KEPT) bars = bars.filter((bar) => bar.end >= from - KEPT);
      }
      return bars.flatMap((bar) => bar.notes.filter(({ at }) => at >= from && at < until));
    },
    /** What is played at `time`: { piece, bpm, section, bar }. */
    now(time) {
      this.notes(time, time);
      return bars.findLast((bar) => bar.start <= time)?.now ?? null;
    },
  };
}
