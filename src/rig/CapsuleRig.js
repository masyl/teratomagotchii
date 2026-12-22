import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HandSkeleton, facingToQuaternion } from './skeleton.js';
import { PALM, PART_IDS } from './spec.js';
import { OUTLINE_LAYER } from '../config.js';

/**
 * Rigid fallback rig: one capsule per bone segment plus a rounded-box palm, each parented to its
 * bone. Same public API as HandRig, so the renderer, poses and UI work against either.
 */
export class CapsuleRig {
  constructor({ material } = {}) {
    this.kind = 'capsule';
    this.object = new THREE.Group();
    this.object.name = 'handRig';
    this.skeleton = new HandSkeleton();
    this.object.add(this.skeleton.root);
    this.material = material ?? new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.meshes = [];

    const halfX = PALM.half[0] + PALM.radius;
    const halfY = PALM.half[1] + PALM.radius;
    const halfZ = PALM.half[2] + PALM.radius;
    const palm = new RoundedBoxGeometry(halfX * 2, halfY * 2, halfZ * 2, 6, PALM.radius);
    this._addMesh(palm, 'palm', this.skeleton.root, new THREE.Vector3(...PALM.center));

    for (const def of this.skeleton.defs) {
      const seg = def.segment;
      if (!seg) continue;
      let radius = (seg.r0 + seg.r1) / 2;
      if (seg.hidden) {
        // A metacarpal hides inside the palm box at bind, but the box stays on `hand`: give it a
        // knuckle-sized capsule so the finger stays attached when <f>_cmc flexes (cupping).
        const child = this.skeleton.defs.find((d) => d.parent === def.name && d.segment && !d.segment.hidden);
        if (!child) continue;
        radius = child.segment.r0;
      }
      const length = Math.hypot(seg.to[0] - seg.from[0], seg.to[1] - seg.from[1], seg.to[2] - seg.from[2]);
      const geometry = new THREE.CapsuleGeometry(radius, length, 8, 24);
      this._addMesh(geometry, def.part, this.skeleton.bones.get(def.name), new THREE.Vector3(0, length / 2, 0));
    }
    this.update();
  }

  _addMesh(geometry, part, parent, position) {
    const count = geometry.attributes.position.count;
    geometry.setAttribute('partId', new THREE.BufferAttribute(new Float32Array(count).fill(PART_IDS[part]), 1));
    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.position.copy(position);
    mesh.castShadow = true;
    mesh.userData.outline = true;
    mesh.layers.enable(OUTLINE_LAYER);
    parent.add(mesh);
    this.meshes.push(mesh);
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

  /** Call after changing joints or the facing/position of `object`. */
  update() {
    this.skeleton.update();
    this.object.updateMatrixWorld(true);
  }

  getMarkerWorld(name, target = new THREE.Vector3()) {
    return this.skeleton.getMarker(name, target).applyMatrix4(this.object.matrixWorld);
  }

  computeWorldBox(target = new THREE.Box3()) {
    this.object.updateMatrixWorld(true);
    target.makeEmpty();
    for (const mesh of this.meshes) target.expandByObject(mesh, true);
    return target;
  }

  dispose() {
    for (const mesh of this.meshes) mesh.geometry.dispose();
    this.object.removeFromParent();
  }
}
