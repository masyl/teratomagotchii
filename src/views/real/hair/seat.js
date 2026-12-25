import { along, dot, frameAt } from '../../../body/globe.js';
import { createGround, spotsOf } from './ground.js';
import { STATES, reachOf } from './grow.js';

/**
 * His hair on another shape of his flesh, without growing it again (docs/BODY.md part 3.7): each point of a hair keeps its place on the sheet that it was laid on and how high it is over
 * that; a lash goes with its eye. Pure: no three.js.
 *
 * createSeats(grown, body) → { move(body), isAt(body) }: `lines`, `about` and `locks` of growHair() as they lie on that body, in place; body: one with the skin that it grew on. A sheet goes
 * along with the part that it is of; one of a patch that is larger now has its roots as much farther apart, and of one that is longer each hair goes on as much farther the way it went:
 * what it looks like until it has grown again. isAt: whether all of those are as they were. The sheets are
 * asked for coarsely, STEP cm, and only by how much one is another counts: on the body that it grew on every hair is where it was.
 */
const [STEP, LEAST] = [0.5, 4];

/** A frame in space, twice: a vector that goes with the first → with the second. */
const turner = (from, to) => (v) => along(along(along([0, 0, 0], to.across, dot(v, from.across)), to.up, dot(v, from.up)), to.out, dot(v, from.out));

