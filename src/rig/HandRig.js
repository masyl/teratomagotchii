import * as THREE from 'three';
import { HandSkeleton, facingToQuaternion } from './skeleton.js';
import { BONES } from './spec.js';
import { HandSDF } from './sdf.js';
import { polygonise } from './mesher.js';
import { computeMarkerSkin, computeSkin, DualQuaternionSkinner } from './skinning.js';
import { OUTLINE_LAYER } from '../config.js';
import { prepareGlove } from '../render/gloveTexture.js';

/**
 * Rest builds by resolution: the polygonised surface, its skin weights and the marker skin. Built
 * once per resolution and shared, read-only, by every HandRig at that resolution, so further rigs
 * (hand sprites: the hand cursor, a second hand) cost a few ms instead of a rebuild.
 */
const BUILDS = new Map();
const _mid = new THREE.Vector3();

/** The rest build for `resolution`: from the cache, or built now and cached. */
function restBuild(resolution, skeleton) {
  const cached = BUILDS.get(resolution);
  if (cached) return { ...cached, cached: true };
  const t0 = performance.now();
  const sdf = new HandSDF({ gap: Math.max(1.6, resolution * 1.8) });
  const surface = polygonise(sdf, sdf.bounds(2 * resolution + 2), resolution);
  const t1 = performance.now();
  const skin = computeSkin(sdf, surface.positions, surface.indices);
  // This also moves the skeleton's marker offsets onto the surface: kept, to do the same for later rigs.
  const markerSkin = computeMarkerSkin(sdf, skeleton, surface.positions, surface.indices, skin.skinIndex, skin.skinWeight);
  const markerOffsets = new Map([...markerSkin.keys()].map((name) => [name, [...skeleton.markers[name].offset]]));
  const build = { surface, skin, markerSkin, markerOffsets, meshMs: t1 - t0, weightsMs: performance.now() - t1 };
  BUILDS.set(resolution, build);
  return { ...build, cached: false };
}

/**
 * The skinned glove: one mesh polygonised from a signed distance field of the bind pose
 * (sdf.js, mesher.js) and deformed on the CPU with dual-quaternion skinning (skinning.js).
 * Same public API as CapsuleRig.
 */
