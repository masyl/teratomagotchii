import { along, dot, times } from '../../../body/globe.js';
import { applyPose } from '../../../body/pose.js';

/**
 * How hair lags behind the flesh it grows from: a spring for each lock, moved by how its place moves (breath, wobble, a poke) and by how fast he is turned.
 * What it gives is an offset of the tip, cm, in the shape at rest; the shader lets it grow from the root and keeps it out of the skin.
 */
const HZ = 2.6;
const DAMPING = 0.3;
const MOST = 0.35;
const STEP = 1 / 120;
/** How far a tip stays behind a skin that goes 1 cm a second, cm. */
const DRAG = 0.4;

export function createSway(locks) {
  const n = locks.length;
  const offset = new Float32Array(Math.max(1, n) * 4);
  const speed = new Float32Array(n * 3);
  const before = new Float32Array(n * 3);
  const went = new Float32Array(n * 3);
  let known = false;
  let rest = 0;
  let turned = 0;
  let turning = 0;
  let air = 0;
  return {
    offset,
    /** The camera went round him by so much, rad: for the eye he turned the other way, and the hair is left behind. */
    turn(angle) { turned += angle; },
    /** → how far the farthest tip is from its place, cm. numbers: the pose as scale, lean, dents. wet: 0…1, wet hair hardly sways. */
    step(seconds, numbers, wet = 0) {
      if (!(seconds > 0) || !n) return 0;
      const time = Math.min(seconds, 0.1);
      const spin = Math.max(-6, Math.min(6, turned / time));
      const push = spin - turning;
      turning = spin;
      turned = 0;
      air += time;
      let most = 0;
      rest += time;
      const steps = Math.floor(rest / STEP);
      rest -= steps * STEP;
      for (let i = 0; i < n; i++) {
        const { tip, normal, length } = locks[i];
        const p = applyPose([...tip], numbers);
        const kick = [0, 0, 0];
        for (let a = 0; a < 3; a++) {
          const v = known ? (p[a] - before[i * 3 + a]) / time : 0;
          kick[a] = known ? went[i * 3 + a] - v : 0;
          before[i * 3 + a] = p[a];
          went[i * 3 + a] = v;
        }
        // Turned round the upright line through his middle: what stays behind goes along it.
        kick[0] += tip[2] * push * 0.12;
        kick[2] -= tip[0] * push * 0.12;
        const soft = Math.min(1.3, length / 2.4) * (1 - 0.85 * wet);
        const w = 2 * Math.PI * HZ * (1.25 - 0.3 * Math.min(1.5, length / 2.4)) * (0.9 + 0.2 * ((i * 0.618) % 1));
        // The air is never quite still.
        const breeze = 0.012 * soft * Math.sin(air * 0.9 + i * 0.13 + tip[0]) * Math.sin(air * 0.37 + tip[2] * 0.4);
        for (let a = 0; a < 3; a++) speed[i * 3 + a] += kick[a] * soft;
        for (let s = 0; s < steps; s++) for (let a = 0; a < 3; a++) {
          // And it drags behind the flesh as that goes: the little that a breath does.
          const goal = (a === 1 ? breeze * 0.5 : breeze) - went[i * 3 + a] * soft * DRAG;
          speed[i * 3 + a] += (w * w * (goal - offset[i * 4 + a]) - 2 * DAMPING * w * speed[i * 3 + a]) * STEP;
          offset[i * 4 + a] += speed[i * 3 + a] * STEP;
        }
        let o = [offset[i * 4], offset[i * 4 + 1], offset[i * 4 + 2]];
        // Up from the skin and along it, hardly into it; and never far.
        const into = dot(o, normal);
        if (into < 0) o = along(o, normal, -into * 0.7);
        const far = Math.hypot(...o);
        if (far > MOST * soft) o = times(o, (MOST * soft) / far);
        offset.set(o, i * 4);
        most = Math.max(most, Math.min(far, MOST * soft));
      }
      known = true;
      return most;
    },
  };
}
