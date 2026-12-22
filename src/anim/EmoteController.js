import * as THREE from 'three';
import { FINGERS, JOINTS, MARKERS } from '../rig/spec.js';
import { anglesToQuaternion, facingToQuaternion } from '../rig/skeleton.js';
import { EMOTES } from '../emotes/index.js';
import { easing } from './easing.js';
import { InkBatch } from './ink.js';
import { OVERLAYS, addOverlayNormal } from './emoteOverlays.js';
import { DeltaFrame, JOINT_INDEX } from './deltaFrame.js';

/*
 * Emotes: short additive clips played over the live base pose (docs/research/improvements/03).
 *
 * A clip (src/emotes/*.js) is data: sparse keys over a few channels, each key easing INTO its value.
 *   set     weight 0–1 of the clip's absolute handshape/facing (`set: { joints | pose, facing }`)
 *   joints  [Δflex, Δspread, Δtwist] per joint or group (fingers.mcp, fingers.*, thumb.*, index.*…)
 *   wrist   [flex, spread, twist] of a virtual wrist joint (hand frame, same convention as fingers)
 *   rotate  [pitch, yaw, roll] about the clip's pivot, stage frame (roll + = counter-clockwise)
 *   swing   [pitch, yaw, roll] about the wrist, stage frame, after `rotate` (a hand dangling)
 *   offset  [x, y, z] in u, stage frame
 *   hot     weight of the clip's hotspot target (defaults to `set`)
 * Every channel is 0 at t = 0 and at t = duration (implicit keys), so a clip returns exactly to the
 * base; MotionLayers then writes the base back bit for bit.
 *
 * Interrupts (another emote, a pose change, stop()) fade the running clip's weight out with a
 * smootherstep over FADE seconds while its clock keeps running: position and velocity stay
 * continuous and the base underneath may change meanwhile. `set` blends from what the clips before
 * it drew (handshape, facing and their offsets), not from the base, so a clip replayed over its
 * fading self (a double tap) never sets the handshape and facing twice. Reduced motion
 * (settings.animate off) cuts to the clip's poster frame with its ink drawn complete, holds, and
 * cuts back.
 *
 * Framing: the base layout centres the pose; a clip with `recenter` measures its key moments at
 * play (rigid skeleton probes, no skinning) and blends the offset that frames them in with `set`.
 * With `coverage` (what covers the main view: small views, pose details) that offset is then
 * nudged so the whole clip, hand and ink, plays in the free part of the view (`fit: false`: never;
 * a tap must land where it is aimed).
 * Hotspot: 'float' keeps the base hotspot (the hand moves around the click point), or a target
 * `{ marker, at, offset }` sampled at play — the ✕ a pointing emote marks.
 */

const FADE = 0.18;
const ZERO3 = [0, 0, 0];
/** CSS px kept between the emote (hand and ink) and the covers or the stage's edges. */
const COVER_GAP = 10;
const EDGE_GAP = 4;
/** Framing sweeps the clip at this step (s). */
const SWEEP = 1 / 30;
/**
 * What a px² of the clip costs per sweep step, by where it lands. Hidden: under a small view (drawn
 * over the stage, with stubs showing between the frames) or past the stage's edge (cut cleanly).
 * Seen through: under the pose name (dimmed, not gone, while an emote plays) or the rest of the
 * details (faded out). Hiding costs far more than either, so a clip too big for the free part of
 * the view runs under the dimmed name before it hides any ink (a pointing emote's ✕, bye bye's
 * arcs), and the hand, which counts most, is the last thing hidden.
 */
const COST = {
  opaque: { hand: 4000, ink: 100 },
  edge: { hand: 2000, ink: 50 },
  text: { hand: 2, ink: 1 },
  faded: { hand: 0.2, ink: 0.1 },
};
/** Pull toward the centred framing (per px² of shift), so free room keeps the nearest clear framing. */
const DRIFT = 0.002;
const N = JOINTS.length;

const GROUPS = {
  'fingers.cmc': FINGERS.map((f) => `${f}_cmc`),
  'fingers.mcp': FINGERS.map((f) => `${f}_mcp`),
  'fingers.pip': FINGERS.map((f) => `${f}_pip`),
  'fingers.dip': FINGERS.map((f) => `${f}_dip`),
  'fingers.*': FINGERS.flatMap((f) => [`${f}_mcp`, `${f}_pip`, `${f}_dip`]),
  'thumb.*': ['thumb_cmc', 'thumb_mcp', 'thumb_ip'],
  ...Object.fromEntries(FINGERS.map((f) => [`${f}.*`, [`${f}_mcp`, `${f}_pip`, `${f}_dip`]])),
};