export class HandRig {
  /**
   * @param {object} [options]
   * @param {THREE.Material} [options.material]
   * @param {number} [options.resolution] grid spacing in u (smaller = denser mesh), ~0.8–1.2: about
   *   75k triangles at 0.8, 59k at 0.9, 48k at 1, 33k at 1.2, 21k at 1.5 (hand sprites). The rest
   *   build is cached per resolution: the second rig at one resolution reuses it.
   */
  constructor({ material, resolution = 0.9 } = {}) {
    this.kind = 'skinned';
    this.object = new THREE.Group();
    this.object.name = 'handRig';
    this.skeleton = new HandSkeleton();
    this.object.add(this.skeleton.root);
    this.material = material ?? new THREE.MeshLambertMaterial({ color: 0xffffff });

    const t0 = performance.now();
    const build = restBuild(resolution, this.skeleton);
    const { surface, skin } = build;
    if (build.cached) for (const [name, offset] of build.markerOffsets) this.skeleton.markers[name].offset = [...offset];
    /** Every marker bound to the surface: name → { position (rest, hand frame), bones, weights }; shared, read-only. */
    this.markerSkin = build.markerSkin;

    const count = surface.positions.length / 3;
    // Instanced (drawn once unless a muppet glove adds its shells: src/render/gloveTexture.js).
    const geometry = new THREE.InstancedBufferGeometry();
    this._position = new THREE.BufferAttribute(new Float32Array(surface.positions), 3);
    this._normal = new THREE.BufferAttribute(new Float32Array(surface.normals), 3);
    this._position.setUsage(THREE.DynamicDrawUsage);
    this._normal.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this._position);
    geometry.setAttribute('normal', this._normal);
    geometry.setAttribute('partId', new THREE.BufferAttribute(skin.partId, 1));
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skin.skinIndex, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skin.skinWeight, 4));
    geometry.setIndex(new THREE.BufferAttribute(surface.indices, 1));
    geometry.boundingBox = new THREE.Box3();
    geometry.boundingSphere = new THREE.Sphere();

    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.name = 'glove';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.outline = true;
    mesh.layers.enable(OUTLINE_LAYER);
    prepareGlove(mesh, surface.positions, this.skeleton, this.object); // the rest surface and motion for the muppet looks
    this.object.add(mesh);
    this.mesh = mesh;
    this.meshes = [mesh];

    this.skinner = new DualQuaternionSkinner(surface.positions, surface.normals, skin.skinIndex, skin.skinWeight);
    /** Bone matrices at the last skinning pass: re-skin only when a joint moved, not on facing/position. */
    this._lastPose = new Float64Array(BONES.length * 16).fill(NaN);

    /** Build and per-update timings (ms) and sizes, for diagnostics; `cached`: the rest build was reused. */
    this.stats = {
      resolution,
      grid: surface.grid,
      vertices: count,
      triangles: surface.indices.length / 3,
      meshMs: build.meshMs,
      weightsMs: build.weightsMs,
      cached: build.cached,
      buildMs: performance.now() - t0,
      updateMs: 0,
    };
    if (!build.cached) {
      console.info(
        `HandRig: ${this.stats.triangles} triangles, ${count} vertices, built in ${this.stats.buildMs.toFixed(0)} ms ` +
          `(mesh ${this.stats.meshMs.toFixed(0)} ms, weights ${this.stats.weightsMs.toFixed(0)} ms)`,
      );
    }
    this.update();
  }

  setFacing(quaternion) {
    this.object.quaternion.copy(quaternion);
  }

  /** Instant pose: facing + every joint (joints the pose omits go back to bind). */
  applyPose(pose) {
    this.setFacing(facingToQuaternion(pose.root));
    this.skeleton.reset();
    for (const [name, angles] of Object.entries(pose.joints ?? {})) this.skeleton.setJointAngles(name, angles);
    this.update();
  }

  /** Call after changing joints or the facing/position of `object`: matrices, skinning, bounds. */
  update() {
    this.skeleton.update();
    if (this._poseChanged()) {
      const t0 = performance.now();
      this.skinner.updateBones(this.skeleton);
      this.skinner.apply(this._position.array, this._normal.array);
      this._position.needsUpdate = true;
      this._normal.needsUpdate = true;
      this._updateBounds();
      this.stats.updateMs = performance.now() - t0;
    }
    this.object.updateMatrixWorld(true);
  }

  /** True (and remembers the pose) when any bone moved since the last skinning pass. */
  _poseChanged() {
    const last = this._lastPose;
    let changed = false;
    for (let b = 0; b < BONES.length; b++) {
      const e = this.skeleton.matrices.get(BONES[b].name).elements;
      const o = b * 16;
      for (let i = 0; i < 16; i++) {
        if (last[o + i] !== e[i]) {
          last[o + i] = e[i];
          changed = true;
        }
      }
    }
    return changed;
  }

  _updateBounds() {
    const p = this._position.array;
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i];
      const y = p[i + 1];
      const z = p[i + 2];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const geometry = this.mesh.geometry;
    geometry.boundingBox.min.set(minX, minY, minZ);
    geometry.boundingBox.max.set(maxX, maxY, maxZ);
    const c = geometry.boundingBox.getCenter(geometry.boundingSphere.center);
    let r2 = 0;
    for (let i = 0; i < p.length; i += 3) {
      const dx = p[i] - c.x;
      const dy = p[i + 1] - c.y;
      const dz = p[i + 2] - c.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d > r2) r2 = d;
    }
    geometry.boundingSphere.radius = Math.sqrt(r2);
  }

  /**
   * World position of a marker, skinned like the surface under it (it follows a cupping palm); a
   * derived marker ({ between }) is the midpoint of its two, each skinned.
   */
  getMarkerWorld(name, target = new THREE.Vector3()) {
    const between = this.skeleton.markers[name]?.between;
    if (between) {
      this.getMarkerWorld(between[0], target);
      return target.add(this.getMarkerWorld(between[1], _mid)).multiplyScalar(0.5);
    }
    const skin = this.markerSkin.get(name);
    if (skin) this.skinner.transformPoint(skin.bones, skin.weights, skin.position, target);
    else this.skeleton.getMarker(name, target);
    return target.applyMatrix4(this.object.matrixWorld);
  }

  /** Exact world-space box of the posed surface (every skinned vertex). */
  computeWorldBox(target = new THREE.Box3()) {
    this.object.updateMatrixWorld(true);
    const e = this.mesh.matrixWorld.elements;
    const p = this._position.array;
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i];
      const y = p[i + 1];
      const z = p[i + 2];
      const wx = e[0] * x + e[4] * y + e[8] * z + e[12];
      const wy = e[1] * x + e[5] * y + e[9] * z + e[13];
      const wz = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wy < minY) minY = wy;
      if (wy > maxY) maxY = wy;
      if (wz < minZ) minZ = wz;
      if (wz > maxZ) maxZ = wz;
    }
    target.min.set(minX, minY, minZ);
    target.max.set(maxX, maxY, maxZ);
    return target;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.object.removeFromParent();
  }
}
