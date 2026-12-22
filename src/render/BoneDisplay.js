import * as THREE from 'three';
import { PALETTE } from '../config.js';

/** Widest cross-section of a bone (u): a square this wide (two thirds of the 6 u stroke). */
const BONE_WIDTH = 4;
/** Joint spheres at each bone's head (u). */
export const JOINT_RADIUS = 2.3;
/** The root 'hand' bone has five children: it is drawn as a short stub up from the wrist (u). */
const HAND_STUB = 10;
/** Ink edge width, CSS px. */
const EDGE_PX = 1.75;

const VERTEX = /* glsl */ `
#ifndef JOINT
attribute vec3 bary;
varying vec3 vBary;
#endif
varying vec3 vView;
varying vec3 vNormal;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = mv.xyz;
  vNormal = normalize(normalMatrix * normal);
#ifndef JOINT
  vBary = bary;
#endif
  gl_Position = projectionMatrix * mv;
}`;

/**
 * Flat fill with a faint light from the top-left, and ink lines of `edge` device px: along every
 * triangle edge of a bone (barycentric distance), around the silhouette of a joint sphere.
 */
const FRAGMENT = /* glsl */ `
uniform vec3 color;
uniform vec3 ink;
uniform float edge;
#ifndef JOINT
varying vec3 vBary;
#endif
varying vec3 vView;
varying vec3 vNormal;
void main() {
#ifdef JOINT
  vec3 n = normalize(vNormal);
  float rim = length(n.xy);
  float d = (1.0 - rim) / max(fwidth(rim), 1e-4);
#else
  vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
  float e = min(min(vBary.x, vBary.y), vBary.z);
  float d = e / max(fwidth(e), 1e-6);
#endif
  float light = clamp(dot(n, normalize(vec3(-0.35, 0.55, 0.75))), 0.0, 1.0);
  vec3 fill = color * (0.8 + 0.2 * light);
  gl_FragColor = vec4(mix(ink, fill, smoothstep(edge - 0.6, edge + 0.6, d)), 1.0);
  #include <colorspace_fragment>
}`;

/**
 * Octahedral bone along +Y from the origin to `length`: a square `width` across, its sides facing
 * ±X and ±Z (so at bind a front or side view shows one flat face, and a twist shows as a ridge),
 * non-indexed with a barycentric attribute for the ink edges.
 */
