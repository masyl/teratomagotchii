/**
 * What an unfinished eye and a slit do by themselves (docs/BODY.md part 10, body-parts): small, late, uneven, and never an expression. Pure: no three.js, no DOM.
 * The same seed does the same. Angles are degrees, aside and up.
 */

/** Numbers between 0 and 1 from a seed and a name. */
export function dice(seed, name = '') {
  let n = (seed ^ 0x9e3779b9) >>> 0;
  for (const c of name) n = Math.imul(n ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) >>> 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (t) => t * t * (3 - 2 * t);
/** Goes toward `to`, half of the way in `half` seconds, whatever the frame rate. */
const toward = (from, to, half, seconds) => to + (from - to) * 2 ** (-seconds / half);

/** How far shut a blink is, `t` seconds after it began: down fast, up slowly, and the last bit late. */
export function blinkAt(t, { down, hold, up, full }) {
  if (t < 0) return 0;
  if (t < down) return full * ease(t / down);
  if (t < down + hold) return full;
  const k = (t - down - hold) / up;
  return k >= 1 ? 0 : full * (1 - ease(Math.sqrt(k)) * 0.86 - 0.14 * ease(k));
}

/** eye: a part of the body. take(eye): it is another one now, and goes on as it was. → { take, step(seconds, look, light) → { shut, gaze: [aside, up], pupil } }; light: 0 dark … 1 the lamp straight into it. */
export function createEyeLife(first, seed) {
  let eye = first;
  const random = dice(seed, eye.id);
  const between = (a, b) => a + (b - a) * random();
  const aimOf = () => [eye.aimX ?? 0, eye.aimY ?? 0];
  let sealed = !(eye.open > 0);
  let grown = eye.grown ?? 1;
  let aim = aimOf();
  const gaze = [...aim];
  /** Where it looks, what it was asked for a moment ago, and what it adds of its own. */
  const asked = [0, 0];
  let own = [0, 0];
  let drift = [0, 0];
  let nextOwn = between(1.2, 3.5);
  let nextBlink = between(3, 7);
  let blink = null;
  let since = 0;
  let time = 0;
  let pupil = null;
  let lids = 0;
  return {
    take(next) {
      const before = aim;
      eye = next;
      sealed = !(eye.open > 0);
      grown = eye.grown ?? 1;
      aim = aimOf();
      for (let i = 0; i < 2; i++) gaze[i] += aim[i] - before[i];
    },
    step(seconds, look, light) {
      time += seconds;
      const awake = !look.asleep;
      if (awake) {
        nextOwn -= seconds;
        if (nextOwn <= 0) {
          // Mostly a twitch of the eye that one hardly sees; now and then it wanders off, and comes back.
          const far = random() < 0.3 ? (sealed ? 30 : 7) : sealed ? 13 : 1.4;
          const a = random() * Math.PI * 2;
          own = [Math.cos(a) * far, Math.sin(a) * far * 0.6];
          nextOwn = sealed ? between(1.5, 6) : between(0.7, 3.4);
        }
        drift = [0.35 * Math.sin(time * 0.71 + seed), 0.3 * Math.sin(time * 0.93 + seed * 2)];
        for (let i = 0; i < 2; i++) {
          // An unfinished eye follows late, and not all the way.
          asked[i] = toward(asked[i], sealed ? 0 : (look.gaze?.[i] ?? 0) * (0.55 + 0.4 * grown), 0.16, seconds);
          gaze[i] = toward(gaze[i], clamp(aim[i] + asked[i] + own[i] + drift[i], -42, 42), sealed ? 0.22 : 0.035, seconds);
        }
      }
      if (sealed) return { shut: 0, gaze, pupil: 0.4 };
      nextBlink -= seconds;
      if (!blink && awake && nextBlink <= 0) {
        blink = { down: between(0.1, 0.17), hold: between(0.03, 0.16) + 0.35 * (look.tired ?? 0), up: between(0.32, 0.75) * (1 + 0.8 * (look.tired ?? 0)), full: random() < 0.3 ? between(0.45, 0.8) : 1 };
        since = 0;
        // Sometimes a second one right after it.
        nextBlink = random() < 0.18 ? between(0.9, 1.4) : between(4, 11);
      }
      let shut = 0;
      if (blink) {
        since += seconds;
        shut = blinkAt(since, blink);
        if (since > blink.down + blink.hold + blink.up) blink = null;
      }
      // Tired, they are heavy, and it is long before they are up again.
      const tired = clamp(look.tired ?? 0);
      lids = toward(lids, awake ? 0.42 * tired : 1, awake ? 0.5 : 1.1, seconds);
      // The upper lid goes a little with the eye.
      const heavy = 0.05 * Math.sin(time * 0.37 + seed) - 0.012 * clamp(gaze[1] - aim[1], -12, 12);
      const want = (eye.pupil ? clamp(eye.pupil * (1.1 - 0.2 * light), 0.2, 0.92) : clamp(0.56 - 0.34 * light, 0.2, 0.62)) + 0.006 * Math.sin(time * 1.9 + seed) + 0.005 * Math.sin(time * 3.1);
      pupil = pupil === null ? want : toward(pupil, want, want < pupil ? 0.28 : 1.1, seconds);
      return { shut: clamp(Math.max(shut, lids) + (time > 0 ? heavy * (1 - lids) * (1 - shut) : 0), -0.12, 1), gaze, pupil };
    },
  };
}

/** A slit: → step(seconds, look) → how much more it is open, −0.6 … 0.8 of what it is. */
export function createSlitLife(part, seed) {
  const random = dice(seed, part.id);
  let time = 0;
  let next = 2 + random() * 5;
  let want = 0;
  let now = 0;
  return (seconds, look) => {
    time += seconds;
    next -= seconds;
    if (next <= 0) {
      want = look.asleep ? 0.1 * random() : random() < 0.35 ? -0.5 * random() : 0.75 * random();
      next = 0.8 + random() * (look.asleep ? 9 : 5);
    }
    now = toward(now, want, 0.35, seconds);
    return time > 0 ? clamp(now + 0.07 * Math.sin(time * 1.5), -0.6, 0.8) : 0;
  };
}