/** Named pivots in the hand frame (u): the wrist is the rig origin; `palm` is the mark's own pivot. */
const PIVOTS = { wrist: [0, 0, 0], palm: [-1, 30, 0] };

/**
 * q's turn scaled by t: a slerp from identity along q as given, with no shortest-arc flip, so a
 * turn past 180° (the pointing emotes, the shake) fades back the way it came.
 */
function scaleRotation(q, t) {
  const half = Math.acos(Math.min(1, Math.max(-1, q.w)));
  const s = Math.sin(half);
  if (s < 1e-6) return q; // no turn (or a full one): nothing to scale
  const k = Math.sin(t * half) / s;
  return q.set(q.x * k, q.y * k, q.z * k, Math.cos(t * half));
}

/** A stage-frame [pitch, yaw, roll] seen in a mirror (x → −x) when the instance plays mirrored. */
function mirrored(inst, angles) {
  if (inst.mirror < 0) {
    angles[1] = -angles[1];
    angles[2] = -angles[2];
  }
  return angles;
}

const smootherstep = (u) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * v * (v * (v * 6 - 15) + 10);
};

/** A channel: keys sorted by time, the first at 0 and the last at the clip's end. */
class Track {
  constructor(size) {
    this.size = size;
    this.keys = [];
  }

  add(t, value, ease) {
    const existing = this.keys.find((k) => Math.abs(k.t - t) < 1e-9);
    if (existing) {
      // Two blocks naming one joint in a key (a group and the joint itself) add up.
      for (let i = 0; i < this.size; i++) existing.v[i] += value[i] ?? 0;
      existing.ease = ease;
      return;
    }
    const v = new Float64Array(this.size);
    for (let i = 0; i < this.size; i++) v[i] = value[i] ?? 0;
    this.keys.push({ t, v, ease });
  }

  close(duration, outEase) {
    this.keys.sort((a, b) => a.t - b.t);
    if (!this.keys.length || this.keys[0].t > 1e-9) this.keys.unshift({ t: 0, v: new Float64Array(this.size), ease: easing('linear') });
    const last = this.keys[this.keys.length - 1];
    if (last.t < duration - 1e-9) this.keys.push({ t: duration, v: new Float64Array(this.size), ease: outEase });
    else last.v.fill(0);
    return this;
  }

  sample(t, out) {
    const keys = this.keys;
    if (t <= keys[0].t) return copyInto(out, keys[0].v, this.size);
    const last = keys[keys.length - 1];
    if (t >= last.t) return copyInto(out, last.v, this.size);
    let i = 0;
    while (i < keys.length - 2 && keys[i + 1].t <= t) i++;
    const a = keys[i];
    const b = keys[i + 1];
    const span = b.t - a.t;
    const e = span > 1e-9 ? b.ease((t - a.t) / span) : 1;
    for (let k = 0; k < this.size; k++) out[k] = a.v[k] + (b.v[k] - a.v[k]) * e;
    return out;
  }
}

function copyInto(out, v, size) {
  for (let k = 0; k < size; k++) out[k] = v[k];
  return out;
}

/** Clip definition → tracks. Clips are compiled once, when the controller is built. */
export function compileClip(def) {
  const duration = def.duration;
  const out = easing(def.out ?? 'cubicInOut');
  const tracks = { set: null, hot: null, wrist: null, rotate: null, swing: null, offset: null, joints: new Array(N).fill(null) };
  const track = (name, size) => (tracks[name] ??= new Track(size));
  const jointTrack = (i) => (tracks.joints[i] ??= new Track(3));
  for (const key of def.keys ?? []) {
    const ease = easing(key.ease ?? 'sine');
    const times = key.hold ? [[key.t, ease], [key.t + key.hold, easing('linear')]] : [[key.t, ease]];
    for (const [t, e] of times) {
      if (key.set != null) track('set', 1).add(t, [key.set], e);
      if (key.hot != null) track('hot', 1).add(t, [key.hot], e);
      if (key.wrist) track('wrist', 3).add(t, key.wrist, e);
      if (key.rotate) track('rotate', 3).add(t, key.rotate, e);
      if (key.swing) track('swing', 3).add(t, key.swing, e);
      if (key.offset) track('offset', 3).add(t, key.offset, e);
      for (const [name, value] of Object.entries(key.joints ?? {})) {
        const names = GROUPS[name] ?? [name];
        for (const joint of names) {
          if (!JOINT_INDEX.has(joint)) throw new Error(`Emote "${def.id}": unknown joint or group "${name}"`);
          jointTrack(JOINT_INDEX.get(joint)).add(t, value, e);
        }
      }
    }
  }
  for (const t of [tracks.set, tracks.hot, tracks.wrist, tracks.rotate, tracks.swing, tracks.offset, ...tracks.joints]) t?.close(duration, out);
  const events = [...(def.events ?? [])].sort((a, b) => a.t - b.t);
  return { def, id: def.id, duration, tracks, events, overlays: def.overlays ?? [] };
}

