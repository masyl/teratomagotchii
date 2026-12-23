import * as THREE from 'three';
import { group, mesh, speckled } from './builders.js';
import { holdBy } from './defs.js';
import { clamp, lerp } from '../util/math.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';

/**
 * The music box (docs/SCENES.md part 4; ARCHITECTURE §9.7): one hand holds it, the other winds its crank. Its drum plays one
 * lullaby, over and over, slower and slower, until the spring is down. It runs on the game's time, a note at a time. What it does
 * to Gotchii is in src/gotchii/comfort.js, which reads `playing()`.
 */

const REST = 2.9;
/** One press of the button: how long the other hand turns, s, how often around, and how much of the spring that is. */
const WIND = { time: 1.2, turns: 2, gives: 0.34 };
/** Of a full spring at full speed, s. */
const RUNS = 60;
/** Steps (eighths) a second at full speed, how slow it gets at the end, as a share, and how full the spring is when it starts to slow. */
const PACE = { full: 3, last: 0.28, from: 0.35 };
const STEPS = 6; // in a bar
/** The crank: its knob goes around this far from the shaft, this far out from the middle of the box, cm. */
const CRANK = { reach: 1.9, out: 5.2 };
const CLICKS = 8; // of the ratchet in a turn
/** Where a finger finds it: the middle of the crank, whichever way it stands, and how far around, cm. */
const TOUCH = { out: 4.6, around: 2.5 };

const F = 77; // the F two octaves over the middle C's neighbour, in half tones (MIDI)
const SCALE = [0, 2, 4, 5, 7, 9, 11];
/** The chords by bar, on this degree of the scale: a question, an answer, the question again, home. */
const BARS = [0, 5, 3, 4, 0, 5, 4, 0];

/** The one tune on its drum, made up by rule from `seed`: 48 steps, each { high, low }: a note (MIDI) or null. */
export function makeTune(seed = 7) {
  const rng = mulberry32(seed);
  const note = (degree) => F + 12 * Math.floor(degree / 7) + SCALE[((degree % 7) + 7) % 7];
  const steps = Array.from({ length: BARS.length * STEPS }, () => ({ high: null, low: null }));
  let at = 4;
  BARS.forEach((root, bar) => {
    const first = bar * STEPS;
    steps[first].low = note(root) - 24 + (root > 3 ? 0 : 12);
    steps[first + 3].low = note(root + 4) - 24;
    // The question comes back as it was.
    if (bar === 4 || bar === 5) {
      for (let i = 0; i < STEPS; i++) steps[first + i].high = steps[first - 4 * STEPS + i].high;
      return;
    }
    const last = bar === BARS.length - 1;
    for (const i of last ? [0, 3] : [0, 2, 3, 5]) {
      if ((i === 2 || i === 5) && rng() < 0.35) continue;
      if (i === 0 || i === 3) {
        // On the beat: the note of the chord that is nearest to where the tune is going.
        const aim = at + (rng() < 0.5 ? -1 : 1) * (1 + Math.floor(rng() * 2));
        at = [-1, 0, 1].flatMap((o) => [0, 2, 4].map((third) => root + third + 7 * o)).filter((d) => d >= -1 && d <= 8).sort((a, b) => Math.abs(a - aim) - Math.abs(b - aim))[0];
      } else at = clamp(at + (rng() < 0.6 ? -1 : 1), -1, 8);
      if (last) at = i ? 0 : 2;
      steps[first + i].high = note(at);
    }
  });
  return steps;
}

/** How fast it runs with this much in its spring: 1, then slower. */
const paceAt = (wound) => (wound > 0 ? lerp(PACE.last, 1, clamp(wound / PACE.from) ** 0.8) : 0);

