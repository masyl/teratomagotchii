/**
 * "Mine": the user's own poses (captured with the camera, or any edited draft), kept in this
 * browser's localStorage. Each is a pose object in the pose-file format (pack 'mine'). When the app
 * has a pose-set API (`app.addPose(pose, { set: 'mine' })`), every pose is also added there, so
 * it shows in the pose grid; without it the list lives in the Capture panel, with JSON copy and
 * download. Nothing leaves the device.
 *
 *   const mine = customPoses(app);   // loads, registers with app.addPose, one per app
 *   mine.list                        // pose objects, oldest first
 *   mine.save(pose, { label })       // → the stored pose (a fresh 'mine-…' id)
 *   mine.update(id, pose, { label }) // → the stored pose, replaced in place (same id)
 *   mine.remove(id);  mine.onChange(fn) → off;  mine.toJSON(poses?)  // pretty, pose-file style
 *
 * A saved pose is in Mine only: what tied the pose it was made from to other sets (`sets`, its
 * pack's tag), its `motion` and a sign's `review` are left behind, on save and on load (so poses
 * stored before are healed).
 */
import { JOINTS, MARKERS } from '../rig/spec.js';
import { clampJoint } from './retarget.js';

export const MINE_SET = 'mine';
const STORAGE_KEY = 'bb-hands:mine';
const ID_PREFIX = 'mine-';
/** Keys of a pose file, in file order (docs/ARCHITECTURE.md, "Poses"). */
const POSE_KEYS = ['id', 'label', 'glyph', 'pack', 'tags', 'description', 'hotspot', 'facing', 'brief', 'root', 'joints'];
/** Keys of the source pose a Mine pose does not keep: its other sets, its motion, a sign's review, a runtime picture. */
const SOURCE_KEYS = ['sets', 'motion', 'review', 'thumbSrc'];
/** The pack words of docs/TAGS.md that only name a built-in set (lsq, cursor are other words too). */
const PACK_TAGS = new Set(['launch', 'emoji', 'cultural', 'asl-alphabet', 'asl-numbers', 'sign-words', MINE_SET]);

const stores = new WeakMap();

/** The app's "Mine" store (made once per app). */
export function customPoses(app) {
  let store = stores.get(app);
  if (!store) stores.set(app, (store = new CustomPoses(app)));
  return store;
}

class CustomPoses {
  constructor(app) {
    this.app = app;
    this.listeners = new Set();
    /** False when localStorage cannot be written (private mode, quota): poses last for this visit. */
    this.persistent = true;
    const stored = readStorage();
    this.list = stored.map(sanitize).filter(Boolean);
    // Poses saved before Mine dropped their source's sets: store them healed.
    if (stored.some(carriesSource)) this._write();
    for (const pose of this.list) this._register(pose);
  }

  /** True when the app shows "Mine" poses itself (its pose-set API exists). */
  get registered() {
    return typeof this.app.addPose === 'function';
  }

  /** Store a copy of `pose` under a new id, with `label`. Returns the stored pose. */
  save(pose, { label } = {}) {
    const name = cleanLabel(label ?? pose.label);
    const stored = this._stored(pose, this._freeId(name), name);
    this.list.push(stored);
    this._commit(stored);
    return stored;
  }

  /**
   * Replace the Mine pose `id` with a copy of `pose` (renamed to `label` if given and not blank),
   * keeping its id and place in the list; app.addPose then replaces the shown pose too. A missing
   * id saves anew.
   */
  update(id, pose, { label } = {}) {
    const at = this.list.findIndex((p) => p.id === id);
    if (at < 0) return this.save(pose, { label });
    const name = String(label ?? '').trim() ? label : this.list[at].label;
    const stored = this._stored(pose, id, cleanLabel(name));
    this.list[at] = stored;
    this._commit(stored);
    return stored;
  }

  remove(id) {
    const i = this.list.findIndex((p) => p.id === id);
    if (i < 0) return;
    this.list.splice(i, 1);
    this._write();
    this.app.removePose?.(id, { set: MINE_SET });
    this._emit();
  }

