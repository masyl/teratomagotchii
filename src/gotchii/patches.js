import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';
import { CARE } from './careConfig.js';
import { EYES, MOUTH } from './face.js';
import { HAIR } from './hairConfig.js';
import { RADIUS, direction, makeAnchor, updateAnchor } from './shape.js';

/**
 * The patches of Gotchii's hair (ARCHITECTURE §9.11, §9.12): where they are, which locks stand in them and how long each is. The first three he is born with; the
 * hair cream makes others, or makes one larger or thicker. A patch is told as docs/BODY.md tells a part of the kind `hair` (`told()`).
 * hair.js draws them.
 */

const DEG = Math.PI / 180;
/** The three he is born with. Their locks are made by one row of random numbers, in this order: no number may be asked in between. */
export const BLOTCHES = [
  { dir: direction(-50, 67), angle: 23 * DEG, locks: 15, length: 2.6 },
  { dir: direction(84, 32), angle: 18 * DEG, locks: 9, length: 2.1 },
  { dir: direction(-54, -4), angle: 14 * DEG, locks: 6, length: 1.5 },
];
const BORN = BLOTCHES.reduce((sum, { locks }) => sum + locks, 0);
/** Locks that stick together when matted. */
const CLUMP = 4;
const DOWN = new THREE.Vector3(0, -1, 0);
/** Radius of the mouth, cm (index.js has the same). */
const MOUTH_SIZE = 2.1;
/** Of this many places the farthest from the other locks gets the next one. */
const TRIES = 14;

/** A direction → [azimuth, elevation], degrees, to a tenth. */
export const placeOf = ({ x, y, z }) => [Math.atan2(x, z) / DEG, Math.asin(clamp(y, -1, 1)) / DEG].map((v) => +v.toFixed(1));
const ease = (t) => t * t * (3 - 2 * t);

