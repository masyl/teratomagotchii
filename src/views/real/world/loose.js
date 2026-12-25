/**
 * How near a shape keeps to its true line (docs/REALROOM.md part 3.6): cm that an outline may leave it, 0 for as fine as its builder asks (High). The shapes of shapes.js
 * and soft.js take it from here, so that a builder says once what a thing is, and nothing finer is made and thrown away again.
 *
 * It is one number for the shapes that are made right now. Places are built a step at a time, and two of them may be at it in turns: `within` puts the number there for a
 * step of its own builder and takes it away after it.
 */
export const loose = { cm: 0 };

/** At what distance the number of a level is meant, cm: that of the camera from him. What is further away may be off by more, by as much as it is further. */
const MEANT = 62;

/** Runs a builder's steps, or one call, with `kit.loose` as the number; a builder that changes it (kit.off) keeps it until it changes it again. */
export function* within(kit, steps) {
  for (;;) {
    loose.cm = kit.loose;
    const { done } = steps.next();
    loose.cm = 0;
    if (done) return;
    yield;
  }
}
export function once(kit, call) {
  const before = loose.cm;
  loose.cm = kit.loose;
  try {
    return call();
  } finally {
    loose.cm = before;
  }
}

/** How far a thing at `far` cm from the camera may be off. */
export const looseAt = (cm, far) => cm * Math.max(0.8, far / MEANT);

/** So many flat pieces a whole turn of radius r needs; never more than `asked`. least: of what is hollow, or seen on its end. */
export function turns(asked, r, least = 5) {
  if (!loose.cm) return asked;
  const n = r > loose.cm ? Math.ceil(Math.PI / Math.acos(1 - loose.cm / r)) : 3;
  return Math.min(asked, Math.max(r > 2.5 * loose.cm ? least : 4, n));
}
/** The same for a round corner of 90 degrees: 0 where nobody sees that it is round. */
export function corners(asked, r) {
  if (!loose.cm) return asked;
  if (r < 1.6 * loose.cm) return 0;
  return Math.min(asked, Math.max(1, Math.round(0.785 / Math.acos(1 - loose.cm / r))));
}

/**
 * Which of many points along a line are needed so that it stays as near as that: lines is one list of points, or several beside each other (the threads of a cloth), each point
 * of any length. → the numbers of the points that stay
 */
export function needed(lines, cm = loose.cm) {
  const last = lines[0].length - 1;
  const keep = new Set([0, last]);
  const off = (line, i, j, k) => {
    const [a, b, p] = [line[i], line[j], line[k]];
    let [ab, ap, dot] = [0, 0, 0];
    for (let c = 0; c < a.length; c++) {
      ab += (b[c] - a[c]) ** 2;
      dot += (b[c] - a[c]) * (p[c] - a[c]);
    }
    const t = ab > 0 ? Math.min(1, Math.max(0, dot / ab)) : 0;
    for (let c = 0; c < a.length; c++) ap += (p[c] - a[c] - t * (b[c] - a[c])) ** 2;
    return ap;
  };
  const cut = (i, j) => {
    if (j - i < 2) return;
    let [most, at] = [cm * cm, 0];
    for (const line of lines) for (let k = i + 1; k < j; k++) {
      const d = off(line, i, j, k);
      if (d > most) [most, at] = [d, k];
    }
    if (!at) return;
    keep.add(at);
    cut(i, at);
    cut(at, j);
  };
  // A line that comes back to where it began has no way across: it is cut in the middle first.
  const half = last >> 1;
  if (half) {
    const [a, b] = [lines[0][0], lines[0][last]];
    if (a.every((v, c) => Math.abs(v - b[c]) < 1e-6)) keep.add(half), cut(0, half), cut(half, last);
    else cut(0, last);
  }
  return [...keep].sort((a, b) => a - b);
}
