import * as THREE from 'three';
import { clamp, damp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';

/**
 * A light that goes through Gotchii (ARCHITECTURE §9.7): his skin glows pink, most where it goes in and at his edges, and on the
 * other side is the shadow of something in there that he was not alone with. It is painted, a colour per triangle, like all of his skin.
 */

const PINK = new THREE.Color('#ff7a78');
const DEEP = new THREE.Color('#d8323f');
/** Pictures of the shadow per second: it moves in steps, like everything drawn on his skin. */
const RATE = 7;
/** What is inside is seen against the glow, so mostly the way the player looks, and a little from where the light comes. */
const EYE = new THREE.Vector3(0, -0.5, -0.86).normalize();
/** Curled up: a head, a back that gets thinner; in shares of his radius. */
const CURL = Array.from({ length: 7 }, (_, i) => ({ turn: 0.5 * i, out: 0.33 + 0.016 * i, size: 0.17 - 0.016 * i }));
const HEAD = { turn: -0.55, out: 0.3, size: 0.23 };
/** Beside it, loose: a few small hard ones. */
const TEETH = [[0.42, 0.3, 0.075], [0.55, 0.12, 0.06], [-0.5, -0.34, 0.07]];

export function createGlow() {
  const rng = mulberry32(1977);
  /** Where the light goes in, a direction of his skin, and two across it. */
  const into = new THREE.Vector3(0, 0, -1);
  /** The way its shadow falls. */
  const along = EYE.clone();
  const across = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3(0, 1, 0);
  let goal = 0;
  let amount = 0;
  let dark = 0;
  let time = 0;
  let version = 0;
  let step = 0;
  let kickAt = 3;
  let kick = 0;
  let blobs = [];

  /** Where it lies now: it turns a little, and at times it stretches. */
  function pose() {
    const turned = 0.5 * Math.sin(time * 0.31) + 0.18 * Math.sin(time * 0.83);
    const [x, y] = [0.07 * Math.sin(time * 0.23), 0.08 + 0.05 * Math.sin(time * 0.37)];
    const open = 1 + 0.35 * kick;
    blobs = [HEAD, ...CURL].map(({ turn, out, size }) => {
      const a = turned + 2.1 + turn / open;
      return [x + out * open * Math.cos(a), y + out * open * Math.sin(a), size];
    });
    for (const [u, v, size] of TEETH) blobs.push([u + 0.03 * Math.sin(time * 0.5 + u * 9), v, size]);
  }
  pose();

  return {
    get amount() {
      return amount;
    },
    /** Changes with every change of the picture. */
    get version() {
      return version;
    },
    /** In this frame light comes from `dir` (a direction of his skin), `strength` 0..1; `darkness` of the room, 0..1. */
    shine(dir, strength, darkness) {
      goal = Math.max(goal, strength);
      dark = darkness;
      into.lerp(dir, amount < 0.05 ? 1 : 0.2).normalize();
    },
    update(dt) {
      amount = damp(amount, goal, goal > amount ? 9 : 6, dt);
      goal = 0;
      if (amount < 0.02) {
        if (step) version++;
        step = amount = 0;
        return;
      }
      time += dt;
      kick = damp(kick, 0, 2.2, dt);
      if (time > kickAt) {
        kickAt = time + 4 + 7 * rng();
        kick = 1;
      }
      const now = 1 + Math.floor(time * RATE);
      if (now === step) return;
      step = now;
      version++;
      along.copy(EYE).addScaledVector(into, 0.35).normalize();
      across.crossVectors(up.set(0, 1, 0), along).normalize();
      up.crossVectors(along, across);
      pose();
    },
    /** The light on what looks to `dir` there, over its colour. */
    over(dir, colour) {
      if (!step) return;
      const facing = dir.dot(into); // 1 where it goes in, −1 right across
      const deep = Math.sqrt((1 - facing) / 2);
      // Through less of him at the edges.
      let bright = 1 - 0.5 * deep ** 3;
      if (dir.dot(along) < 0) {
        const [u, v] = [dir.dot(across), dir.dot(up)];
        if (blobs.some(([x, y, size]) => (u - x) ** 2 + (v - y) ** 2 < size * size)) bright = 0.13;
      }
      const lit = amount * (0.35 + 0.65 * dark);
      const shade = (colour.r + colour.g + colour.b) / 3;
      const r = colour.r + (clamp(PINK.r * (1 - deep) + DEEP.r * deep) - colour.r) * 0.8 * lit;
      const g = colour.g + (PINK.g * (1 - deep) + DEEP.g * deep - colour.g) * 0.8 * lit;
      const b = colour.b + (PINK.b * (1 - deep) + DEEP.b * deep - colour.b) * 0.8 * lit;
      // Stains, hair and ink are still to be seen against it.
      const through = 0.45 + 0.55 * clamp(shade / 0.35);
      colour.setRGB(r, g, b).multiplyScalar(through * (1 + lit * (bright - 1) + lit * bright * (0.25 + 12 * dark * dark)));
    },
  };
}
