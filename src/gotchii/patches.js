import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';
import { CARE } from './careConfig.js';
import { EYES, MOUTH } from './face.js';
import { placeOfBorn } from '../game/hair.js';
import { BORN as FIRST, HAIR } from './hairConfig.js';
import { RADIUS, direction, makeAnchor, updateAnchor } from './shape.js';

/**
 * The patches of Gotchii's hair (ARCHITECTURE §9.11, §9.12): where they are, which locks stand in them and how long each is. The first three he is born with; the
 * hair cream makes others, or makes one larger or thicker; the hair removal cream makes spots bald, where none has its root ever again. A patch is told as docs/BODY.md tells a part of the kind `hair` (`told()`).
 * hair.js draws them. They are the game's, `state.hair` (src/game/hair.js): from it they are taken (`load`), and what a tool did to them goes back to it (`list`; groom.js).
 */

const DEG = Math.PI / 180;
/** The three he is born with. Their locks are made by one row of random numbers, in this order: no number may be asked in between. */
export const BLOTCHES = FIRST.map(({ at, angle, locks, length }) => ({ dir: direction(...at), angle: angle * DEG, locks, length }));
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
  /** { dir, angle }: here nothing grows. */
  const bald = [];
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
      /** Off for good: of those he was born with. (Those of the cream are taken out of the list.) */
      gone: false,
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
    // Not where he is bald: elsewhere, or it stays.
    for (let i = 0; i < TRIES; i++) {
      const out = angle + lerp(from, to, rng()) * DEG;
      e1.copy(centre).multiplyScalar(Math.cos(out)).addScaledVector(v, Math.sin(out)).normalize();
      if (isBald(e1, HAIR.remover.clear)) continue;
      plant(lock, e1);
      lock.strayed = true;
      return;
    }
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

  // ─── Bald for good ───

  /** Whether `dir` is in a bald spot, or within `more` degrees of one. */
  const isBald = (dir, more = 0) => bald.some((spot) => dir.angleTo(spot.dir) < spot.angle + more * DEG);

  /** Whether the `others` have all of a spot between them: then it needs no place of its own. */
  function covered({ dir, angle }, others) {
    const has = (at) => others.some((spot) => at.angleTo(spot.dir) < spot.angle - 0.4 * DEG);
    if (!has(dir)) return false;
    const a = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) > 0.98 ? v.set(1, 0, 0) : DOWN).normalize();
    const b = new THREE.Vector3().crossVectors(dir, a);
    for (const [share, count] of [[0.35, 6], [0.7, 12], [1, 24]]) {
      for (let i = 0; i < count; i++) {
        const turn = (i / count) * Math.PI * 2;
        if (!has(e1.copy(dir).multiplyScalar(Math.cos(angle * share)).addScaledVector(a, Math.cos(turn) * Math.sin(angle * share)).addScaledVector(b, Math.sin(turn) * Math.sin(angle * share)))) return false;
      }
    }
    return true;
  }

  /** One more spot, in as few of them as it takes. */
  function addBald(dir, size) {
    // (As it is saved, so that it is the same after a reload.)
    const spot = { dir: direction(...placeOf(dir), new THREE.Vector3()), angle: size * DEG };
    if (covered(spot, bald)) return;
    bald.push(spot);
    for (let i = bald.length - 2; i >= 0; i--) if (covered(bald[i], bald.filter((_, k) => k !== i))) bald.splice(i, 1);
    while (bald.length > HAIR.remover.most) {
      // The two nearest become the smallest one around both.
      let [one, two, least] = [0, 1, Infinity];
      for (let i = 0; i < bald.length; i++) for (let k = i + 1; k < bald.length; k++) {
        const far = bald[i].dir.angleTo(bald[k].dir) + bald[i].angle + bald[k].angle;
        if (far < least) [one, two, least] = [i, k, far];
      }
      const [b] = bald.splice(two, 1);
      const [a] = bald.splice(one, 1);
      bald.push({ dir: direction(...placeOf(v.copy(a.dir).add(b.dir).normalize()), new THREE.Vector3()), angle: (Math.ceil((least / 2 / DEG) * 10 + 1) / 10) * DEG });
    }
  }

  /** Nothing has its root in a bald spot, or within `edge` degrees of one → those that had, and are gone now. */
  function clearBald(edge = HAIR.remover.edge) {
    const off = locks.filter((lock) => !lock.gone && isBald(lock.dir, edge));
    for (const lock of off) {
      if (lock.seed === null) Object.assign(lock, { gone: true, long: 0, grows: null });
      else locks.splice(locks.indexOf(lock), 1);
    }
    for (let i = patches.length - 1; i >= 0; i--) {
      if (extras(i).length) continue;
      if (patches[i].born) {
        place(patches[i], BLOTCHES[i].dir, BLOTCHES[i].angle);
        patches[i].thick = thickness(BLOTCHES[i]);
      } else drop(i);
    }
    version++;
    look();
    it.changed?.();
    return off;
  }

  /** A patch of the cream with nothing left in it: the later ones move up. */
  function drop(index) {
    it.dropped?.(index);
    patches.splice(index, 1);
    for (const lock of locks) {
      if (lock.blotch < index) continue;
      lock.blotch--;
      lock.clump = `${lock.blotch}+${lock.clump.split('+')[1]}`;
    }
  }

  // ─── The cream ───

  /** Whether a lock may have its root there: not on an eye, not on the mouth, not where he is bald. */
  const isFree = (dir) => EYES.every((eye) => dir.angleTo(eye.dir) > eye.radius / RADIUS + HAIR.clear.eyes * DEG) && dir.angleTo(MOUTH) > MOUTH_SIZE / RADIUS + HAIR.clear.mouth * DEG && !isBald(dir, HAIR.remover.clear);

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
    const from = extras(index).reduce((next, { seed }) => Math.max(next, (seed % 1000) + 1), 0);
    const own = mulberry32(patch.serial * 7919 + from * 31 + 5);
    const a = e1.crossVectors(patch.dir, Math.abs(patch.dir.y) > 0.98 ? v.set(1, 0, 0) : DOWN).normalize().clone();
    const b = new THREE.Vector3().crossVectors(patch.dir, a);
    const near = locks.filter((lock) => !lock.gone && lock.anchor.dir.angleTo(patch.dir) < patch.angle + 0.2).map(({ dir }) => dir);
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

  /** The face, where no cream goes: 'eyes' | 'mouth' | null. */
  const faceAt = (dir) => (EYES.some((eye) => dir.angleTo(eye.dir) < eye.radius / RADIUS) ? 'eyes' : dir.angleTo(MOUTH) < MOUTH_SIZE / RADIUS ? 'mouth' : null);

  /** What a dab at `dir` would do: { how: 'new' | 'larger' | 'thicker' | 'eyes' | 'mouth' | 'bald' | 'full' | 'thick', index }; the last five: nothing. */
  function plan(dir) {
    const { reach, widest } = HAIR.cream;
    const face = faceAt(dir);
    if (face) return { how: face };
    if (isBald(dir)) return { how: 'bald' };
    let index = -1;
    let least = reach * DEG;
    patches.forEach((patch, i) => {
      if (!locks.some(({ blotch, gone }) => blotch === i && !gone)) return;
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
      // Between bald spots there may be no place for a single one.
      if (!made.length) {
        drop(what.index);
        return { how: 'bald' };
      }
    } else if (what.how === 'larger' || what.how === 'thicker') {
      const patch = patches[what.index];
      const before = wanted(patch);
      const was = { dir: patch.dir.clone(), angle: patch.angle, thick: patch.thick };
      if (what.how === 'larger') {
        // The smallest round patch around the old one and the dab.
        const far = dir.angleTo(patch.dir);
        const angle = Math.min(widest * DEG, (patch.angle + far + reach * DEG) / 2);
        const shift = Math.max(0, Math.min(far, angle - patch.angle));
        v.copy(dir).addScaledVector(patch.dir, -dir.dot(patch.dir)).normalize();
        place(patch, e2.copy(patch.dir).multiplyScalar(Math.cos(shift)).addScaledVector(v, Math.sin(shift)).normalize(), angle);
      } else patch.thick = Math.min(1, patch.thick + thicker);
      made = fill(what.index, Math.max(3, wanted(patch) - before), dir);
      if (!made.length) {
        place(patch, was.dir, was.angle);
        patch.thick = was.thick;
        return { how: 'bald' };
      }
    }
    for (const lock of made) {
      lock.long = 0;
      lock.grows = { from: 0, to: sprouts, t: -rng() * late, seconds: lerp(...seconds, rng()) };
    }
    // (The one on the spot of the dab is the first.)
    if (made[0]) made[0].grows.t = 0;
    look();
    it.changed?.();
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
    faceAt,
    /** The hair removal cream has sunk in at `dir` (`size`, degrees): nothing grows there any more → the locks that came off. */
    bare(dir, size = HAIR.remover.size) {
      addBald(dir, size);
      return clearBald();
    },
    isBald,
    /** The bald spots: [{ at: [az, el], size (degrees) }]. */
    get bald() {
      return bald.map(({ dir, angle }) => ({ at: placeOf(dir), size: +(angle / DEG).toFixed(1) }));
    },
    /** Whether there is no hair on him at all. */
    get none() {
      return locks.every(({ gone }) => gone);
    },
    /** Called with a patch that goes, before it does (hair.js); and when a tool did something to it (groom.js). */
    dropped: null,
    changed: null,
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
      if (cut) it.changed?.();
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
      if (cut) (look(), it.changed?.());
      return cut;
    },
    /** Whether there is anything left that can grow with a press. */
    get isLongest() {
      return locks.every((lock) => lock.gone || goalOf(lock) >= HAIR.grow.longest - 1e-3);
    },
    /** All of it a step longer: it is to be seen. */
    growAll() {
      const { step, longest, seconds, late } = HAIR.grow;
      for (const lock of locks) if (!lock.gone) lock.grows = { from: lock.long, to: Math.min(longest, goalOf(lock) + step), t: -rng() * late, seconds: lerp(...seconds, rng()) };
      it.changed?.();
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
    /** So many seconds of the game at once (the debug panel): to the length it was born with, never past it. */
    grow(dt) {
      for (const lock of locks) if (!lock.gone && !lock.grows && lock.long < 1) lock.long = Math.min(1, lock.long + dt / CARE.scissors.grows);
      look();
      it.changed?.();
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
      for (const lock of locks) if (!lock.gone && test(lock)) Object.assign(lock, { long: clamp(long, HAIR.stubble, HAIR.grow.longest), grows: null });
      look();
      it.changed?.();
    },
    /** Which patch the skin at `dir` belongs to, or −1. */
    at(dir) {
      if (isBald(dir)) return -1;
      const own = BLOTCHES.findIndex((blotch) => dir.dot(blotch.dir) > Math.cos(blotch.angle));
      if (own >= 0) return own;
      return near(dir, Math.cos(HAIR.root * DEG))?.blotch ?? -1;
    },
    /** How much of the skin at `dir` is hair: 0 none, 1 stubble … 4 all of it; −1: no patch. */
    levelAt(dir) {
      if (isBald(dir)) return -1;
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
      bald.length = 0;
      serial = 0;
      patches.forEach((patch, i) => {
        place(patch, BLOTCHES[i].dir, BLOTCHES[i].angle);
        patch.thick = thickness(BLOTCHES[i]);
      });
      for (const lock of locks) {
        Object.assign(lock, { long: 1, grows: null, strayed: false, gone: false });
        plant(lock, lock.first);
      }
      version++;
      look();
      it.changed?.();
    },
    get isWhole() {
      return locks.length === BORN && !bald.length && locks.every((lock) => lock.long === 1 && !lock.grows && !lock.strayed);
    },
    /** As `state.hair` has them, without what the comb made of them: [{ id, at, size (cm), length, thick, locks: [[az, el, long, name], …] }]. A lock that he was born with is called b<n>, one of the cream by its number. */
    list: () => patches.map((patch, index) => ({
      id: patch.born ? `p${index}` : `c${patch.serial}`, at: placeOf(patch.dir), size: patch.angle * RADIUS, length: patch.length, thick: patch.thick,
      locks: locks.flatMap((lock, i) => (lock.blotch !== index || lock.gone ? [] : [[...(lock.seed === null && !lock.strayed ? placeOfBorn(i) : placeOf(lock.dir)), goalOf(lock), lock.seed ?? `b${i}`]])),
    })),
    /** From `state.hair`. isSlow: what is longer than it was grows there before one's eyes. */
    load({ patches: given, bald: spots }, { isSlow = false } = {}) {
      const nameOf = (lock, i) => lock.seed ?? `b${i}`;
      const before = new Map(isSlow ? locks.map((lock, i) => [nameOf(lock, i), lock.long]) : []);
      it.whole();
      for (const lock of locks) Object.assign(lock, { gone: true, long: 0 });
      for (const { id, at, size, length, thick, locks: some } of given) {
        const index = id[0] === 'p' ? Number(id.slice(1)) : patches.length;
        const dir = direction(...at, new THREE.Vector3());
        const angle = size / RADIUS;
        if (index === patches.length) {
          const own = Number(id.slice(1));
          patches.push({ dir: dir.clone(), angle, length, thick, serial: own, born: false, middle: makeAnchor(dir) });
          serial = Math.max(serial, own - 100);
        } else if (some.some(([, , , name]) => typeof name === 'number')) {
          place(patches[index], dir, angle);
          patches[index].thick = thick;
        }
        for (const [az, el, long, name] of some) {
          let lock = null;
          if (typeof name === 'string') {
            const i = Number(name.slice(1));
            lock = locks[i];
            lock.gone = false;
            const [a, e] = placeOfBorn(i);
            if (a !== az || e !== el) {
              plant(lock, direction(az, el, v));
              lock.strayed = true;
            }
          } else {
            if (locks.length >= HAIR.locks) continue;
            lock = grown(index, direction(az, el, new THREE.Vector3()), name);
            locks.push(lock);
          }
          lock.long = long;
        }
      }
      for (const { at, size } of spots) bald.push({ dir: direction(...at, new THREE.Vector3()), angle: size / RADIUS });
      // (Without the edge: what stood beside a spot still does, rounded as it is.)
      if (bald.length) clearBald(0);
      if (isSlow) locks.forEach((lock, i) => {
        const was = before.get(nameOf(lock, i)) ?? 0;
        if (lock.gone || lock.long - was < 0.002) return;
        lock.grows = { from: was, to: lock.long, t: 0, seconds: was ? 0.4 : 0.9 };
        lock.long = was;
      });
      version++;
      look();
    },
    /**
     * Every patch as a part of the kind `hair` of docs/BODY.md: at: [azimuth, elevation] in degrees on the globe of his body, size: its radius, cm, length: of its hair
     * now, cm, thick: 0..1, and `bald`: the spots in it that are bare for good, [{ at, size (cm) }], if there are any. One with no hair left is null. (`comb` is in hairdo.js.)
     */
    told: () => patches.map((patch, i) => {
      const mine = locks.filter(({ blotch, gone }) => blotch === i && !gone);
      if (!mine.length) return null;
      const bare = bald.filter((spot) => spot.dir.angleTo(patch.dir) < spot.angle + patch.angle).map(({ dir, angle }) => ({ at: placeOf(dir), size: +(angle * RADIUS).toFixed(2) }));
      return { at: placeOf(patch.dir), size: +(patch.angle * RADIUS).toFixed(2), length: +((patch.length * mine.reduce((all, lock) => all + goalOf(lock), 0)) / mine.length).toFixed(2), thick: +Math.min(1, patch.thick).toFixed(2), ...(bare.length && { bald: bare }) };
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