function boneGeometry(length, width = BONE_WIDTH) {
  const w = width / 2;
  const a = Math.min(w, length * 0.3);
  const head = [0, 0, 0];
  const tail = [0, length, 0];
  const ring = [
    [w, a, -w],
    [w, a, w],
    [-w, a, w],
    [-w, a, -w],
  ];
  const positions = [];
  for (let i = 0; i < 4; i++) {
    const r0 = ring[i];
    const r1 = ring[(i + 1) % 4];
    positions.push(...head, ...r0, ...r1, ...tail, ...r1, ...r0);
  }
  const bary = [];
  for (let i = 0; i < 8; i++) bary.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('bary', new THREE.Float32BufferAttribute(bary, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A group that runs `sync` on every world-matrix update: just before each draw (and pick). */
export class SyncedGroup extends THREE.Group {
  constructor(sync) {
    super();
    this.sync = sync;
  }

  updateMatrixWorld() {
    this.sync();
    super.updateMatrixWorld(true);
  }
}

/**
 * The rig's bones over the main view, Blender-like: a tapered octahedral bone from each joint to
 * its child joint (the fingertip bones end at the tip markers, the fixed `hand` bone is a stub up
 * from the wrist) and a joint sphere at each head. Cobalt bones and white joints with ink edges;
 * highlighted ones (hover, selection) in polish pink.
 *
 *   const bones = new BoneDisplay(rig, renderer);
 *   app.overlayScene.add(bones.object);   // shown; removeFromParent() hides it
 *   bones.setHot(['index_pip']);           // highlight these joints
 *   bones.pickables                        // meshes to raycast, userData.joint = bone name
 *
 * The meshes copy the rig's bone world matrices each time the overlay scene is drawn (its
 * updateMatrixWorld), so they follow transitions and anything else that moves the joints that
 * frame. They are depth-tested among themselves only (the overlay clears depth).
 */
export class BoneDisplay {
  constructor(rig, renderer) {
    this.rig = rig;
    this.renderer = renderer;
    this.object = new SyncedGroup(() => this.sync());
    this.object.name = 'boneDisplay';

    const skeleton = rig.skeleton;
    const edge = { value: EDGE_PX };
    const ink = { value: new THREE.Color(PALETTE.ink) };
    const material = (color, joint = false) =>
      new THREE.ShaderMaterial({
        name: joint ? 'boneJoint' : 'bone',
        uniforms: { color: { value: new THREE.Color(color) }, ink, edge },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        defines: joint ? { JOINT: '' } : {},
      });
    this._edge = edge;
    this.materials = {
      bone: material(PALETTE.cobalt),
      boneHot: material(PALETTE.polish),
      joint: material(PALETTE.glove, true),
      jointHot: material(PALETTE.polish, true),
    };
    this._jointGeometry = new THREE.SphereGeometry(JOINT_RADIUS, 20, 14);

    /** One per bone: { name, bone, mesh, joint }. */
    this.items = [];
    this.byName = new Map();
    /** Bone and joint meshes, for raycasting; userData.joint is the bone's name. */
    this.pickables = [];
    for (const def of skeleton.defs) {
      const bone = skeleton.bones.get(def.name);
      const tail = this._tail(def, skeleton);
      const geometry = boneGeometry(tail.length());
      geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tail.normalize()));
      const mesh = new THREE.Mesh(geometry, this.materials.bone);
      const joint = new THREE.Mesh(this._jointGeometry, this.materials.joint);
      for (const m of [mesh, joint]) {
        m.matrixAutoUpdate = false;
        m.frustumCulled = false;
        m.userData.joint = def.name;
        this.object.add(m);
        this.pickables.push(m);
      }
      mesh.name = `bone:${def.name}`;
      joint.name = `joint:${def.name}`;
      const item = { name: def.name, bone, mesh, joint };
      this.items.push(item);
      this.byName.set(def.name, item);
    }
    this._hot = new Set();
  }

  /** Highlight these joints (bone and head sphere) in polish; every other one goes back to normal. */
  setHot(names = []) {
    const hot = new Set(names.filter(Boolean));
    if (hot.size === this._hot.size && [...hot].every((n) => this._hot.has(n))) return false;
    this._hot = hot;
    for (const item of this.items) {
      const on = hot.has(item.name);
      item.mesh.material = on ? this.materials.boneHot : this.materials.bone;
      item.joint.material = on ? this.materials.jointHot : this.materials.joint;
    }
    return true;
  }

  /** Copy the rig's bone world matrices (also run by the overlay draw). */
  sync() {
    this._edge.value = EDGE_PX * this.renderer.getPixelRatio();
    for (const item of this.items) {
      item.mesh.matrix.copy(item.bone.matrixWorld);
      item.joint.matrix.copy(item.bone.matrixWorld);
    }
  }

  dispose() {
    this.object.removeFromParent();
    for (const item of this.items) item.mesh.geometry.dispose();
    this._jointGeometry.dispose();
    for (const m of Object.values(this.materials)) m.dispose();
  }

  /** Bone end in its own frame: its only child's head, the tip marker, or the hand's stub. */
  _tail(def, skeleton) {
    const children = skeleton.defs.filter((d) => d.parent === def.name);
    if (children.length === 1) return skeleton.bones.get(children[0].name).position.clone();
    if (!children.length) {
      const tip = Object.entries(skeleton.markers).find(([name, m]) => m.bone === def.name && name.endsWith('_tip'));
      if (tip) return new THREE.Vector3(...tip[1].offset);
    }
    return new THREE.Vector3(0, HAND_STUB, 0);
  }
}