export function createPatches() {
  const rng = mulberry32(23);
  /** { dir, angle, length, thick, serial, born: whether he had it from the start, middle: its anchor } */
  const patches = [];
  const locks = [];
  const v = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  let version = 0;
  /** Counts the patches that came of the cream, so that no two are the same. */
  let serial = 0;

  const thickness = ({ locks: count, angle }) => count / ((angle / DEG) ** 2 * HAIR.density);

  /** One lock of patch `index`. `out`: 0 in its middle … 1 at its edge. */
  function lockAt(index, { dir, spread, out, jitter, length, clump, top, seed = null }) {
    return {
      dir,
      /** Where it was at the start; how long it is, 1: as it was born; how long it is on its way to be: { to, from, t, seconds }, t < 0: not yet. */
      first: dir.clone(),
      long: 1,
      grows: null,
      strayed: false,
      anchor: makeAnchor(dir),
      spread: spread.multiplyScalar(0.25 + 0.5 * out),
      jitter,
      length,
      /** On top of his head: what lies over him presses it flat. */
      top,
      blotch: index,
      clump,
      /** Of the cream: what it is made from again. */
      seed,
      /** How much of the skin under it is hair now, 0..4 (`look`). */
      level: 4,
      mid: new THREE.Vector3(),
      tip: new THREE.Vector3(),
    };
  }

  for (const [index, blotch] of BLOTCHES.entries()) {
    patches.push({ dir: blotch.dir.clone(), angle: blotch.angle, length: blotch.length, thick: thickness(blotch), serial: index, born: true, middle: makeAnchor(blotch.dir) });
    const a = new THREE.Vector3().crossVectors(blotch.dir, DOWN).normalize();
    const b = new THREE.Vector3().crossVectors(blotch.dir, a);
    for (let i = 0; i < blotch.locks; i++) {
      // A sunflower spread: even, never in rows.
      const out = Math.sqrt((i + 0.5) / blotch.locks) * blotch.angle * 0.92;
      const turn = i * 2.4;
      const spread = new THREE.Vector3().addScaledVector(a, Math.cos(turn)).addScaledVector(b, Math.sin(turn));
      const dir = blotch.dir.clone().multiplyScalar(Math.cos(out)).addScaledVector(spread, Math.sin(out)).normalize();
      const jitter = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5);
      const length = blotch.length * (0.8 + rng() * 0.45);
      locks.push(lockAt(index, { dir, spread, out: out / blotch.angle, jitter, length, clump: `${index}:${Math.floor(i / CLUMP)}`, top: blotch.dir.y > 0.8 }));
    }
  }

  /** Puts a lock on another spot of his skin. */
  function plant(lock, dir) {
    lock.dir.copy(dir);
    lock.anchor.dir.copy(dir);
    updateAnchor(lock.anchor);
  }
  /** One that was cut to the skin may come up a little outside its patch. */
  function stray(lock) {
    const { from, to } = CARE.scissors.strays;
    const { dir: centre, angle } = patches[lock.blotch];
    v.copy(lock.first).addScaledVector(centre, -lock.first.dot(centre)).normalize();
    // Up and back: never into his face.
    if (v.z > 0) v.z *= -1;
    v.addScaledVector(centre, -v.dot(centre)).normalize();
    const out = angle + lerp(from, to, rng()) * DEG;
    plant(lock, e1.copy(centre).multiplyScalar(Math.cos(out)).addScaledVector(v, Math.sin(out)).normalize());
    lock.strayed = true;
  }

  /** After every change: what of his skin is hair, and whether that is new. */
  function look() {
    for (const lock of locks) {
      const { long } = lock;
      const level = long >= HAIR.short ? 4 : long < 0.012 ? 0 : 1 + Math.min(2, Math.floor(((long - HAIR.stubble) / (HAIR.short - HAIR.stubble)) * 3));
      const now = Math.max(level, long < 0.012 ? 0 : 1);
      if (now !== lock.level) version++;
      lock.level = now;
    }
  }

  // ─── The cream ───

  /** Whether a lock may have its root there: not on an eye, not on the mouth. */
  const isFree = (dir) => EYES.every((eye) => dir.angleTo(eye.dir) > eye.radius / RADIUS + HAIR.clear.eyes * DEG) && dir.angleTo(MOUTH) > MOUTH_SIZE / RADIUS + HAIR.clear.mouth * DEG;

  /** A lock of the cream, always the same one from the same numbers. */
  function grown(index, dir, seed) {
    const patch = patches[index];
    const own = mulberry32(seed);
    const spread = dir.clone().addScaledVector(patch.dir, -dir.dot(patch.dir));
    const out = clamp(dir.angleTo(patch.dir) / patch.angle);
    if (spread.lengthSq() < 1e-6) spread.set(own() - 0.5, own() - 0.5, own() - 0.5);
    spread.normalize();
    const jitter = new THREE.Vector3(own() - 0.5, own() - 0.5, own() - 0.5);
    return lockAt(index, { dir, spread, out, jitter, length: patch.length * (0.8 + own() * 0.45), clump: `${index}+${Math.floor((seed % 1000) / CLUMP)}`, top: dir.y > 0.62, seed });
  }

  const extras = (index) => locks.filter((lock) => lock.blotch === index && lock.seed !== null);

  /** `count` more locks in a patch, each where there is the most room; the first one at `at`. */
  function fill(index, count, at) {
    const patch = patches[index];
    const made = [];
    const from = extras(index).length;
    const own = mulberry32(patch.serial * 7919 + from * 31 + 5);
    const a = e1.crossVectors(patch.dir, Math.abs(patch.dir.y) > 0.98 ? v.set(1, 0, 0) : DOWN).normalize().clone();
    const b = new THREE.Vector3().crossVectors(patch.dir, a);
    const near = locks.filter((lock) => lock.anchor.dir.angleTo(patch.dir) < patch.angle + 0.2).map(({ dir }) => dir);
    for (let k = 0; k < count && locks.length < HAIR.locks; k++) {
      let best = null;
      let room = -1;
      for (let i = 0; i < TRIES; i++) {
        const out = Math.sqrt(own()) * patch.angle * 0.95;
        const turn = own() * Math.PI * 2;
        const dir = !k && !i && at ? at.clone() : patch.dir.clone().multiplyScalar(Math.cos(out)).addScaledVector(a, Math.cos(turn) * Math.sin(out)).addScaledVector(b, Math.sin(turn) * Math.sin(out)).normalize();
        if (!isFree(dir)) continue;
        const far = near.reduce((least, other) => Math.min(least, dir.angleTo(other)), Infinity);
        if (far > room) [best, room] = [dir, far];
        if (!k && !i && at) break; // on that very place
      }
      if (!best) continue;
      near.push(best);
      const lock = grown(index, best, patch.serial * 1000 + from + made.length);
      made.push(lock);
      locks.push(lock);
    }
    return made;
  }

  /** What a dab at `dir` would do: { how: 'new' | 'larger' | 'thicker' | 'eyes' | 'mouth' | 'full' | 'thick', index }; the last four: nothing. */
  function plan(dir) {
    const { reach, widest } = HAIR.cream;
    if (EYES.some((eye) => dir.angleTo(eye.dir) < eye.radius / RADIUS)) return { how: 'eyes' };
    if (dir.angleTo(MOUTH) < MOUTH_SIZE / RADIUS) return { how: 'mouth' };
    let index = -1;
    let least = reach * DEG;
    patches.forEach((patch, i) => {
      const far = dir.angleTo(patch.dir) - patch.angle;
      if (far < least) [index, least] = [i, far];
    });
    const crowded = locks.length >= HAIR.locks;
    if (index < 0) return { how: patches.length >= HAIR.patches || crowded ? 'full' : 'new' };
    if (crowded) return { how: 'thick', index };
    const patch = patches[index];
    const inside = dir.angleTo(patch.dir) + reach * DEG <= patch.angle + 1e-6;
    if (!inside && patch.angle < widest * DEG - 1e-3) return { how: 'larger', index };
    return { how: patch.thick < 1 - 1e-3 ? 'thicker' : 'thick', index };
  }

  const wanted = ({ angle, thick }) => Math.round((angle / DEG) ** 2 * HAIR.density * thick);

  /** The cream has sunk in at `dir` → what came of it, as `plan` says. */
  function sprout(dir) {
    const { reach, widest, size, length, thick, thicker, sprouts, seconds, late } = HAIR.cream;
    const what = plan(dir);
    let made = [];
    if (what.how === 'new') {
      const own = mulberry32(++serial * 131 + 17);
      patches.push({ dir: dir.clone(), angle: lerp(...size, own()) * DEG, length: +lerp(...length, own()).toFixed(2), thick, serial: 100 + serial, born: false, middle: makeAnchor(dir) });
      what.index = patches.length - 1;
      made = fill(what.index, Math.max(4, wanted(patches.at(-1))), dir);
    } else if (what.how === 'larger' || what.how === 'thicker') {
      const patch = patches[what.index];
      const before = wanted(patch);
      if (what.how === 'larger') {
        // The smallest round patch around the old one and the dab.
        const far = dir.angleTo(patch.dir);
        const angle = Math.min(widest * DEG, (patch.angle + far + reach * DEG) / 2);
        const shift = Math.max(0, Math.min(far, angle - patch.angle));
        v.copy(dir).addScaledVector(patch.dir, -dir.dot(patch.dir)).normalize();
        place(patch, e2.copy(patch.dir).multiplyScalar(Math.cos(shift)).addScaledVector(v, Math.sin(shift)).normalize(), angle);
      } else patch.thick = Math.min(1, patch.thick + thicker);
      made = fill(what.index, Math.max(3, wanted(patch) - before), dir);
    }
    for (const lock of made) {
      lock.long = 0;
      lock.grows = { from: 0, to: sprouts, t: -rng() * late, seconds: lerp(...seconds, rng()) };
    }
    // (The one on the spot of the dab is the first.)
    if (made[0]) made[0].grows.t = 0;
    look();
    return what;
  }

  function place(patch, dir, angle) {
    patch.dir.copy(dir);
    patch.angle = angle;
    patch.middle.dir.copy(dir);
    updateAnchor(patch.middle);
  }

  const goalOf = ({ grows, long }) => grows?.to ?? long;
  const sum = (fn) => locks.reduce((all, lock) => all + fn(lock), 0);

  const it = {
    patches,
    locks,
    get version() {
      return version;
    },
    plan,
    sprout,
    /** The scissors close at `dir`: the locks there are shorter. → how much hair came off, 1: a whole patch of it */
    trim(dir, reach = CARE.scissors.reach) {
      const { leaves, least, strays } = CARE.scissors;
      let cut = 0;
      for (const lock of locks) {
        if (lock.dir.angleTo(dir) > reach * DEG || lock.long < least) continue;
        const was = lock.long;
        lock.grows = null;
        lock.long = Math.max(least, was * leaves);
        cut += (was - lock.long) / 6;
        if (lock.long === least && was > least && !lock.strayed && rng() < strays.share) stray(lock);
      }
      look();
      return cut;
    },
    /** The razor at `dir`: down to stubble, only there. → how much came off */
    shave(dir) {
      const { stubble, razor } = HAIR;
      let cut = 0;
      for (const lock of locks) {
        if (lock.long <= stubble || lock.dir.angleTo(dir) > razor.reach * DEG) continue;
        cut += (lock.long - stubble) / 6;
        lock.long = stubble;
        lock.grows = null;
      }
      if (cut) look();
      return cut;
    },
    /** Whether there is anything left that can grow with a press. */
    get isLongest() {
      return locks.every((lock) => goalOf(lock) >= HAIR.grow.longest - 1e-3);
    },
    /** All of it a step longer: it is to be seen. */
    growAll() {
      const { step, longest, seconds, late } = HAIR.grow;
      for (const lock of locks) lock.grows = { from: lock.long, to: Math.min(longest, goalOf(lock) + step), t: -rng() * late, seconds: lerp(...seconds, rng()) };
    },
    /** What is growing before one's eyes, `dt` s of it. */
    update(dt) {
      let any = false;
      for (const lock of locks) {
        const { grows } = lock;
        if (!grows) continue;
        any = true;
        grows.t += dt;
        const part = clamp(grows.t / grows.seconds);
        // It goes a little too far, and back.
        lock.long = lerp(grows.from, grows.to, ease(part) + 0.09 * Math.sin(Math.PI * part) * part);
        if (part < 1) continue;
        lock.long = grows.to;
        lock.grows = null;
      }
      if (any) look();
    },
    /** By itself, `dt` s: to the length it was born with, never past it. */
    grow(dt) {
      for (const lock of locks) if (!lock.grows && lock.long < 1) lock.long = Math.min(1, lock.long + dt / CARE.scissors.grows);
      look();
    },
    /** How long all of it is, 0..1 of what it was born with; and how long the longest is, more than 1 when it was grown. */
    get long() {
      return sum(({ long }) => Math.min(1, long)) / locks.length;
    },
    get longest() {
      return Math.max(...locks.map(({ long }) => long));
    },
    /** How many locks are not where they were at the start. */
    get strays() {
      return locks.filter(({ strayed }) => strayed).length;
    },
    /** The same for every lock at once, 0 … `longest`. */
    setAll(long, test = () => true) {
      for (const lock of locks) if (test(lock)) Object.assign(lock, { long: clamp(long, HAIR.stubble, HAIR.grow.longest), grows: null });
      look();
    },
    /** Which patch the skin at `dir` belongs to, or −1. */
    at(dir) {
      const own = BLOTCHES.findIndex((blotch) => dir.dot(blotch.dir) > Math.cos(blotch.angle));
      if (own >= 0) return own;
      return near(dir, Math.cos(HAIR.root * DEG))?.blotch ?? -1;
    },
    /** How much of the skin at `dir` is hair: 0 none, 1 stubble … 4 all of it; −1: no patch. */
    levelAt(dir) {
      let level = -1;
      BLOTCHES.forEach((blotch, i) => {
        if (dir.dot(blotch.dir) > Math.cos(blotch.angle)) level = Math.max(level, near(dir, -1, i).level);
      });
      return Math.max(level, near(dir, Math.cos(HAIR.root * DEG))?.level ?? -1);
    },
    /** The hair he was born with, as it was, where it was. */
    whole() {
      patches.length = BLOTCHES.length;
      locks.length = BORN;
      serial = 0;
      patches.forEach((patch, i) => {
        place(patch, BLOTCHES[i].dir, BLOTCHES[i].angle);
        patch.thick = thickness(BLOTCHES[i]);
      });
      for (const lock of locks) {
        Object.assign(lock, { long: 1, grows: null, strayed: false });
        plant(lock, lock.first);
      }
      version++;
      look();
    },
    get isWhole() {
      return locks.length === BORN && locks.every((lock) => lock.long === 1 && !lock.grows && !lock.strayed);
    },
    /** Of the locks he was born with, what is not as at the start: [which, long, x, y, z of where it is now]. */
    save: () => locks.slice(0, BORN).flatMap((lock, i) => (goalOf(lock) !== 1 || lock.strayed ? [[i, +goalOf(lock).toFixed(3), ...(lock.strayed ? lock.dir.toArray().map((n) => +n.toFixed(3)) : [])]] : [])),
    /** What the cream made: [{ is: which patch, at, size (degrees), length, thick, serial, locks: [[az, el, long, seed], …] }], or undefined. */
    savePatches() {
      const all = patches.flatMap((patch, index) => {
        const mine = extras(index);
        return mine.length ? [{ is: index, at: placeOf(patch.dir), size: +(patch.angle / DEG).toFixed(2), length: patch.length, thick: +patch.thick.toFixed(3), serial: patch.serial, locks: mine.map((lock) => [...placeOf(lock.dir), +goalOf(lock).toFixed(3), lock.seed]) }] : [];
      });
      return all.length ? all : undefined;
    },
    load(data, made) {
      it.whole();
      if (Array.isArray(data)) {
        for (const [i, long, ...at] of data) {
          if (!(i < BORN) || !locks[i] || !Number.isFinite(long)) continue;
          locks[i].long = clamp(long, HAIR.stubble, HAIR.grow.longest);
          if (at.length === 3 && at.every(Number.isFinite)) {
            plant(locks[i], v.fromArray(at).normalize());
            locks[i].strayed = true;
          }
        }
      }
      for (const { is, at, size, length, thick, serial: own, locks: some } of Array.isArray(made) ? made : []) {
        // (Which one it is: a born one, or the next of the others.)
        if (![is, size, length, thick, own, ...(at ?? [NaN])].every(Number.isFinite) || !Array.isArray(some) || is > patches.length || is >= HAIR.patches) continue;
        const dir = direction(...at, new THREE.Vector3());
        const angle = clamp(size, 4, HAIR.cream.widest) * DEG;
        if (is === patches.length) {
          patches.push({ dir: dir.clone(), angle, length: clamp(length, 0.5, 6), thick, serial: own, born: false, middle: makeAnchor(dir) });
          serial = Math.max(serial, own - 100);
        } else place(patches[is], dir, angle);
        patches[is].thick = clamp(thick);
        for (const [az, el, long, seed] of some) {
          if (![az, el, long, seed].every(Number.isFinite) || locks.length >= HAIR.locks) continue;
          const lock = grown(is, direction(az, el, new THREE.Vector3()), seed);
          lock.long = clamp(long, HAIR.stubble, HAIR.grow.longest);
          locks.push(lock);
        }
      }
      version++;
      look();
    },
    /**
     * Every patch as a part of the kind `hair` of docs/BODY.md: at: [azimuth, elevation] in degrees on the globe of his body, size: its radius, cm, length: of its hair
     * now, cm, thick: 0..1. (`comb` is in hairdo.js.)
     */
    told: () => patches.map((patch, i) => {
      const mine = locks.filter(({ blotch }) => blotch === i);
      return { at: placeOf(patch.dir), size: +(patch.angle * RADIUS).toFixed(2), length: +((patch.length * mine.reduce((all, lock) => all + goalOf(lock), 0)) / mine.length).toFixed(2), thick: +Math.min(1, patch.thick).toFixed(2) };
    }),
  };

  /** The lock nearest to `dir` that is nearer than `least` (a cosine): of those of the cream, or of the born ones of patch `born`. */
  function near(dir, least, born = null) {
    let found = null;
    for (const lock of locks) {
      if (born === null ? lock.seed === null : lock.seed !== null || lock.blotch !== born) continue;
      const cos = dir.dot(lock.first);
      if (cos > least) [found, least] = [lock, cos];
    }
    return found;
  }
  return it;
}
