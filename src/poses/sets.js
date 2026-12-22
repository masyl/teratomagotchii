import { PACKS, POSES, registerPose, unregisterPose } from './index.js';

/** The pack a pose belongs to (launch when it names none): the set it is listed in first. */
export const packOf = (pose) => pose.pack ?? 'launch';

/** Every set a pose is in: its pack, then its extra `sets` (no repeats). */
export const setsOf = (pose) => [...new Set([packOf(pose), ...(pose.sets ?? [])])];

/** Label of a pack missing from PACKS: 'sign-words' → 'Sign words'. */
const titleOf = (id) => {
  const words = String(id).replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Sort `poses` in place: those `order` names first, in its order; the rest after, as they were. */
const sortBy = (poses, order) => {
  const rank = (pose) => {
    const i = order.indexOf(pose.id);
    return i < 0 ? order.length : i;
  };
  return poses.sort((a, b) => rank(a) - rank(b)); // stable
};

/**
 * The pose sets: one per pack in PACKS order, then any other pack in order of appearance. Each is
 * { id, label, description, poses }, its poses in `poses` order, or first in its pack's `order`
 * (Counting: by number); sets without poses are left out.
 */
export function poseSets(poses = POSES, packs = PACKS) {
  const sets = new Map(packs.map(({ order, ...pack }) => [pack.id, { ...pack, poses: [] }]));
  for (const pose of poses) {
    for (const id of setsOf(pose)) {
      if (!sets.has(id)) sets.set(id, { id, label: titleOf(id), poses: [] });
      sets.get(id).poses.push(pose);
    }
  }
  for (const { id, order } of packs) if (order) sortBy(sets.get(id).poses, order);
  return [...sets.values()].filter((set) => set.poses.length > 0);
}

/**
 * The poses as sets, with runtime additions (app.poseSets, app.addPose, app.removePose).
 * `onChange({ sets, added, removed })` runs after each change; main.js emits it as 'poses'.
 */
export class PoseLibrary {
  constructor({ poses = POSES, onChange = null } = {}) {
    this.poses = poses;
    this.onChange = onChange;
    this._sets = null;
  }

  /** The sets (computed once per change). */
  get sets() {
    return (this._sets ??= poseSets(this.poses));
  }

  /**
   * Add `pose` (a copy) to set `set` (its pack: by default the pose's own, else 'mine'), or replace
   * the runtime pose with its id. Missing fields get defaults: bind root and joints, the index
   * fingertip as hotspot, the id as label. Throws for a built-in id. Returns the pose as added.
   */
  add(pose, { set } = {}) {
    if (!pose || typeof pose.id !== 'string' || !pose.id) throw new Error('addPose: a pose needs a string id');
    const added = registerPose({
      label: pose.id,
      hotspot: 'index_tip',
      root: [0, 0, 0],
      joints: {},
      ...pose,
      pack: set ?? pose.pack ?? 'mine',
    });
    this._changed({ added });
    return added;
  }

  /** Remove a pose added at runtime; false (and nothing changes) for a built-in or unknown id. */
  remove(id) {
    const removed = this.poses.find((p) => p.id === id);
    if (!unregisterPose(id)) return false;
    this._changed({ removed });
    return true;
  }

  /**
   * The pose to show instead of `id` once it is gone: its next neighbour in its own set (the
   * previous one at the end), else null.
   */
  neighbour(id) {
    const pose = this.poses.find((p) => p.id === id);
    const set = pose && this.sets.find((s) => s.id === packOf(pose));
    if (!set) return null;
    const at = set.poses.indexOf(pose);
    return set.poses[at + 1] ?? set.poses[at - 1] ?? null;
  }

  _changed(detail) {
    this._sets = null;
    this.onChange?.({ sets: this.sets, ...detail });
  }
}