  get(id) {
    return this.list.find((p) => p.id === id) ?? null;
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Pose-file JSON: one pose as an object, several as an array; number arrays on one line. */
  toJSON(poses = this.list) {
    const value = Array.isArray(poses) ? poses.map(fileOrder) : fileOrder(poses);
    return `${stringify(value)}\n`;
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  /** `pose` as Mine stores it under `id` and `label`. */
  _stored(pose, id, label) {
    return sanitize({
      ...pose,
      id,
      label,
      pack: MINE_SET,
      description: typeof pose.description === 'string' ? pose.description : '',
    });
  }

  /** Write, show in the pose sets, tell the listeners. */
  _commit(pose) {
    this._write();
    this._register(pose);
    this._emit();
  }

  _register(pose) {
    try {
      this.app.addPose?.(pose, { set: MINE_SET });
    } catch (error) {
      console.warn(`Mine: could not add "${pose.id}" to the pose sets`, error);
    }
  }

  _freeId(label) {
    const slug =
      label
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32) || 'pose';
    const taken = new Set([...this.list.map((p) => p.id), ...(this.app.poses ?? []).map((p) => p.id)]);
    let id = `${ID_PREFIX}${slug}`;
    for (let n = 2; taken.has(id); n++) id = `${ID_PREFIX}${slug}-${n}`;
    return id;
  }

  _write() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, poses: this.list }));
      this.persistent = true;
    } catch {
      this.persistent = false;
    }
  }

  _emit() {
    for (const fn of [...this.listeners]) fn(this.list);
  }
}

function readStorage() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return Array.isArray(data?.poses) ? data.poses : [];
  } catch {
    return [];
  }
}

const finite = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** A pose's name as Mine keeps it: trimmed, at most 60 characters, never empty. */
const cleanLabel = (label) => String(label ?? '').trim().slice(0, 60) || 'My pose';

/** The pose's tags without the pack words of the sets it is no longer in. */
const ownTags = (tags) => (Array.isArray(tags) ? tags.filter((t) => typeof t === 'string' && !PACK_TAGS.has(t)) : []);

/** True for a stored pose that still carries something of its source (stored before the heal). */
const carriesSource = (pose) => !!pose && typeof pose === 'object' && (SOURCE_KEYS.some((key) => key in pose) || ownTags(pose.tags).length !== (pose.tags?.length ?? 0));

/**
 * A stored pose made safe to apply and kept to Mine: known joints only, within their limits, a
 * real hotspot, pack 'mine' and no `sets` (so it is listed in Mine only), no motion, review or picture.
 */
function sanitize(pose) {
  if (!pose || typeof pose !== 'object' || typeof pose.id !== 'string') return null;
  const joints = {};
  for (const name of JOINTS) {
    const a = pose.joints?.[name];
    if (!Array.isArray(a)) continue;
    const angles = clampJoint(name, [0, 1, 2].map((k) => finite(a[k])));
    if (angles.some((v) => v !== 0)) joints[name] = angles;
  }
  const root = [0, 1, 2].map((k) => finite(pose.root?.[k]));
  const own = { ...pose };
  for (const key of SOURCE_KEYS) delete own[key];
  return {
    ...own,
    label: typeof pose.label === 'string' ? pose.label : pose.id,
    pack: MINE_SET,
    tags: ownTags(pose.tags),
    hotspot: MARKERS[pose.hotspot] ? pose.hotspot : 'index_tip',
    root,
    joints,
  };
}

/** The pose's keys in pose-file order, extra keys before root and joints (as PoseEditor writes them). */
function fileOrder(pose) {
  const out = {};
  for (const key of POSE_KEYS.slice(0, -2)) if (pose[key] !== undefined) out[key] = pose[key];
  for (const [key, value] of Object.entries(pose)) if (!POSE_KEYS.includes(key)) out[key] = value;
  out.root = pose.root;
  out.joints = pose.joints;
  return out;
}

/** Pretty JSON with number arrays on one line, like the pose files. */
function stringify(value, indent = '') {
  if (Array.isArray(value) && value.every((v) => typeof v !== 'object' || v === null)) {
    return `[${value.map((v) => JSON.stringify(v) ?? 'null').join(', ')}]`;
  }
  const inner = `${indent}  `;
  if (Array.isArray(value)) return value.length ? `[\n${value.map((v) => `${inner}${stringify(v, inner)}`).join(',\n')}\n${indent}]` : '[]';
  if (value && typeof value === 'object') {
    const items = Object.entries(value)
      .filter(([, v]) => v !== undefined && typeof v !== 'function')
      .map(([k, v]) => `${inner}${JSON.stringify(k)}: ${stringify(v, inner)}`);
    return items.length ? `{\n${items.join(',\n')}\n${indent}}` : '{}';
  }
  return JSON.stringify(value) ?? 'null';
}