const _s1 = [0];
const _v3 = [0, 0, 0];
const _w3 = [0, 0, 0];
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _qc = new THREE.Quaternion();
const _qd = new THREE.Quaternion();
const _qe = new THREE.Quaternion();
const _va = new THREE.Vector3();
const _vb = new THREE.Vector3();
const _vc = new THREE.Vector3();
const _back = new THREE.Vector3();
const _vp = new THREE.Vector3();
const _normal = new THREE.Vector3();

let nextInstance = 1;

export class EmoteController {
  /**
   * @param layers   the MotionLayers this draws in (base sampling, probes, the rig)
   * @param settings shared app settings (animate, strokeWidth)
   * @param getPose  pose id → pose (for `set: { pose }`)
   * @param library  clip definitions (default src/emotes)
   */
  constructor(layers, { settings = {}, getPose = null, library = EMOTES } = {}) {
    this.layers = layers;
    this.rig = layers.rig;
    this.settings = settings;
    this.getPose = getPose;
    this.clips = new Map(library.map((def) => [def.id, compileClip(def)]));
    this.list = library;
    /** Playing and fading instances, oldest first; at most one is not fading. */
    this.instances = [];
    /** Clock multiplier: 0 freezes every clip (tests, frame strips; see seek()). */
    this.timeScale = 1;
    /** fn({ id, phase: 'start' | 'end' | 'event', type, t, result }) */
    this.onEvent = null;
    this.ink = new InkBatch(this.rig.object);
    this._seeked = false;
    /**
     * Optional () → { width, height, opaque: [rect], text: [rect], faded: [rect] }, rects
     * { x0, y0, x1, y1 } in CSS px from the main view's top-left: what covers the main view.
     * `opaque` hides what is under it (the small views), `text` is drawn over it but dimmed while an
     * emote plays (the pose name), `faded` is gone meanwhile (the rest of the pose details). Framing
     * keeps each clip clear of all three, at the costs in COST. Set by the UI (EmotesPanel).
     */
    this.coverage = null;
  }

  /** The playing (not fading) instance, or null. */
  get current() {
    for (let i = this.instances.length - 1; i >= 0; i--) if (!this.instances[i].fade) return this.instances[i];
    return null;
  }

  /** Id of the emote playing now, or null. */
  get playing() {
    return this.current?.clip.id ?? null;
  }

  get isActive() {
    return this.instances.length > 0;
  }

  /**
   * Play `id` over the current base. Anything playing fades out. Resolves with 'completed', or
   * 'interrupted' when another emote, a pose change or stop() cuts it short.
   *   speed     clock multiplier for this clip
   *   reduced   true/false forces the poster (reduced-motion) version on or off; default follows
   *             settings.animate
   *   t         start time (s), e.g. for frame strips
   */
  play(id, { speed = 1, reduced, t = 0 } = {}) {
    const clip = this.clips.get(id);
    if (!clip) return Promise.reject(new Error(`Unknown emote "${id}"`));
    this.interrupt();
    this.layers.notePose();
    const base = this.layers.sampleBase();
    const isReduced = reduced ?? this.settings.animate === false;
    const inst = this._prepare(clip, base, { speed, reduced: isReduced, t });
    this.instances.push(inst);
    this._emit(inst, { phase: 'start' });
    return inst.promise;
  }

  /** Fade out whatever plays (FADE seconds). */
  stop() {
    this.interrupt();
  }

  /** Fade every playing instance out; their promises resolve 'interrupted'. */
  interrupt(fade = FADE) {
    for (const inst of this.instances) {
      if (inst.fade) continue;
      inst.fade = { t: 0, duration: fade };
      this._finish(inst, 'interrupted');
    }
  }