let heads = 0;
export function createSeats(grown, body) {
  const { count, nodes, lines, about, locks, sheets, sheet, seats, eyes } = grown;
  const all = STATES * count * nodes;
  // Another head of hair has other sheets.
  const name = `hair ${heads++}`;
  /** Where the sheets are for the parts of this body. */
  const framesOf = (on) => sheets.map((sheet) => {
    const part = sheet.of && on.parts.find(({ id }) => id === sheet.of);
    if (!part) return sheet;
    const { east, north } = frameAt(part.dir, part.turn);
    const own = { ...sheet, dir: part.dir, across: east, up: north };
    return sheet.size ? { ...own, reach: reachOf(part.size, part.length), size: part.size, long: part.length } : own;
  });
  const groundsOn = (on, frames = framesOf(on)) => frames.map(({ reach, ...frame }, i) => createGround(on, frame, reach, STEP, LEAST, on.told(`${name} ${i}`, (of) => {
    const { reach, ...frame } = framesOf(of)[i];
    return spotsOf(frame, reach, STEP, LEAST);
  })));
  const word = (frames) => frames.map(({ dir, across, size = 0, long = 0 }) => [...dir, ...across, size, long].map((v) => v.toFixed(5))).join();
  let placed = word(sheets);
  const framesOn = (on) => eyes.map((id) => on.part(id));
  /** As it grew. cell: the corner of its sheet that a point is beside, and how far it is on to the next ones; under: the sheet there, and how high over it. */
  let first = null;
  const now = new Float64Array(6);
  function read({ sheet: from, n }, cell, fx, fy) {
    const [w0, w1, w2, w3] = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
    const [a, b, c, d] = [cell, cell + 12, cell + n * 12, cell + n * 12 + 12];
    for (let k = 0; k < 6; k++) now[k] = from[a + k] * w0 + from[b + k] * w1 + from[c + k] * w2 + from[d + k] * w3;
    const l = 1 / (Math.sqrt(now[3] * now[3] + now[4] * now[4] + now[5] * now[5]) || 1);
    now[3] *= l;
    now[4] *= l;
    now[5] *= l;
  }
  const hairOf = (n) => ((n / nodes) | 0) % count;
  function begin() {
    const grounds = groundsOn(body, sheets);
    first = { lines: lines.slice(), about: about.slice(), eyes: framesOn(body), cell: new Uint32Array(all), on: new Float32Array(all * 2), under: new Float32Array(all * 7) };
    for (let n = 0; n < all; n++) {
      const its = sheet[hairOf(n)];
      if (its < 0) continue;
      const ground = grounds[its];
      const step = (2 * ground.reach) / (ground.n - 1);
      const [u, v] = [seats[n * 2], seats[n * 2 + 1]].map((x) => Math.min(ground.n - 1.001, Math.max(0, (x + ground.reach) / step)));
      first.cell[n] = ((v | 0) * ground.n + (u | 0)) * 12;
      first.on.set([u % 1, v % 1], n * 2);
      read(ground, first.cell[n], first.on[n * 2], first.on[n * 2 + 1]);
      first.under.set(now, n * 7);
      first.under[n * 7 + 6] = (lines[n * 4] - now[0]) * now[3] + (lines[n * 4 + 1] - now[1]) * now[4] + (lines[n * 4 + 2] - now[2]) * now[5];
    }
  }
  function lash(i, turn, from, to) {
    for (let state = 0; state < STATES; state++) for (let k = 0; k < nodes; k++) {
      const o = ((state * count + i) * nodes + k) * 4;
      lines.set(along(to.position, turn([0, 1, 2].map((a) => first.lines[o + a] - from.position[a])), 1), o);
    }
    for (const o of [i * 16, i * 16 + 4]) about.set(turn([first.about[o], first.about[o + 1], first.about[o + 2]]), o);
  }
  return {
    isAt: (on) => word(framesOf(on)) === placed,
    move(to) {
      if (!first) begin();
      const frames = framesOf(to);
      placed = word(frames);
      const grounds = groundsOn(to, frames);
      /** How much wider and longer each is than it grew. */
      const more = frames.map(({ size, long }, i) => (size && (size !== sheets[i].size || long !== sheets[i].long) ? [size / sheets[i].size, long / sheets[i].long] : null));
      const there = framesOn(to);
      const turns = there.map((frame, i) => turner(first.eyes[i], frame));
      const { cell, on, under, lines: was, about: said } = first;
      for (let state = 0, n = 0; state < STATES; state++) for (let i = 0; i < count; i++) {
        const its = sheet[i];
        if (its < 0) {
          if (!state) lash(i, turns[-1 - its], first.eyes[-1 - its], there[-1 - its]);
          n += nodes;
          continue;
        }
        const ground = grounds[its];
        const [wide, long] = more[its] ?? [1, 1];
        const root = n * 2;
        if (!state) about[i * 16 + 7] = said[i * 16 + 7] * long;
        for (let k = 0; k < nodes; k++, n++) {
          const [o, u] = [n * 4, n * 7];
          if (more[its]) {
            const step = (2 * ground.reach) / (ground.n - 1);
            const x = Math.min(ground.n - 1.001, Math.max(0, (seats[root] * wide + (seats[n * 2] - seats[root]) * long + ground.reach) / step));
            const y = Math.min(ground.n - 1.001, Math.max(0, (seats[root + 1] * wide + (seats[n * 2 + 1] - seats[root + 1]) * long + ground.reach) / step));
            read(ground, ((y | 0) * ground.n + (x | 0)) * 12, x % 1, y % 1);
          } else read(ground, cell[n], on[n * 2], on[n * 2 + 1]);
          const high = under[u + 6];
          for (let a = 0; a < 3; a++) lines[o + a] = was[o + a] + now[a] - under[u + a] + (now[3 + a] * long - under[u + 3 + a]) * high;
          if (lines[o + 1] < 0.02) lines[o + 1] = 0.02;
          // Which way is out at its root and at its tip.
          if (state || (k && k < nodes - 1)) continue;
          const at = i * 16 + (k ? 4 : 0);
          for (let a = 0; a < 3; a++) about[at + a] = said[at + a] + now[3 + a] - under[u + 3 + a];
        }
      }
      const sums = new Float64Array(locks.length * 10);
      for (let i = 0; i < count; i++) {
        const o = about[i * 16 + 8] * 10;
        sums[o + 9]++;
        for (let a = 0; a < 3; a++) {
          sums[o + a] += lines[i * nodes * 4 + a];
          sums[o + 3 + a] += lines[(i * nodes + nodes - 1) * 4 + a];
          sums[o + 6 + a] += about[i * 16 + a];
        }
      }
      locks.forEach(({ root, tip, normal }, i) => {
        const o = i * 10;
        if (!sums[o + 9]) return;
        const l = Math.hypot(sums[o + 6], sums[o + 7], sums[o + 8]) || 1;
        for (let a = 0; a < 3; a++) {
          root[a] = sums[o + a] / sums[o + 9];
          tip[a] = sums[o + 3 + a] / sums[o + 9];
          normal[a] = sums[o + 6 + a] / l;
        }
      });
    },
  };
}
