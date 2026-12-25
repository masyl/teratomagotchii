import { contactOf, SPOTS } from './contact.js';
import { carryLiving } from './parts/living.js';

/**
 * He becomes another shape of the same triangles while one looks (docs/BODY.md part 3.7): what is drawn of him follows, in the next picture; it is not made again.
 *
 * followKinds({ kinds, makers, from, at, swap }) → the kinds as they are now, or null: other parts of him live there, and all of it has to be made.
 * from: the body until now; isStill: it has the same skin, and only how something on it looks is another; at: what a maker is given (part 8.2), with the new one. Which kind has no `follow`, or says false, is made again, with the old one as `was`; swap(old, made) puts it in its place.
 */
export function followKinds({ kinds, makers, from, isStill, at, swap }) {
  if (from.inside !== at.body.inside || !carryLiving(at.shared, from, at.body)) return null;
  return kinds.map((kind, i) => {
    if (kind.follow && kind.follow(at, isStill) !== false) return kind;
    const made = makers[i]({ ...at, was: kind });
    swap(kind, made);
    return made;
  });
}

/** Seconds in which what he keeps from the ground goes over into that of his new shape. */
const SOFTLY = 0.35;
/** What is under him, softly: → { to(contact, isHurried), step(seconds) → what it is now, or null when nothing changed }; contact: as contactOf() gives it. */
export function createSoftContact() {
  let [now, was, next, done] = [null, null, null, 1];
  /** What `one` says at the spots of `other`; past its edge nothing is kept. */
  const laid = (one, other) => Float32Array.from({ length: SPOTS * SPOTS }, (_, i) => {
    const [x, z] = [i % SPOTS, Math.floor(i / SPOTS)].map((k, a) => Math.floor((other.from[a] + ((k + 0.5) / SPOTS) * other.wide - one.from[a]) / (one.wide / SPOTS)));
    return x < 0 || z < 0 || x >= SPOTS || z >= SPOTS ? 255 : one.data[z * SPOTS + x];
  });
  return {
    of: (mesh, box) => (now = mesh.contact ?? contactOf(mesh.position, box)),
    to(contact, isHurried) {
      [next, was, done] = [contact, laid(now, contact), isHurried ? 1 : 0];
      now = { ...next, data: Uint8Array.from(was) };
    },
    step(seconds) {
      if (!next) return null;
      done = Math.min(1, done + seconds / SOFTLY);
      for (let i = 0; i < was.length; i++) now.data[i] = was[i] + (next.data[i] - was[i]) * done;
      if (done === 1) next = null;
      return now;
    },
  };
}