  /** Drop every instance at once, no fade (tests; the next frame shows the base). */
  clear() {
    for (const inst of [...this.instances]) {
      this._finish(inst, 'interrupted');
      this._remove(inst);
    }
    this._seeked = true;
  }

  /** Put the playing clip at time t (s). With timeScale 0, frames can be captured exactly. */
  seek(t) {
    const inst = this.current;
    if (!inst) return;
    inst.t = Math.max(0, t);
    inst.prevT = inst.t;
    this._seeked = true;
  }

  /** MotionLayers hook: advance clocks, fire events, add every instance's delta into `frame`. */
  update(dt, base, frame) {
    let moving = this._seeked;
    this._seeked = false;
    const step = dt * this.timeScale;
    for (const inst of [...this.instances]) {
      const end = inst.reduced ? inst.reducedHold : inst.clip.duration;
      if (step > 0) {
        inst.prevT = inst.t;
        inst.t = Math.min(end, inst.t + step * inst.speed);
        moving = true;
        // Reduced motion cuts straight to the poster: its events all fire on the cut.
        if (!inst.reduced) this._fireEvents(inst);
        else if (inst.prevT === 0) for (const event of inst.clip.events) this._emit(inst, { phase: 'event', type: event.type, t: event.t });
      }
      if (inst.fade && step > 0) inst.fade.t += step;
      const weight = inst.fade ? 1 - smootherstep(inst.fade.t / inst.fade.duration) : 1;
      if (inst.t >= end || weight <= 0) {
        this._remove(inst);
        moving = true;
        continue;
      }
      inst.weight = weight;
      this._evaluate(inst, inst.reduced ? inst.clip.def.poster : inst.t, base, frame, weight, true);
    }
    return { active: this.instances.length > 0, moving };
  }

  /** MotionLayers hook, after the rig was written: draw the ink (and say which plane it lies in). */
  afterCompose(base, active) {
    const ink = this.ink;
    ink.begin();
    const normal = _normal.set(0, 0, 0);
    if (active) {
      const r = Math.max(0.5, Number(this.settings.strokeWidth) || 6) / 2;
      for (const inst of this.instances) {
        const exit = inst.fade ? smootherstep(inst.fade.t / inst.fade.duration) : 0;
        const t = inst.reduced ? inst.clip.def.poster : inst.t;
        inst.overlays.forEach(({ spec, prep }) => {
          OVERLAYS[spec.type]?.draw(spec, prep, t, ink, { r, exit, still: inst.reduced, origin: base.position, inst });
          addOverlayNormal(spec, normal);
        });
      }
    }
    if (normal.lengthSq() > 1e-6) ink.normal.copy(normal).normalize();
    ink.end(this.rig.object);
  }

  /** MotionLayers hook: blend the float hotspot toward the clip's target (an emote's ✕). */
  adjustHotspot(target, origin) {
    for (const inst of this.instances) {
      if (!inst.target) continue;
      const t = inst.reduced ? inst.clip.def.poster : inst.t;
      const tracks = inst.clip.tracks;
      const w = (tracks.hot ?? tracks.set)?.sample(t, _s1)[0] ?? 0;
      const k = Math.min(1, Math.max(0, w)) * (inst.weight ?? 1);
      if (k > 0) target.lerp(_va.copy(origin).add(inst.target), k);
    }
  }

  /** MotionLayers hook: a new base pose fades the clip out while the PoseController blends to it. */
  onPoseChange() {
    this.interrupt();
  }

  dispose() {
    this.ink.dispose();
  }

  // ── internals ────────────────────────────────────────────────────────────────────────────────

