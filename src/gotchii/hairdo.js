import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { CARE } from './careConfig.js';

/**
 * The style of Gotchii's hair (ARCHITECTURE §9.11): what the comb set in each blotch, how much of it is left, and where that puts a lock.
 * hair.js asks it for every lock. The numbers are in careConfig.js, `hair`.
 */
export const STYLES = ['part', 'spike', 'flat'];

/** `blotches`: the patches of patches.js, live: the cream adds some, and a reset takes those away. */
export function createHairdo(blotches) {
  /** Per blotch: its style, or null; `set` 0..1, how much of it; `firm`: combed damp, it holds longer. */
  const bare = () => ({ style: null, set: 0, firm: false });
  const all = blotches.map(bare);
  /** As many as there are patches now. */
  const states = () => {
    while (all.length < blotches.length) all.push(bare());
    all.length = blotches.length;
    return all;
  };
  /** Which way across a patch its parting goes. */
  const across = ({ dir }, target) => {
    // The parting runs from the front to the back over his head, and up and down at his sides.
    const side = target.set(1, 0, 0).addScaledVector(dir, -dir.x);
    return side.lengthSq() > 0.3 ? side.normalize() : side.set(0, 0, 1).addScaledVector(dir, -dir.z).normalize();
  };
  const side = new THREE.Vector3();
  const way = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const tip = new THREE.Vector3();

  /** The blotch under a direction, or the nearest one. */
  const at = (dir) => blotches.reduce((best, blotch, i) => (dir.angleTo(blotch.dir) - blotch.angle < dir.angleTo(blotches[best].dir) - blotches[best].angle ? i : best), 0);

  /** `length` along his skin from `root` toward `way`, `lift` cm over it. */
  const along = (target, root, length, lift) => target.copy(root).addScaledVector(way, length).setLength(root.length() + lift);

  const hairdo = {
    get state() {
      return states();
    },
    /** The style of patch `i`. */
    of: (i) => states()[i],
    /** → `target`: the way in which a flat or a parted lock lies, before it lies along his skin. */
    wayOf({ blotch, dir }, target) {
      const patch = blotches[blotch];
      const { style } = states()[blotch];
      across(patch, side);
      target.copy(side);
      if (style === 'part') return target.multiplyScalar(dir.dot(side) - patch.dir.dot(side) >= 0 ? 1 : -1);
      // At his sides flat hair hangs, on his head it goes over to one side.
      if (patch.dir.y < 0.8) return target.set(0, -1, 0.35);
      return target.multiplyScalar(-1).setZ(target.z + 0.35);
    },
    at,
    /** The comb goes through: another style first gives way. */
    comb(dir, style, amount, firm) {
      const it = states()[at(dir)];
      if (it.style !== style) {
        it.set -= amount;
        if (it.set > 0) return;
        Object.assign(it, { style, set: -it.set });
      } else it.set += amount;
      it.set = clamp(it.set);
      it.firm = firm;
    },
    /** The brush, or water, or tangles: the style of one blotch goes, or of all of them. */
    loosen(amount, dir = null) {
      (dir ? [states()[at(dir)]] : states()).forEach((it) => {
        it.set = Math.max(0, it.set - amount);
        if (!it.set) Object.assign(it, bare());
      });
    },
    /** What `dt` seconds do to it. */
    age(dt, { tangle, wet }) {
      const { holds, firm, soaked, tangled } = CARE.hair;
      states().forEach((it) => {
        if (!it.style) return;
        it.set -= dt * (1 / (it.firm ? firm : holds) + (wet > CARE.wet.eases.to ? 1 / soaked : 0) + (tangle > CARE.hair.snags ? 1 / tangled : 0));
        if (it.set <= 0) Object.assign(it, bare());
      });
    },
    /** A hat on it: what is on the top of his head goes flat, as far as hat hair goes. */
    press(dt) {
      const { hat } = CARE.hair;
      states().forEach((it, i) => {
        if (blotches[i].dir.y < 0.8) return;
        if (it.style && it.style !== 'flat') hairdo.comb(blotches[i].dir, 'flat', hat.rate * dt, false);
        else if (it.set < hat.most) Object.assign(it, { style: 'flat', set: Math.min(hat.most, it.set + hat.rate * dt), firm: false });
      });
    },
    /** A combed patch as docs/BODY.md tells it: `comb`, the degrees from its own up, counterclockwise as one looks at him, with what it comes of; nothing for one that is not. */
    told(i) {
      const { style, set } = states()[i];
      if (!style) return {};
      if (style === 'spike') return { comb: 0, style, set: +set.toFixed(3) };
      const { dir } = blotches[i];
      hairdo.wayOf({ blotch: i, dir }, way);
      const right = mid.set(0, 1, 0).cross(dir).normalize();
      const up = tip.copy(dir).cross(right);
      return { comb: Math.round(THREE.MathUtils.radToDeg(Math.atan2(-way.dot(right), way.dot(up)))), style, set: +set.toFixed(3) };
    },
    /** Patch `i` is about to go (patches.js): so does its style. */
    drop: (i) => void states().splice(i, 1),
    clear: () => states().forEach((it) => Object.assign(it, bare())),
    save: () => (states().some(({ style }) => style) ? states().map(({ style, set, firm }) => (style ? [style, +set.toFixed(3), firm ? 1 : 0] : 0)) : undefined),
    load(data) {
      hairdo.clear();
      if (!Array.isArray(data)) return;
      states().forEach((it, i) => {
        const [style, set, firm] = Array.isArray(data[i]) ? data[i] : [];
        if (STYLES.includes(style) && Number.isFinite(set)) Object.assign(it, { style, set: clamp(set), firm: !!firm });
      });
    },

    /** Moves the middle and the tip of a lock to where the style has them. `centre`: the middle of its blotch now, `reach`: its length. */
    arrange(lock, reach, centre, midAt, tipAt) {
      const { style, set } = states()[lock.blotch];
      if (!style) return;
      const { position: root, normal } = lock.anchor;
      if (style === 'spike') {
        // Straight up, a few locks to a spike.
        mid.copy(root).addScaledVector(normal, reach * 0.75);
        tip.copy(centre).lerp(root, 0.45).addScaledVector(normal, reach * 1.55);
      } else {
        hairdo.wayOf(lock, way);
        way.addScaledVector(normal, -way.dot(normal)).normalize();
        const lift = style === 'part' ? 0.55 : 0.12;
        along(mid, root, reach * 0.6, lift + 0.25);
        along(tip, root, reach * (style === 'part' ? 1.35 : 1.25), lift * 0.4);
      }
      const share = clamp(set) ** 0.7;
      midAt.lerp(mid, share);
      tipAt.lerp(tip, lerp(0, 1, share));
    },
  };
  return hairdo;
}
