import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';

/**
 * Gotchii and the birds on the wire (docs/SCENES.md, stage 3; ARCHITECTURE §10.6): at the window he looks at one of them for a while,
 * and now and then at something else; and all of them leave when a hand moves fast.
 */

/** How long he looks at one, and how long at other things, s, of which so long whatever flies; and at the place where it flew out of sight. */
const LOOK = { long: [4, 8], rest: [5, 10], after: 0.8, still: 5 };
/** They are behind him: he looks up over his head, to the side where the bird is, at most so far; cm from the middle of him. */
const OVER = { side: 1.1, most: 15, up: 13, front: 8 };
/**
 * A hand that has gone more than `far` cm lately (what it went fades within `fades` s) and they go, each of them within `late` s. So it is a
 * wide sweep, or a hand that waves: a tap, for which the hand jumps to the finger, does not do it. `narrow`: on an upright
 * screen, where there is less to sweep over.
 */
const FRIGHT = { far: 26, narrow: 18, fades: 0.4, late: 0.5 };

/** `outside`: the weather (weather.js), with its `flock`. */
export function createBirdwatch(game, outside) {
  const rng = mulberry32(58);
  const between = ([a, b]) => lerp(a, b, rng());
  const [at, him, aim] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let bird = null; // the one he looks at
  let left = 1; // seconds of this, or until the next one
  let gone = 0;
  let quiet = 0; // seconds that nothing draws his eyes

  const flying = (one) => one.state === 'goes' || one.state === 'comes';
  const sees = ({ hidden, flipped, blind, dozing, sulk }) => !(hidden || flipped || blind || dozing || sulk > 0.4);

  function rest() {
    bird = null;
    left = between(LOOK.rest);
    quiet = LOOK.still;
  }

  function choose() {
    const there = outside.flock.filter(({ state }) => state !== 'away');
    // One that flies draws his eyes, whatever they are at.
    const moving = quiet > 0 ? null : there.find(flying);
    if (bird ? flying(bird) || !moving : left > 0 && !moving) return;
    bird = moving ?? there[Math.floor(rng() * there.length)] ?? null;
    left = between(bird ? LOOK.long : LOOK.rest);
  }

  return {
    /** For the checks: where the bird is that he looks at (world), or null. */
    get watched() {
      return bird && bird.mesh.getWorldPosition(new THREE.Vector3()).toArray();
    },
    /** Before anything else that asks for his eyes in a frame: what is near him goes first. */
    update(dt) {
      if (!(dt > 0)) return;
      if (game.scenes.current.def.part !== 'window' || !outside.birds) {
        gone = 0;
        if (bird) rest();
        return;
      }
      const speed = Math.max(...['left', 'right'].map((side) => game.hands[side].velocity.length()));
      gone = gone * Math.exp(-dt / FRIGHT.fades) + speed * dt;
      if (gone > (game.camera.aspect < 0.9 ? FRIGHT.narrow : FRIGHT.far)) {
        for (const one of outside.flock) one.scare(rng() * FRIGHT.late);
        quiet = 0; // that he sees
      }

      if (!sees(game.gotchii)) {
        if (bird) rest();
        return;
      }
      left -= dt;
      quiet -= dt;
      if (bird?.state === 'away') left = Math.min(left, LOOK.after);
      if (bird && left <= 0 && !flying(bird)) rest();
      choose();
      if (!bird) return;
      bird.mesh.getWorldPosition(at);
      game.gotchii.center(him);
      game.gotchii.watch(aim.set(him.x + clamp((at.x - him.x) * OVER.side, -OVER.most, OVER.most), him.y + OVER.up, him.z + OVER.front));
    },
  };
}
