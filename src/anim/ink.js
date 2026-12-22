import * as THREE from 'three';
import { INK_LAYER, PALETTE } from '../config.js';

/*
 * Ink overlays (motion arcs, ✕ marks, ticks, droplets) as real scene objects: a union of round
 * capsules (open cylinders + spheres) of radius strokeWidth / 2. A union of round-capped capsules of
 * one width IS an SVG stroke with round caps and joins, and a round tube has the same width from any
 * side, so the marks read as the brand's stroke in every view and scale with zoom like the outline.
 *
 * Two instanced meshes on INK_LAYER (drawn in the main pass, never into the outline G-buffer) hold
 * every primitive; overlays are re-emitted each frame between begin() and end(). The batch lives
 * under the rig object with the inverse of its matrix, so primitives are given in the space of the
 * rig's parent (the world, or a hand sprite's mirror) yet still follow the hand if the rig is drawn
 * somewhere else (a cursor render).
 *
 * The marks are flat (they lie in one plane, `normal`): a view that sees that plane edge-on would
 * show them as stray bars, so each view (main, small views, hand cursor) fades the ink by how
 * squarely it faces the plane.
 */

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _d = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _view = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
/** |cos| between a view's direction and the marks' plane normal: hidden below EDGE_HIDE, whole above EDGE_SHOW. */
const EDGE_HIDE = 0.4;
const EDGE_SHOW = 0.7;

const smoothstep = (lo, hi, x) => {
  const u = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return u * u * (3 - 2 * u);
};