function buildMusicBox() {
  const wood = worldMaterial({ map: speckled([12, 8], 121, '#5f7f86', [['#48636b', 14, 2], ['#86a5a6', 7]]) });
  const trim = worldMaterial({ map: speckled([8, 4], 122, '#8c5f3c', [['#6b452c', 8], ['#a87a50', 4]]) });
  const brass = worldMaterial({ color: '#e0b75e' });
  const dark = worldMaterial({ color: '#241c22' });
  const steel = worldMaterial({ color: '#b4bcc2' });
  const red = worldMaterial({ color: '#a8443c' });

  const slab = (size, material, at) => mesh(new THREE.BoxGeometry(...size), material, at);
  // Its lid is gone: the works show from above, in a well between the four walls.
  const box = group(
    slab([7.2, 0.9, 5.8], trim, [0, -REST + 0.45, 0]),
    slab([6.6, 4, 0.9], wood, [0, 0, 2.2]),
    slab([6.6, 4, 0.9], wood, [0, 0, -2.2]),
    slab([0.9, 4, 3.6], wood, [-2.85, 0, 0]),
    slab([0.9, 4, 3.6], wood, [2.85, 0, 0]),
    slab([4.9, 0.6, 3.6], dark, [0, 0, 0]),
    slab([4.6, 0.6, 1], steel, [0, 1.6, 1.2]),
  );
  // A small heart on its front.
  for (const x of [-0.5, 0.5]) box.add(slab([0.9, 0.9, 0.5], red, [x, 0.4, 2.55]));
  box.add(slab([1, 1, 0.5], red, [0, -0.3, 2.55]));

  const drum = new THREE.Group();
  drum.add(mesh(new THREE.CylinderGeometry(1.35, 1.35, 4.6, 10).rotateZ(Math.PI / 2), brass));
  const rng = mulberry32(123);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    drum.add(slab([0.8, 0.6, 0.6], dark, [-1.8 + rng() * 3.6, Math.sin(a) * 1.35, Math.cos(a) * 1.35]));
  }
  drum.position.set(0, 1.3, -0.4);

  // Its shaft goes through: the crank is on the side of the hand that is free.
  const crank = group(
    mesh(new THREE.CylinderGeometry(0.55, 0.55, 1, 7).rotateZ(Math.PI / 2), brass, [3.7, 0, 0]),
    slab([0.7, CRANK.reach + 0.8, 0.9], brass, [4.1, CRANK.reach / 2, 0]),
    mesh(new THREE.CylinderGeometry(0.7, 0.75, 1.2, 7).rotateZ(Math.PI / 2), red, [5, CRANK.reach, 0]),
  );

  const body = group(box, drum, crank);
  body.userData.crank = crank;
  body.userData.show = ({ drum: turned = 0, crank: wound = 0.6, side = -1 }) => {
    drum.rotation.x = turned;
    crank.rotation.set(wound, side < 0 ? Math.PI : 0, 0);
  };
  return body;
}