  _prepare(clip, base, { speed, reduced, t }) {
    const def = clip.def;
    let resolve;
    const promise = new Promise((r) => (resolve = r));
    // Which side faces the camera: +1 the back (thumb on screen-left), −1 the palm.
    const side = _back.set(0, 0, 1).applyQuaternion(base.facing).z >= 0 ? 1 : -1;
    const inst = {
      id: nextInstance++,
      clip,
      t,
      prevT: t,
      speed,
      reduced,
      reducedHold: def.reduced?.hold ?? 0.8,
      side,
      /** −1 plays the clip as its mirror image (a `mirror` clip on a palm-facing base, like its ink). */
      mirror: def.mirror && side < 0 ? -1 : 1,
      weight: 1,
      fade: null,
      done: false,
      resolve,
      promise,
      setAngles: null,
      setFacing: null,
      pivot: Array.isArray(def.pivot) ? def.pivot : PIVOTS[def.pivot ?? 'wrist'] ?? PIVOTS.wrist,
      recenter: new THREE.Vector3(),
      /** The clip's turn as last drawn, unwrapped (hemisphere kept from frame to frame). */
      turn: new THREE.Quaternion(),
      target: null,
      overlays: [],
    };

    const set = def.set ?? {};
    const shape = set.pose ? this.getPose?.(set.pose)?.joints : set.joints;
    if (shape) {
      inst.setAngles = new Float64Array(N * 3);
      for (const [name, angles] of Object.entries(shape)) {
        const i = JOINT_INDEX.get(name);
        if (i == null) continue;
        inst.setAngles.set(angles.slice(0, 3), i * 3);
      }
    }
    if (set.facing) {
      let root = set.facing;
      if (root === 'upright') root = [0, side > 0 ? 0 : 180, 0];
      else if (!Array.isArray(root)) root = side > 0 ? root.back : root.palm;
      inst.setFacing = facingToQuaternion(root);
      // Turn the short way from where the hand is now.
      if (inst.setFacing.dot(base.facing) < 0) inst.setFacing.set(-inst.setFacing.x, -inst.setFacing.y, -inst.setFacing.z, -inst.setFacing.w);
    }

    // Probes (rigid skeleton, no skinning): the framing offset, the hotspot target, overlay anchors.
    const probeAt = (time, fn) => {
      const frame = new DeltaFrame();
      this._evaluate(inst, time, base, frame, 1);
      return this.layers.probe(frame, fn);
    };
    const cloud = (probe, points = []) => {
      for (const name of PROBE_MARKERS) points.push(probe.marker(name));
      for (const [x, y] of PALM_CORNERS) points.push(probe.point(x, y, 0));
      return points;
    };

    const hotspot = def.hotspot && def.hotspot !== 'float' ? def.hotspot : null;
    const anchorAt = (anchor) =>
      probeAt(anchor.at ?? def.poster, (probe) => {
        const p = anchor.marker ? probe.marker(anchor.marker) : probe.point(...(anchor.point ?? ZERO3));
        if (anchor.offset) p.add(_va.fromArray(anchor.offset));
        return p.sub(base.position);
      });

    const shift = new THREE.Vector3();
    if (def.recenter) {
      // Frame the clip's key moments (one time or several) as the layout frames the base pose.
      const times = [def.recenter.at ?? def.poster].flat();
      const at = times[0];
      const baseBox = new THREE.Box3().setFromPoints(this.layers.probe(new DeltaFrame(), (probe) => cloud(probe)));
      const box = new THREE.Box3();
      for (const time of times) box.union(new THREE.Box3().setFromPoints(probeAt(time, (probe) => cloud(probe))));
      if (hotspot && def.recenter.include?.includes('target')) {
        const p = anchorAt({ ...hotspot, at: hotspot.at ?? at }).add(base.position);
        box.union(new THREE.Box3().setFromCenterAndSize(p, _vb.setScalar(2 * (def.recenter.margin ?? 14))));
      }
      if (def.recenter.include?.includes('overlays')) {
        for (const spec of clip.overlays) {
          const extent = OVERLAYS[spec.type]?.extent?.(spec, inst);
          if (!extent) continue;
          const a = anchorAt(spec.anchor ?? {}).add(base.position);
          box.union(new THREE.Box3(a.clone().add(extent.min), a.clone().add(extent.max)));
        }
      }
      shift.copy(baseBox.getCenter(_vb).sub(box.getCenter(_vc)));
      if (def.recenter.axes === 'y') shift.x = 0;
      shift.z = 0;
    }
    // Then keep the whole clip (hand and ink) out from under the small views and the details.
    inst.recenter.copy(def.fit === false ? shift : this._fit(inst, clip, base, shift, { probeAt, cloud, anchorAt }));

    if (hotspot) inst.target = anchorAt({ ...hotspot, at: hotspot.at ?? def.poster });

    for (const spec of clip.overlays) {
      const type = OVERLAYS[spec.type];
      if (!type) {
        console.warn(`Emote "${def.id}": unknown overlay type "${spec.type}"`);
        continue;
      }
      const prep = type.prepare ? type.prepare(spec, { inst, anchorAt, probeAt, base }) : {};
      inst.overlays.push({ spec, prep });
    }
    return inst;
  }

