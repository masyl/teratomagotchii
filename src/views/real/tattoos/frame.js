import { DEG, along, cross, dot, times, unit } from '../../../body/globe.js';

/**
 * Where a tattoo lies on him (docs/TATTOOS.md part 6): flat against the skin at its spot, as a piece of paper of its size is laid on, then along his curves. The
 * same for the picture in the skin (ink.js) and for the paper (sheet.js). Pure: no three.js. All of it on the shape at rest, cm.
 */

/** Paper does not lean with a lid or the side of a tooth: it lies on all that is under it. Azimuth and height, degrees, round its middle. */
const ROUND = [9, 18].flatMap((far) => Array.from({ length: 8 }, (_, i) => [Math.cos(i * 45 * DEG) * far, Math.sin(i * 45 * DEG) * far]));
/** at: [az, el] → as body.at() gives it, but it looks out and up as the skin all round does, not as the inside of a lip there. */
export function under(body, at) {
  const spot = body.at(at);
  let sum = [...spot.normal];
  const round = ROUND.map(([x, y]) => {
    const el = Math.max(-88, Math.min(88, at[1] + y));
    const one = body.at([at[0] + x / Math.max(0.2, Math.cos(el * DEG)), el]);
    sum = along(sum, one.normal, 1);
    return one.position;
  });
  // The furthest above it and below it.
  return { ...spot, normal: unit(sum), north: unit(along(round[10], round[14], -1)) };
}

/** spot: what under() gives; turn: degrees against the clock as one looks at him, from his own up → { position, right, up, out } */
export function frameOf({ position, normal, north }, turn = 0) {
  const out = unit(normal);
  const n = unit(along(north, out, -dot(north, out)));
  const e = cross(n, out);
  const [c, s] = [Math.cos(turn * DEG), Math.sin(turn * DEG)];
  return { position: [...position], out, right: along(times(e, c), n, s), up: along(times(n, c), e, -s) };
}
/** The turn with which it stands upright for who sees `up` as up. */
export function turnFor(spot, up) {
  const { right, up: north } = frameOf(spot);
  return Math.atan2(-dot(up, right), dot(up, north)) / DEG;
}
/** A point near it → where it is on the paper: −1 … 1 across and up. */
export const onto = ({ position, right, up }, size, point) => {
  const d = point.map((v, a) => v - position[a]);
  return [dot(d, right) / size, dot(d, up) / size];
};

/** The same heights without what is small, as stiff paper has them. */
export function softened(list) {
  let now = list;
  for (let round = 0; round < 3; round++) {
    for (const [a, b] of [[1, HIGH], [HIGH, 1]]) {
      const next = new Float32Array(now.length);
      for (let j = 0; j < HIGH; j++) for (let i = 0; i < HIGH; i++) {
        // Past the edge it goes on as it came.
        const at = (k) => (i + k < 0 || i + k >= HIGH ? 2 * now[i * a + j * b] - now[(i - k) * a + j * b] : now[(i + k) * a + j * b]);
        next[i * a + j * b] = (at(-2) + at(-1) + at(0) + at(1) + at(2)) / 5;
      }
      now = next;
    }
  }
  return now;
}

/** So many heights across and down, and how far beside the paper they still go, of half its width. */
export const HIGH = 17;
export const REACH = 1.12;
/** How high the skin stands over the flat paper, cm, row by row from its lower left corner. isQuick: only every second one is measured, for a paper that is on the move. */
export function heightsOf(body, frame, size, isQuick = false) {
  const { position, right, up, out } = frame;
  const list = new Float32Array(HIGH * HIGH);
  const from = 5;
  const step = isQuick ? 2 : 1;
  for (let j = 0; j < HIGH; j += step) {
    for (let i = 0; i < HIGH; i += step) {
      const [x, y] = [i, j].map((k) => ((k / (HIGH - 1)) * 2 - 1) * REACH * size);
      const start = along(along(along(position, right, x), up, y), out, from);
      const met = body.hit(start, times(out, -1));
      const r2 = x * x + y * y;
      // Past his edge it goes on as round as he is; into a hole it does not go.
      const least = -r2 / 5 - 0.25;
      list[j * HIGH + i] = met ? Math.max(least, Math.min(r2 / 5 + 0.3, from - met.away)) : least;
    }
  }
  if (isQuick) {
    for (let j = 0; j < HIGH; j += 2) for (let i = 1; i < HIGH; i += 2) list[j * HIGH + i] = (list[j * HIGH + i - 1] + list[j * HIGH + i + 1]) / 2;
    for (let j = 1; j < HIGH; j += 2) for (let i = 0; i < HIGH; i++) list[j * HIGH + i] = (list[(j - 1) * HIGH + i] + list[(j + 1) * HIGH + i]) / 2;
  }
  return list;
}