function behave(game, it) {
  const tune = makeTune();
  /** What is left in the spring, 0..1. */
  let wound = 0;
  /** Where the tune is, in steps. */
  let at = 0;
  let crank = 0.6;
  let drum = 0;
  /** Seconds that the other hand still turns, and which hand it is. */
  let turning = 0;
  let helper = null;
  let clicks = 0;
  /** Which side the crank is on: −1 left. */
  let side = -1;
  /** A finger stopped the crank: the spring waits. */
  let stopped = false;
  // For the checks and to show someone: ?musicbox=stopped, wound and stopped, until it is touched, or a reset.
  let asked = new URLSearchParams(location.search).get('musicbox') === 'stopped';
  let started = false;
  const point = new THREE.Vector3();
  const middle = new THREE.Sphere(new THREE.Vector3(), TOUCH.around);

  /** The crank as a thing to touch: it stops the tune, and lets it go on. Not for the hand that holds the box. */
  const handle = {
    id: 'crank',
    kind: 'fixture',
    nameKey: 'object.crank',
    object3D: it.body.userData.crank,
    pickRadius: TOUCH.around,
    pickCenter(target) {
      it.object3D.updateMatrixWorld(true);
      return it.body.localToWorld(target.set(side * TOUCH.out, 0, 0));
    },
    surfacePoint(ray, target) {
      it.object3D.updateMatrixWorld(true);
      return it.body.localToWorld(target.set(side * CRANK.out, CRANK.reach * Math.cos(crank), CRANK.reach * Math.sin(crank)));
    },
    meets(ray) {
      if (!wound || turning > 0 || it.falling || it.heldBy.some((hand) => ['both', hand].includes(game.controls?.effectiveMode))) return false;
      handle.pickCenter(middle.center);
      return ray.intersectsSphere(middle);
    },
    grab: null,
    touch: { poke: true, stroke: false, press: false },
    onPoke() {
      stopped = !stopped;
      say(stopped ? 'stop' : 'go');
    },
  };

  const muffled = () => it.slot === 'pillow.under';
  const say = (what, more) => game.events.emit('act', { id: it.id, what, ...more });

  function stopWinding() {
    turning = 0;
    if (helper) game.controls.setSource(helper, null);
    helper = null;
  }

  /** The other hand on the knob, for as long as it turns. */
  function sample() {
    it.object3D.updateMatrixWorld(true);
    point.set(side * CRANK.out, CRANK.reach * Math.cos(crank), CRANK.reach * Math.sin(crank));
    return { active: true, on: it, point: it.body.localToWorld(point).clone() };
  }

  function wind(dt) {
    turning = Math.max(0, turning - dt);
    stopped = false;
    // It takes the hand a moment to get there.
    if (WIND.time - turning > 0.25 || clicks) {
      const part = (dt / (WIND.time - 0.25)) * WIND.turns;
      crank -= part * Math.PI * 2;
      wound = clamp(wound + (WIND.gives * part) / WIND.turns);
      clicks += part * CLICKS;
      if (clicks > 1) {
        clicks -= 1;
        say('wind', { strength: wound });
      }
    }
    if (turning === 0) stopWinding();
  }

  function play(dt) {
    const pace = paceAt(wound);
    if (!pace || stopped) return;
    const before = at;
    at += pace * PACE.full * dt;
    wound = Math.max(0, wound - (pace * dt) / RUNS);
    drum += pace * dt * 0.9;
    crank += (pace * dt * Math.PI * 2 * WIND.turns) / (RUNS * WIND.gives); // back, as the spring lets go
    for (let step = Math.floor(before) + 1; step <= Math.floor(at); step++) {
      const { high, low } = tune[step % tune.length];
      for (const [midi, loud] of [[high, 1], [low, 0.55]]) if (midi !== null) say('note', { midi, loud, muffled: muffled() });
    }
    at %= tune.length * 1000;
  }

  function begin() {
    started = true;
    if (!asked) return;
    asked = false;
    wound = Math.max(wound, 0.6);
    stopped = true;
  }

  return {
    held(dt) {
      begin();
      side = it.heldBy[0] === 'left' ? 1 : -1;
      if (turning > 0) wind(dt);
      else play(dt);
    },
    idle(dt) {
      begin();
      if (helper) stopWinding();
      play(dt);
    },
    release: stopWinding,
    actionKey: 'action.wind',
    /** The other hand comes and winds it; again while it does: on it goes. */
    action({ sides }) {
      if (stopped) {
        stopped = false;
        say('go');
        if (wound > 0.985) return;
      }
      if (wound > 0.985) return;
      if (helper) {
        turning = Math.min(turning + WIND.time - 0.25, 2 * WIND.time);
        return;
      }
      const other = sides[0] === 'left' ? 'right' : 'left';
      if (game.controls.holding(other)) {
        game.controls.refuse(it, [other], 'busy');
        return;
      }
      helper = other;
      turning = WIND.time;
      clicks = 0;
      game.controls.setSource(other, game.controls.sources.script(sample));
    },
    lay(own) {
      stopWinding();
      if (started) asked = false;
      wound = Number.isFinite(own?.wound) ? clamp(own.wound) : 0;
      at = Number.isFinite(own?.at) ? own.at : 0;
      side = own?.side === 1 ? 1 : -1;
      stopped = !!own?.stopped && wound > 0;
      if (!game.interactables.get(handle.id)) game.interactables.add(handle);
    },
    gone: () => void game.interactables.remove(handle.id),
    save: () => ({ wound, at, side, ...(stopped && { stopped }) }),
    view: () => ({ drum, crank, side }),
    thing: {
      /** Its crank comes before it. */
      meets: (ray) => !handle.meets(ray),
      /** While it plays: { pace: 0..1, how fast, at: where in the bar, 0..1, muffled }, else null. For who listens. */
      playing: () => (wound > 0 && turning === 0 && !stopped ? { pace: paceAt(wound), at: (at % STEPS) / STEPS, bar: Math.floor(at / STEPS), muffled: muffled() } : null),
    },
  };
}

export const MUSICBOX = {
  id: 'musicbox',
  nameKey: 'object.musicbox',
  category: 'comfort',
  home: 'bed',
  desk: { x: 12, z: 6 },
  grab: {
    hands: 'one',
    pose: { one: 'grip' },
    hold: { one: holdBy({ at: [-3.4, 4, -3.4], x: [1, 0, 0], up: [0, 0, 1] }) },
    depthBias: 0.6,
  },
  pickRadius: 4.4,
  rest: REST,
  footprint: { half: [5.6, 3] },
  level: true,
  build: buildMusicBox,
  behave,
  tip: null,
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  use: null,
  // Under the pillow's front corner, a part of it still to be seen.
  fits: [{ slot: 'pillow.under', where: ['side'], at: [-2.4, 0.4, 4], pick: { at: [-1.4, -0.4, 2], radius: 2.6 } }],
};