export class InkBatch {
  constructor(parent, { capacity = 768, color = PALETTE.ink } = {}) {
    this.root = new THREE.Group();
    this.root.name = 'ink';
    this.root.matrixAutoUpdate = false;
    // Transparent only to fade in views that see the marks edge-on; opacity is 1 everywhere else.
    this.material = new THREE.MeshBasicMaterial({ color, transparent: true });
    /** World normal of the plane the marks lie in (the emote layer sets it each frame). */
    this.normal = new THREE.Vector3(0, 0, 1);
    /** Opacity factor of every mark, 0–1 (a hand cursor fades out what it drew when it hands back). */
    this.fade = 1;
    this.tubes = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), this.material, capacity);
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), this.material, capacity);
    for (const mesh of [this.tubes, this.dots]) {
      mesh.name = mesh === this.tubes ? 'inkTubes' : 'inkDots';
      mesh.frustumCulled = false;
      mesh.layers.set(INK_LAYER);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      // Every view draws the ink with its own camera: fade for that camera (tubes, then dots, alike).
      mesh.onBeforeRender = (renderer, scene, camera) => this._fadeFor(camera);
      this.root.add(mesh);
    }
    this.root.visible = false;
    this.capacity = capacity;
    this._tubes = 0;
    this._dots = 0;
    /** Wider marks drawn under these (addHalo), or null. */
    this.halo = null;
    this.parent = parent;
    parent.add(this.root);
  }

  /**
   * Draw every mark over a wider one in `color` (radius × `scale`) from now on: a glove-white edge
   * keeps a hand sprite's marks readable over dark page controls. Marks taken by copyFrom() get none.
   */
  addHalo(color = PALETTE.glove, scale = 1.8) {
    if (this.halo) return this;
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    const mesh = (source) => {
      const halo = new THREE.InstancedMesh(source.geometry, material, this.capacity);
      halo.name = `${source.name}Halo`;
      halo.frustumCulled = false;
      halo.layers.set(INK_LAYER);
      halo.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      halo.count = 0;
      halo.renderOrder = source.renderOrder - 1; // under the marks, which then draw over it
      halo.onBeforeRender = source.onBeforeRender;
      this.root.add(halo);
      return halo;
    };
    this.halo = { scale, material, tubes: mesh(this.tubes), dots: mesh(this.dots), nTubes: 0, nDots: 0 };
    return this;
  }

  /** Start a new frame of primitives. */
  begin() {
    this._tubes = 0;
    this._dots = 0;
    if (this.halo) this.halo.nTubes = this.halo.nDots = 0;
    return this;
  }

  get empty() {
    return this._tubes === 0 && this._dots === 0;
  }

  /** A round dot (sphere) of radius r at p (world). */
  dot(p, r) {
    if (r <= 1e-4 || this._dots >= this.capacity) return this;
    _m.makeScale(r, r, r).setPosition(p);
    this.dots.setMatrixAt(this._dots++, _m);
    const halo = this.halo;
    if (halo) {
      const R = r * halo.scale;
      halo.dots.setMatrixAt(halo.nDots++, _m.makeScale(R, R, R).setPosition(p));
    }
    return this;
  }

  /** The straight part of a capsule: an open cylinder from a to b (no caps). */
  segment(a, b, r) {
    if (r <= 1e-4 || this._tubes >= this.capacity) return this;
    _d.subVectors(b, a);
    const length = _d.length();
    if (length < 1e-4) return this;
    _q.setFromUnitVectors(UP, _d.divideScalar(length));
    _m.compose(_a.addVectors(a, b).multiplyScalar(0.5), _q, _s.set(r, length, r));
    this.tubes.setMatrixAt(this._tubes++, _m);
    const halo = this.halo;
    if (halo) halo.tubes.setMatrixAt(halo.nTubes++, _m.compose(_a, _q, _s.set(r * halo.scale, length, r * halo.scale)));
    return this;
  }

  /** A round-capped stroke from a to b. */
  capsule(a, b, r) {
    this.segment(a, b, r);
    this.dot(a, r);
    if (a.distanceToSquared(b) > 1e-8) this.dot(b, r);
    return this;
  }

  /**
   * A round-capped, round-joined polyline, trimmed to the arc-length fraction [from, to]
   * (0–1, from the first point): draw-on and erase animate the two ends.
   */
  stroke(points, r, from = 0, to = 1) {
    if (points.length < 2 || to <= from || r <= 1e-4) return this;
    let total = 0;
    for (let i = 1; i < points.length; i++) total += points[i].distanceTo(points[i - 1]);
    if (total < 1e-6) return this.dot(points[0], r);
    const s0 = Math.max(0, from) * total;
    const s1 = Math.min(1, to) * total;
    let s = 0;
    let started = false;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1];
      const q = points[i];
      const len = p.distanceTo(q);
      const e0 = s;
      const e1 = s + len;
      s = e1;
      if (e1 < s0 || len < 1e-9) continue;
      if (e0 > s1) break;
      _a.lerpVectors(p, q, Math.max(0, (s0 - e0) / len));
      _b.lerpVectors(p, q, Math.min(1, (s1 - e0) / len));
      if (!started) {
        this.dot(_a, r);
        started = true;
      }
      this.segment(_a, _b, r);
      this.dot(_b, r);
    }
    return this;
  }

  /**
   * Finish the frame. `object` is the rig object the batch hangs under: the batch takes its inverse
   * matrix so the primitives above stay in the space of the rig's parent, where the emote layer
   * works (the world, or a left hand sprite's mirror).
   */
  end(object = this.parent) {
    this.tubes.count = this._tubes;
    this.dots.count = this._dots;
    const meshes = [this.tubes, this.dots];
    if (this.halo) {
      this.halo.tubes.count = this.halo.nTubes;
      this.halo.dots.count = this.halo.nDots;
      meshes.push(this.halo.tubes, this.halo.dots);
    }
    // three caches an InstancedMesh's box (Box3.setFromObject, the hand cursor's fit) and never
    // refreshes it after setMatrixAt: drop it, so the next query measures this frame's marks.
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingBox = null;
      mesh.boundingSphere = null;
    }
    this.root.visible = !this.empty;
    object.updateMatrixWorld();
    this.root.matrix.copy(object.matrix).invert();
    this.root.updateMatrixWorld(true);
    return this;
  }

  clear() {
    this.begin();
    return this.end();
  }

  /**
   * This frame's marks are `other`'s (counts, instances, plane), e.g. a hand cursor carrying the
   * main view's ink into its own view. Then end(), and place() the batch where they belong.
   */
  copyFrom(other) {
    this._tubes = Math.min(other._tubes, this.capacity);
    this._dots = Math.min(other._dots, this.capacity);
    this.tubes.instanceMatrix.array.set(other.tubes.instanceMatrix.array.subarray(0, this._tubes * 16));
    this.dots.instanceMatrix.array.set(other.dots.instanceMatrix.array.subarray(0, this._dots * 16));
    if (this.halo) this.halo.nTubes = this.halo.nDots = 0;
    this.normal.copy(other.normal);
    return this;
  }

  /** Put the batch at `matrix` (relative to its parent) instead of under end()'s object. */
  place(matrix) {
    this.root.matrix.copy(matrix);
    this.root.updateMatrixWorld(true);
    return this;
  }

  /**
   * Opacity for a view: whole when the camera faces the marks' plane, fading out as it turns
   * edge-on (side and top views of marks drawn for the front), and not drawn at all once gone.
   */
  _fadeFor(camera) {
    const facing = Math.abs(camera.getWorldDirection(_view).dot(this.normal));
    const opacity = smoothstep(EDGE_HIDE, EDGE_SHOW, facing) * this.fade;
    const material = this.material;
    material.opacity = opacity;
    material.colorWrite = opacity > 0;
    material.depthWrite = opacity > 0;
    if (this.halo) {
      this.halo.material.opacity = opacity;
      this.halo.material.colorWrite = opacity > 0;
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.tubes.geometry.dispose();
    this.dots.geometry.dispose();
    this.material.dispose();
    this.tubes.dispose();
    this.dots.dispose();
    if (this.halo) {
      this.halo.material.dispose();
      this.halo.tubes.dispose();
      this.halo.dots.dispose();
    }
  }
}

/** Points along a quadratic Bézier p0 → (c) → p1 (Vector3s), `n` segments. */
export function quadraticPoints(p0, c, p1, n = 24, out = []) {
  out.length = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push(new THREE.Vector3(
      u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
      u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
      u * u * p0.z + 2 * u * t * c.z + t * t * p1.z,
    ));
  }
  return out;
}

/**
 * Points on a circular arc about `centre` in the plane spanned by unit vectors `x` and `y`, from
 * angle a0 to a1 (radians), `n` segments.
 */
export function arcPoints(centre, x, y, radius, a0, a1, n = 32, out = []) {
  out.length = 0;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push(centre.clone().addScaledVector(x, radius * Math.cos(a)).addScaledVector(y, radius * Math.sin(a)));
  }
  return out;
}