  /**
   * `shift` (the centred framing, world u in the stage plane) nudged so the clip plays in the free
   * part of the main view. The clip is swept (rigid probes, every SWEEP s) and its ink boxed, on
   * screen; a frame drawn with `set` weight w sits at w × shift. The screen shift chosen minimises
   * what those boxes, over time, cost under a cover or off the stage (COST), plus a slight pull
   * toward the centred framing, so with room to spare it is the nearest clear framing, and without
   * it the one that hides least.
   */
  _fit(inst, clip, base, shift, { probeAt, cloud, anchorAt }) {
    const area = this.coverage?.();
    const camera = this.layers.camera;
    if (!area || !camera || !(area.width > 0 && area.height > 0)) return shift;
    const { width, height } = area;
    camera.updateMatrixWorld();
    const ppu = (height * camera.zoom) / (camera.top - camera.bottom); // CSS px per u (orthographic)
    if (!(ppu > 0) || !Number.isFinite(ppu)) return shift;
    // Screen px (x right, y down) moved by a stage-plane shift: rows [∂/∂x, ∂/∂y] of the camera axes.
    const e = camera.matrixWorld.elements;
    const rows = [
      [e[0] * ppu, e[1] * ppu],
      [-e[4] * ppu, -e[5] * ppu],
    ];
    const pref = rows.map(([a, b]) => a * shift.x + b * shift.y);
    // A screen axis the stage plane barely moves along (side views: x; the top view: y) stays put.
    const free = rows.map(([a, b]) => Math.hypot(a, b) > 0.3 * ppu);
    if (!free[0] && !free[1]) return shift;

    // What the clip occupies on screen: { x0, y0, x1, y1, w, n, kind } per probed frame or ink mark,
    // where w is the share of the framing it gets, n the sweep steps it is seen for, kind hand or ink.
    const boxes = [];
    const screenBox = (points, w, pad, n, kind) => {
      const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, w, n, kind };
      for (const p of points) {
        _vp.copy(p).project(camera);
        const x = ((_vp.x + 1) / 2) * width;
        const y = ((1 - _vp.y) / 2) * height;
        b.x0 = Math.min(b.x0, x - pad);
        b.x1 = Math.max(b.x1, x + pad);
        b.y0 = Math.min(b.y0, y - pad);
        b.y1 = Math.max(b.y1, y + pad);
      }
      if (b.x0 <= b.x1) boxes.push(b);
    };
    const def = clip.def;
    const weightAt = (t) => Math.min(1, Math.max(0, clip.tracks.set?.sample(t, _s1)[0] ?? 0));
    // Markers lie on the surface: the outline reaches half a stroke past them.
    const pad = (Math.max(0.5, Number(this.settings.strokeWidth) || 6) / 2 + 2) * ppu;
    const steps = inst.reduced ? 0 : Math.ceil(clip.duration / SWEEP);
    for (let i = 0; i <= steps; i++) {
      const t = inst.reduced ? def.poster : Math.min(clip.duration, i * SWEEP);
      const w = weightAt(t);
      if (w > 0.02) screenBox(probeAt(t, (probe) => cloud(probe)), w, pad, 1, 'hand');
    }
    for (const spec of clip.overlays) {
      const extent = OVERLAYS[spec.type]?.extent?.(spec, inst);
      if (!extent) continue;
      const w = weightAt(spec.anchor?.at ?? def.poster);
      if (w <= 0.02) continue;
      const a = anchorAt(spec.anchor ?? {}).add(base.position);
      const corners = [];
      for (let i = 0; i < 8; i++) {
        corners.push(new THREE.Vector3(i & 1 ? extent.max.x : extent.min.x, i & 2 ? extent.max.y : extent.min.y, i & 4 ? extent.max.z : extent.min.z).add(a));
      }
      screenBox(corners, w, 0, inst.reduced ? 1 : overlaySeconds(spec, clip.duration) / SWEEP, 'ink');
    }
    if (!boxes.length) return shift;

