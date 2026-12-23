import { clamp, lerp } from '../util/math.js';

/**
 * Somebody else in the house (ARCHITECTURE §11): every few minutes an adult walks by, or up to the door, somewhere
 * behind the walls, and away again. `drawWalk` makes up one walk, in numbers only; `buildWalk` puts it on the audio
 * clock; `createFootsteps` says when.
 */

/** Between the start of a walk and the start of the next one, s; the first one comes as late after the sound starts. */
const EVERY = [180, 420];
/** From here on nothing is damped by the distance, m. */
const NEAR = 3;
/** So many steps at both ends come out of, and go back into, nothing. */
const EDGE = 6;

export const drawDelay = (rnd = Math.random) => lerp(...EVERY, rnd());

/** How a place in the house is heard from the desk, which is at (0, 0), in m: farther is fainter and duller. */
function heardFrom([x, y]) {
  const far = Math.hypot(x, y);
  return { gain: Math.min(1, NEAR / far) ** 1.6, cutoff: clamp(2700 / far, 190, 900), pan: (0.8 * x) / far };
}

/** The point `along` m down a line through `points`. */
function pointAt(points, along) {
  let left = along;
  for (let i = 1; ; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= long || i === points.length - 1) return a.map((v, axis) => lerp(v, b[axis], clamp(left / long)));
    left -= long;
  }
}
const lengthOf = (points) => points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0);

/**
 * One walk: { kind, seconds, floor, sole, steps, creaks, stands }. kind: 'by' goes past, 'stops' does too but stands near the
 * door for a while, 'back' stands there and returns. floor: the pitch of the floor, Hz; sole: 0 (socks) to 1 (shoes).
 * A step or a creak: { t (s from the start), gain, cutoff (Hz), pan, loud }; a creak also has { hertz, long }, a step `aside`: how far beside
 * the door, m. stands: [from, until], s, at the door, or null. `door`: it is right behind the bedroom door that they stop, and for longer.
 */
export function drawWalk(rnd = Math.random, { door: here = false } = {}) {
  const random = (lo, hi) => lerp(lo, hi, rnd());
  const chance = here ? lerp(0.4, 1, rnd()) : rnd();
  const kind = chance < 0.4 ? 'by' : chance < 0.7 ? 'stops' : 'back';
  const side = rnd() < 0.5 ? -1 : 1;
  const near = here ? random(1.7, 2.3) : random(2.6, 4.4);
  const door = [random(-1.3, 1.3), near];
  /** From the door to somewhere far off, around a corner. */
  const wayOut = (towards) => [door, [towards * random(3, 6), near + random(0, 1)], [towards * random(8, 14), near + random(1, 7)]];
  const legs = [wayOut(side).reverse(), wayOut(kind === 'back' ? side : -side)];

  // The person: the length and the time of a step, one foot a little later and heavier than the other.
  const stride = random(0.58, 0.74);
  const pace = random(0.5, 0.64);
  const lag = random(-0.04, 0.04);
  const heavy = random(-0.1, 0.1);

  const steps = [];
  const creaks = [];
  const creak = (t, at, loud) => creaks.push({ t, ...heardFrom(at), loud, hertz: random(55, 95), long: random(0.18, 0.5) });
  let t = 0.3;
  let drift = 0;
  let stands = null;
  const step = (at, loud) => {
    steps.push({ t, aside: at[0] - door[0], ...heardFrom(at), loud: loud * random(0.75, 1) * (1 + (steps.length % 2 ? heavy : -heavy)) });
    if (rnd() < 0.09) creak(t + random(0.02, 0.12), at, random(0.4, 1));
  };

  legs.forEach((points, leg) => {
    const count = Math.round(lengthOf(points) / stride);
    for (let i = 0; i < count; i++) {
      step(pointAt(points, ((i + 0.5) / count) * lengthOf(points)), 1);
      drift = clamp(drift + random(-0.02, 0.02), -0.06, 0.06);
      // Slower into a stop and out of it.
      const fromDoor = leg ? i : count - 1 - i;
      const slow = kind === 'by' ? 0 : 0.35 * Math.max(0, 1 - fromDoor / 3);
      t += pace * (1 + drift + slow + random(-0.045, 0.045) + (steps.length % 2 ? lag : -lag));
    }
    if (leg || kind === 'by') return;
    // Standing there: the weight goes from one foot to the other now and then, and the floor gives.
    const until = t + (here ? random(4, 7) : random(1.5, 6));
    stands = [t, until];
    creak(t + random(0.1, 0.6), door, random(0.6, 1));
    for (t += random(0.5, 1.4); t < until; t += random(0.7, 2.2)) step(door, random(0.25, 0.5));
    t = Math.max(t, until);
  });

  const last = steps.length - 1;
  steps.forEach((one, i) => (one.gain *= Math.min(1, (i + 1) / EDGE, (last - i + 1) / EDGE)));
  // A creak is no louder than the step that makes it.
  for (const one of creaks) one.gain = steps.findLast(({ t }) => t <= one.t).gain;
  return { kind, seconds: t + 1.5, floor: random(150, 215), sole: rnd(), steps, creaks, stands };
}

