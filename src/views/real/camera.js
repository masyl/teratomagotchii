import { clamp } from '../../body/globe.js';

/** The camera of the view `real` as a hand moves it (docs/BODY.md 7.1): round him, closer and back, and always a little after. Pure: no clock, no DOM. Degrees, cm. */

export const RISE = [3, 85];
export const AWAY = [0.12, 1];
/** Where each of them is looked at from first. */
const HOME = { slumps: [6, 13], rises: [14, 11], spreads: [16, 15], round: [0, 14] };
/** s until half of the way is done; and until half of the swing is gone when a hand lets go. */
const HALF = 0.055;
const SWING = 0.32;

/** Where the camera is for what `at` says, round the box { least, most } that he fills, with a lens so many degrees high → { position, middle: what it looks at, far, wide, near: 0 … 1, at a spot }. */
export function standAt({ turn, rise, away, spot }, { least, most }, fov, aspect) {
  let middle = [0, most[1] * 0.47, 0];
  const wide = Math.max(Math.hypot(most[0], most[2]), Math.hypot(least[0], least[2]), most[1] * 0.5);
  const [t, r] = [turn, rise].map((v) => (v * Math.PI) / 180);
  // Close to a spot the way is measured from there; without one, or from afar, from his middle, and he is as wide as he is.
  const k = spot ? Math.min(1, Math.max(0, (1 - away) / 0.55)) : 0;
  const near = k * k * (3 - 2 * k);
  // On a wide picture it is his height that has to go in, on a high one his width.
  const lens = Math.tan((fov * Math.PI) / 360);
  const whole = Math.max((wide * 1.2) / (lens * aspect), (Math.max(most[1] * 0.5, wide * 0.62) * 1.62) / lens);
  const far = whole * away + (away < 1 ? wide * (1 - away) * (1 - near) : 0);
  if (near > 0) middle = middle.map((v, a) => v + (spot[a] - v) * near);
  const position = [Math.sin(t) * Math.cos(r), Math.sin(r), Math.cos(t) * Math.cos(r)].map((v, a) => v * far + middle[a]);
  position[1] = Math.max(0.7, position[1]);
  return { position, middle, far, wide, near };
}

/** at: what the stage reads: { turn, rise, away, spot }. ground(from, way) → { position } | null: what of him a ray meets. */
export function createCamera({ at, ground }) {
  const goal = { turn: 0, rise: 12, away: 1, spot: null };
  const swing = [0, 0];
  const held = { turn: 0, rise: 0, near: 0 };
  let moved = false;
  const onto = (way, from) => ground(from, way)?.position ?? null;
  /** The side that the camera is on. */
  const side = () => {
    const [t, r] = [goal.turn, goal.rise].map((v) => (v * Math.PI) / 180);
    return [Math.sin(t) * Math.cos(r), Math.sin(r), Math.cos(t) * Math.cos(r)];
  };
  /** What is before the camera when it comes from outside: so that it never stands in him. */
  function settle() {
    if (!goal.spot) return;
    const out = side();
    goal.spot = onto(out.map((v) => -v), goal.spot.map((v, a) => v + out[a] * 60)) ?? goal.spot;
  }
  const camera = {
    goal,
    /** first: which of them he is, or [turn, rise] of the place that he is at. */
    home(first, isNow = false) {
      const [turn, rise] = Array.isArray(first) ? first : HOME[first] ?? [0, 12];
      // The short way round.
      goal.turn = isNow ? turn : at.turn + ((((turn - at.turn) % 360) + 540) % 360) - 180;
      Object.assign(goal, { rise, away: 1, spot: isNow ? null : goal.spot });
      swing.fill(0);
      if (isNow) Object.assign(at, { ...goal });
    },
    /** By so many degrees; near him the same way of a finger is less. */
    turn(aside, up) {
      goal.turn += aside;
      goal.rise = clamp(goal.rise + up, ...RISE);
      moved = true;
    },
    /** A finger goes over the picture by a share of its height. */
    drag(x, y) {
      const k = 210 * (0.18 + 0.82 * at.away);
      camera.turn(-x * k, y * k * 0.75);
    },
    /** It was let go while it went so fast, shares of the height a second. */
    let(x, y) {
      const k = 210 * (0.18 + 0.82 * at.away);
      swing[0] = clamp(-x * k, -190, 190);
      swing[1] = clamp(y * k * 0.75, -60, 60);
    },
    stop: () => swing.fill(0),
    /** times: under 1 is closer. spot: the point that it goes to, or null: what is in the middle. */
    near(times, spot = null) {
      goal.away = clamp(goal.away * times, ...AWAY);
      if (spot) goal.spot = [...spot];
      else if (!goal.spot) {
        const out = side();
        goal.spot = onto(out.map((v) => -v), out.map((v, a) => v * 60 + (a === 1 ? 4 : 0)));
      }
      settle();
    },
    /** What the keys hold: −1, 0 or 1 each. */
    hold: (what, to) => (held[what] = to),
    /** → whether it moves still. isNow: at once where it is to be. */
    step(seconds, isNow = false) {
      if (held.turn || held.rise) camera.turn(held.turn * 75 * seconds * (0.3 + 0.7 * at.away), held.rise * 45 * seconds * (0.3 + 0.7 * at.away));
      if (held.near) camera.near(2 ** (held.near * 1.3 * seconds));
      if (Math.abs(swing[0]) + Math.abs(swing[1]) > 0.5) {
        camera.turn(swing[0] * seconds, swing[1] * seconds);
        for (const i of [0, 1]) swing[i] *= 2 ** (-seconds / SWING);
      } else swing.fill(0);
      if (moved && goal.away < 0.95) settle();
      moved = false;
      const k = isNow ? 1 : 1 - 2 ** (-seconds / HALF);
      let left = 0;
      for (const key of ['turn', 'rise', 'away']) {
        const way = goal[key] - at[key];
        at[key] += way * k;
        left = Math.max(left, Math.abs(way) * (key === 'away' ? 60 : 1));
      }
      if (goal.spot) {
        at.spot ??= [...goal.spot];
        // On its own way, slower: he does not jump when it goes from one bump of him to the next.
        const slow = isNow ? 1 : 1 - 2 ** (-seconds / (HALF * 2.2));
        for (let a = 0; a < 3; a++) {
          left = Math.max(left, Math.abs(goal.spot[a] - at.spot[a]) * 20);
          at.spot[a] += (goal.spot[a] - at.spot[a]) * slow;
        }
      }
      return left > 0.05 || swing.some(Boolean) || Object.values(held).some(Boolean);
    },
  };
  return camera;
}