    const covers = [];
    for (const type of ['opaque', 'text', 'faded']) {
      for (const c of area[type] ?? []) {
        covers.push({ x0: c.x0 - COVER_GAP, y0: c.y0 - COVER_GAP, x1: c.x1 + COVER_GAP, y1: c.y1 + COVER_GAP, k: COST[type] });
      }
    }
    const x0 = EDGE_GAP;
    const y0 = EDGE_GAP;
    const x1 = width - EDGE_GAP;
    const y1 = height - EDGE_GAP;
    /** Covered and off-stage area (px² × sweep steps, × COST) at screen shift (sx, sy), plus the drift. */
    const cost = (sx, sy) => {
      let sum = DRIFT * ((sx - pref[0]) ** 2 + (sy - pref[1]) ** 2);
      for (const b of boxes) {
        const bx0 = b.x0 + b.w * sx;
        const bx1 = b.x1 + b.w * sx;
        const by0 = b.y0 + b.w * sy;
        const by1 = b.y1 + b.w * sy;
        const inside = Math.max(0, Math.min(bx1, x1) - Math.max(bx0, x0)) * Math.max(0, Math.min(by1, y1) - Math.max(by0, y0));
        let over = COST.edge[b.kind] * ((bx1 - bx0) * (by1 - by0) - inside);
        for (const c of covers) {
          const ox = Math.min(bx1, c.x1) - Math.max(bx0, c.x0);
          if (ox <= 0) continue;
          const oy = Math.min(by1, c.y1) - Math.max(by0, c.y0);
          if (oy > 0) over += c.k[b.kind] * ox * oy;
        }
        sum += b.n * over;
      }
      return sum;
    };
    // Coarse grid around the centred framing, then finer grids around the best point.
    let best = { s: pref, c: cost(pref[0], pref[1]) };
    let reach = 0.5 * Math.max(width, height);
    for (const n of [24, 6, 6, 6]) {
      const step = reach / n;
      const [cx, cy] = best.s;
      for (let i = -n; i <= n; i++) {
        if (!free[0] && i) continue;
        for (let j = -n; j <= n; j++) {
          if (!free[1] && j) continue;
          const sx = cx + i * step;
          const sy = cy + j * step;
          const c = cost(sx, sy);
          if (c < best.c) best = { s: [sx, sy], c };
        }
      }
      reach = step;
    }