/** The recipe of a voice (voice.js) that plays this walk once and calls ended(). */
export const buildWalk = (walk, ended) => (v) => {
  const start = v.ctx.currentTime + 0.05;
  // Everything goes through the same walls: how far, how dull and on which side glides from step to step.
  const body = v.gain(1);
  const walls = [v.filter('lowpass', 200, 0.5), v.filter('lowpass', 200, 0.5)];
  const level = v.gain(0);
  const side = v.pan(0);
  v.chain(body, ...walls, level, side, v.out);
  v.chain(walls[1], v.room(0.9), v.gain(0.5), level);
  const follow = (param, value, at, i) => (i ? param.linearRampToValueAtTime(value, at) : param.setValueAtTime(value, at));
  walk.steps.forEach(({ t, gain, cutoff, pan }, i) => {
    follow(level.gain, gain, start + t, i);
    follow(side.pan, pan, start + t, i);
    for (const wall of walls) follow(wall.frequency, cutoff, start + t, i);
  });

  const thud = (at, hertz, loud, ring) => {
    const tone = v.osc('sine', hertz, at, at + ring * 2);
    tone.frequency.setValueAtTime(hertz * 1.5, at);
    tone.frequency.exponentialRampToValueAtTime(hertz, at + 0.04);
    v.chain(tone, v.pluck(at, loud, 0.004, ring), body);
  };
  const scuff = (at, loud, ring) => v.chain(v.noise('pink', at, at + ring * 2), v.filter('bandpass', v.random(300, 520), 0.6), v.pluck(at, loud, 0.008, ring), body);

  for (const { t, loud } of walk.steps) {
    const at = start + t;
    const floor = walk.floor * v.random(0.94, 1.06);
    // The heel: the floor booms and the board above the joist answers. Then the ball of the foot comes down.
    thud(at, floor * 0.55, 0.75 * loud, 0.16);
    thud(at, floor, 0.55 * loud, 0.1);
    thud(at, floor * 2.1, lerp(0.08, 0.3, walk.sole) * loud, 0.05);
    scuff(at, lerp(0.5, 1, walk.sole) * loud, 0.05);
    const ball = at + v.random(0.09, 0.14);
    thud(ball, floor * 1.15, 0.22 * loud, 0.07);
    scuff(ball, lerp(0.6, 0.35, walk.sole) * loud, 0.08);
  }

  // A board that rubs along its nail: it sticks and slips, faster and then slower.
  for (const { t, loud, hertz, long } of walk.creaks) {
    const at = start + t;
    const board = v.osc('sawtooth', hertz, at, at + long + 0.3);
    board.frequency.setValueAtTime(hertz, at);
    board.frequency.linearRampToValueAtTime(hertz * v.random(1.3, 1.9), at + long * 0.6);
    board.frequency.linearRampToValueAtTime(hertz * 1.1, at + long);
    v.chain(board, v.filter('bandpass', v.random(450, 800), 3), v.pluck(at, 0.4 * loud, long * 0.6, long * 0.6), body);
  }

  // The audio clock says when it is over.
  const clock = v.play(new ConstantSourceNode(v.ctx, { offset: 0 }), start, start + walk.seconds);
  clock.connect(v.out);
  clock.addEventListener('ended', ended);
};

/** Balances it against the ambiences and the things on the desk: at its nearest, about as loud as a thing put down. */
export const GAIN = 0.28;

/**
 * Whether there are footsteps, and when. `allowed()`: whether the browser lets anything sound yet; `apply()` makes
 * what is heard follow; `changed()` does too, after a choice of the player, which it stores and announces. `atDoor()`: whether the
 * player is by the bedroom door: then whoever comes stops behind it. `begun(walk)`: somebody sets out.
 */
export function createFootsteps(settings, { allowed, apply, changed, atDoor = () => false, begun = () => {} }) {
  let timer = 0;
  let due = 0;
  /** The walk that is heard now. */
  let walking = null;

  function wait() {
    clearTimeout(timer);
    const seconds = drawDelay();
    due = performance.now() + seconds * 1000;
    timer = setTimeout(() => {
      if (!footsteps.walk()) wait();
    }, seconds * 1000);
  }

  const footsteps = {
    on: !!settings.get('footsteps'),
    set(on) {
      if (footsteps.on === !!on) return;
      footsteps.on = !!on;
      clearTimeout(timer);
      timer = 0;
      walking = null;
      changed();
      footsteps.start();
    },
    toggle: () => footsteps.set(!footsteps.on),
    /** From the first gesture on: draw when the first walk comes. Again: nothing. */
    start() {
      if (footsteps.on && !timer && allowed()) wait();
    },
    /** What the engine plays for it now (engine.js): nothing, or the walk. */
    playing: () => (walking ? [walking.recipe] : []),

    /** Somebody walks by now, unless there is somebody already; `stops`: up to the bedroom door. → what drawWalk made up, or null: nothing is heard */
    walk({ stops = atDoor() } = {}) {
      if (!footsteps.on || walking || !allowed()) return null;
      const walk = drawWalk(Math.random, { door: stops });
      const mine = {};
      const ended = () => {
        if (walking !== mine) return;
        walking = null;
        apply();
      };
      mine.recipe = { id: 'footsteps', gain: GAIN, build: buildWalk(walk, ended) };
      walking = mine;
      apply();
      if (timer) wait();
      begun(walk);
      return walk;
    },
    /** For the checks, real package only. */
    get walking() {
      return !!walking;
    },
    /** For the checks, real package only: seconds until the next walk; null while none is to come. */
    next: () => (timer ? (due - performance.now()) / 1000 : null),
  };
  return footsteps;
}