    // Back to the stage plane: solve rows · d = s (or move along each free axis on its own).
    const [[a, b], [c, d]] = rows;
    const det = a * d - b * c;
    const out = shift.clone();
    if (free[0] && free[1] && Math.abs(det) > 0.25 * ppu * ppu) {
      out.x = (d * best.s[0] - b * best.s[1]) / det;
      out.y = (a * best.s[1] - c * best.s[0]) / det;
    } else {
      rows.forEach(([ra, rb], k) => {
        if (!free[k]) return;
        const move = (best.s[k] - pref[k]) / (ra * ra + rb * rb);
        out.x += ra * move;
        out.y += rb * move;
      });
    }
    out.z = 0;
    return out;
  }

  /**
   * Add weight × (the clip at time t, over `base`) into `frame`: joint angle deltas, then the
   * facing (set slerp · wrist), then the root rotation about the pivot and the offsets. `live`:
   * a drawn frame (not a probe), which keeps the turn's hemisphere continuous for fades.
   */
  _evaluate(inst, t, base, frame, weight, live = false) {
    const { tracks, def } = inst.clip;
    const w = tracks.set ? tracks.set.sample(t, _s1)[0] : 0;

    // Joints: the set handshape (absolute, by w, from what earlier clips drew), keyed deltas, finger
    // follow-through.
    const follow = def.follow;
    const theta = follow ? this._roll(inst, t) : 0;
    for (let i = 0; i < N; i++) {
      const o = i * 3;
      let d0 = 0;
      let d1 = 0;
      let d2 = 0;
      if (inst.setAngles && w !== 0) {
        d0 = w * (inst.setAngles[o] - base.angles[o] - frame.a[o]);
        d1 = w * (inst.setAngles[o + 1] - base.angles[o + 1] - frame.a[o + 1]);
        d2 = w * (inst.setAngles[o + 2] - base.angles[o + 2] - frame.a[o + 2]);
      }
      const track = tracks.joints[i];
      if (track) {
        track.sample(t, _v3);
        d0 += _v3[0];
        d1 += _v3[1];
        d2 += _v3[2];
      }
      frame.a[o] += weight * d0;
      frame.a[o + 1] += weight * d1;
      frame.a[o + 2] += weight * d2;
    }
    if (follow) {
      FINGERS.forEach((finger, f) => {
        const lag = follow.lag + f * (follow.stagger ?? 0);
        const drag = follow.k * inst.side * (this._roll(inst, t - lag) - theta);
        const max = follow.max ?? 8;
        const o = JOINT_INDEX.get(`${finger}_mcp`) * 3;
        frame.a[o + 1] += weight * Math.max(-max, Math.min(max, drag));
        if (follow.curl) {
          // Fingers flop: the curl lags the swing's speed a little (PIP, DIP).
          const flop = Math.min(follow.curl, Math.abs(drag) * 0.8);
          for (const j of [`${finger}_pip`, `${finger}_dip`]) frame.a[JOINT_INDEX.get(j) * 3] += weight * flop;
        }
      });
    }

    // Facing: from what is drawn so far (the base turned by earlier clips), slerp toward the set
    // facing by w, then the wrist (hand frame).
    const drawn = _qe.multiplyQuaternions(frame.q, base.facing);
    const facing = _qa.copy(drawn);
    if (inst.setFacing && w !== 0) facing.slerp(inst.setFacing, Math.min(1, Math.max(0, w)));
    if (tracks.wrist) facing.multiply(anglesToQuaternion(tracks.wrist.sample(t, _w3), _qb));
    // R1 = facing · drawn⁻¹ (world rotation about the wrist).
    const r1 = _qc.copy(drawn).invert().premultiply(facing);

    // Root rotation about the pivot (stage frame), offsets, framing.
    const offset = _va.set(0, 0, 0);
    const rotation = _qd.copy(r1);
    if (tracks.rotate) {
      const qr = facingToQuaternion(mirrored(inst, tracks.rotate.sample(t, _v3)), _qb);
      const v = _vb.fromArray(inst.pivot).applyQuaternion(facing);
      offset.add(v).sub(_vc.copy(v).applyQuaternion(qr));
      rotation.premultiply(qr);
    }
    // Swing about the wrist (the rig origin): turns the hand, never moves the wrist.
    if (tracks.swing) rotation.premultiply(facingToQuaternion(mirrored(inst, tracks.swing.sample(t, _v3)), _qb));
    if (tracks.offset) offset.add(_vb.fromArray(tracks.offset.sample(t, _v3)).multiply(_vc.set(inst.mirror, 1, 1)));
    if (inst.recenter.lengthSq() > 0) offset.addScaledVector(inst.recenter, Math.min(1, Math.max(0, w)));

    if (live) {
      if (rotation.dot(inst.turn) < 0) rotation.set(-rotation.x, -rotation.y, -rotation.z, -rotation.w);
      inst.turn.copy(rotation);
    }
    if (weight < 1) scaleRotation(rotation, weight);
    frame.q.premultiply(rotation);
    // An absolute facing takes over the earlier clips' rigid motion: their offsets go with it.
    if (inst.setFacing && w > 0) frame.p.multiplyScalar(1 - Math.min(1, w) * weight);
    frame.p.addScaledVector(offset, weight);
  }

  /** Screen roll of the hand at time t (degrees): root roll and swing, plus the wrist's in-plane turn. */
  _roll(inst, t) {
    if (t <= 0) return 0;
    const { tracks } = inst.clip;
    let roll = tracks.rotate ? tracks.rotate.sample(t, _v3)[2] * inst.mirror : 0;
    if (tracks.swing) roll += tracks.swing.sample(t, _v3)[2] * inst.mirror;
    if (tracks.wrist) roll += inst.side * tracks.wrist.sample(t, _w3)[1];
    return roll;
  }

  _fireEvents(inst) {
    for (const event of inst.clip.events) {
      if (event.t > inst.prevT && event.t <= inst.t) this._emit(inst, { phase: 'event', type: event.type, t: event.t });
    }
  }

  _remove(inst) {
    const i = this.instances.indexOf(inst);
    if (i >= 0) this.instances.splice(i, 1);
    this._finish(inst, 'completed');
  }

  _finish(inst, result) {
    if (inst.done) return;
    inst.done = true;
    this._emit(inst, { phase: 'end', result });
    inst.resolve(result);
  }

  _emit(inst, detail) {
    try {
      this.onEvent?.({ id: inst.clip.id, instance: inst.id, ...detail });
    } catch (error) {
      console.error(error);
    }
  }
}

/** Seconds an overlay is on screen (its draw-on to its erase, or its life). */
function overlaySeconds(spec, duration) {
  if (spec.life != null) return spec.life;
  const t0 = spec.in?.[0] ?? 0;
  const t1 = spec.out ? spec.out[0] + spec.out[1] : duration;
  return Math.max(SWEEP, Math.min(duration, t1) - t0);
}

/** Surface points whose box frames the hand in probes (rigid markers: no skinning needed). */
const PROBE_MARKERS = Object.keys(MARKERS).filter((name) => !name.endsWith('_pad'));
/** The palm's outline corners in the hand frame (spec.js PALM: centre ± half + radius). */
const PALM_CORNERS = [
  [-31, -2],
  [29, -2],
  [-31, 60],
  [29, 60],
];
