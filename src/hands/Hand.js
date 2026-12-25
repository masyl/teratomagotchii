import * as THREE from 'three';
import { getPose } from '../poses/index.js';
import { HANDS_LAYER } from '../render/layers.js';
import { HandRig } from '../rig/HandRig.js';
import { HandPoser } from './HandPoser.js';

const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _spot = new THREE.Vector3();
const _marker = new THREE.Vector3();
const _from = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();

const rounded = (v) => v.toArray().map((n) => Math.round(n * 1000) / 1000);

/** A short tube out of the open heel, on which the hand ends its fade: as long as the look needs it (`params.wristEnd`), in the rig's units. */
function wristGeometry(scale) {
  const [start, end] = [1.3, -3.5]; // cm from the wrist, + toward the fingers: it begins inside the palm
  const tube = new THREE.CylinderGeometry(1, 1, 1, 14, 4, true);
  const { position, normal } = tube.attributes;
  for (let i = 0; i < position.count; i++) {
    const down = 0.5 - position.getY(i);
    const [wide, thick] = [2.7 + 0.1 * down, 1.6 + 0.8 * down - 0.4 * down * down]; // half of it, cm
    position.setXYZ(i, position.getX(i) * wide - 0.5, start + (end - start) * down, position.getZ(i) * thick - 0.35);
    normal.setXYZ(i, normal.getX(i) / wide, 0, normal.getZ(i) / thick);
  }
  tube.normalizeNormals();
  return tube.scale(1 / scale, 1 / scale, 1 / scale);
}

/** A pose object, or the library pose of an id. */
function resolvePose(pose) {
  if (typeof pose !== 'string') return pose;
  const found = getPose(pose);
  if (found.id !== pose) throw new Error(`Unknown pose "${pose}"`); // getPose falls back to another
  return found;
}

/**
 * One of Toma's hands (ARCHITECTURE §6.1). The rig is a right hand; the left one hangs under a
 * group mirrored across the world's YZ plane. The API takes and returns true world coordinates.
 */
export class Hand {
  constructor({ side, game }) {
    this.side = side;
    this.holding = null;
    this.wrist = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    /** World cm, added to where the aim puts the hand, at once (written by the grab system). */
    this.offset = new THREE.Vector3();
    /** How far this frame's `tilt` turned it, world. */
    this.tilted = new THREE.Quaternion();
    this.config = game.config;
    this.camera = game.camera;
    this._sign = side === 'left' ? -1 : 1;

    this.material = game.handLook.createMaterial(side);
    this.rig = new HandRig({ material: this.material, resolution: this.config.handResolution });
    this.rig.object.scale.setScalar(this.config.handScale);
    this.wristMesh = new THREE.Mesh(wristGeometry(this.config.handScale), this.material);
    this.rig.object.add(this.wristMesh);
    this.mirror = new THREE.Group();
    this.mirror.name = `hand-${side}`;
    this.mirror.scale.x = this._sign;
    this.mirror.add(this.rig.object);
    this._fadeWrist = game.handLook.fadeWrist;
    game.world.add(this.mirror);
    this.mirror.updateMatrixWorld(true); // the rig's own updates start below the mirror
    this.mirror.traverse((o) => {
      o.layers.set(HANDS_LAYER);
      o.frustumCulled = false;
    });

    this._poser = new HandPoser(this.rig.skeleton);
    this._grasp = null;
    const [x, y, z] = this.config.hand.rest;
    this._goal = new THREE.Vector3(x * this._sign, y, z);
    this._aim = this._goal.clone();
    this._fresh = true;
    this.setPose('palm-down');
  }

  aim(point) {
    this._goal.copy(point);
  }

  setPose(pose, { duration = 0.18 } = {}) {
    this._poser.setPose(resolvePose(pose), duration);
  }

  setFacing(root) {
    this._poser.setFacing(root);
  }

  setGrasp(g) {
    this._grasp = g;
    this._poser.setGrasp(g);
  }

  setJoints(partial) {
    this._poser.setJoints(partial);
  }

  snap() {
    this._poser.finish();
    this._aim.copy(this._goal);
    this.velocity.set(0, 0, 0);
    this._fresh = false;
    this._place(0);
  }

  /** The next update puts it where it is asked to be then, as the first one does: for a cut. */
  cut() {
    this._fresh = true;
  }

  update(dt) {
    if (this._fresh) this.snap(); // the first frame shows the hand where it was asked to be
    if (dt > 0) {
      const before = _spot.copy(this._aim);
      this._aim.lerp(this._goal, 1 - Math.exp(-this.config.hand.follow * dt));
      this.velocity.subVectors(this._aim, before).divideScalar(dt);
    }
    this._place(dt);
  }

  /** Pose, skin, put the hotspot on the smoothed aim, then where it ends. */
  _place(dt) {
    const { object } = this.rig;
    this._poser.update(dt);
    object.quaternion.copy(this._poser.facing);
    this.tilted.identity();
    object.position.set(0, 0, 0);
    this.rig.update();
    _spot.set(0, 0, 0);
    for (const [name, weight] of this._poser.hotspots) _spot.addScaledVector(this.markerWorld(name, _marker), weight);
    object.position.subVectors(this._aim, _spot).add(this.offset);
    object.position.x *= this._sign; // world → the mirrored group's frame
    object.updateMatrixWorld(true);
    this._end();
  }

  /** Move the whole hand by `way`, world, for this frame. */
  nudge(way) {
    const { object } = this.rig;
    object.position.x += way.x * this._sign;
    object.position.y += way.y;
    object.position.z += way.z;
    object.updateMatrixWorld(true);
    this._end();
  }

  /** Turn the whole hand around `pivot`, both world, for this frame. */
  tilt(pivot, quaternion) {
    const { object } = this.rig;
    const s = this._sign;
    _spot.setFromMatrixPosition(object.matrixWorld).sub(pivot).applyQuaternion(quaternion).add(pivot);
    object.position.set(_spot.x * s, _spot.y, _spot.z);
    this.tilted.copy(quaternion);
    object.quaternion.premultiply(_quaternion.set(quaternion.x, quaternion.y * s, quaternion.z * s, quaternion.w)); // seen in the mirror
    object.updateMatrixWorld(true);
    this._end();
  }

  /** The point its pose puts where it was aimed, as it follows. */
  get at() {
    return this._aim;
  }

  /** Where it ends, at the wrist, as the eye sees it now. */
  _end() {
    const { object } = this.rig;
    this.wrist.setFromMatrixPosition(object.matrixWorld);
    this.camera.updateMatrixWorld();
    const [x, y, z] = this.config.hand.from;
    this.camera.localToWorld(_from.set(x * this._sign, y, z));
    this._fadeWrist(this.side, { wrist: this.wrist, forward: _y.setFromMatrixColumn(object.matrixWorld, 1).normalize(), from: _from });
  }

  markerWorld(name, target = new THREE.Vector3()) {
    return this.rig.getMarkerWorld(name, target);
  }

  gripMatrix(target = new THREE.Matrix4()) {
    const m = this.rig.object.matrixWorld;
    _y.setFromMatrixColumn(m, 1).normalize();
    _z.setFromMatrixColumn(m, 2).normalize();
    _x.crossVectors(_y, _z);
    return target.makeBasis(_x, _y, _z).setPosition(this.markerWorld('palm_center', _marker));
  }

  state() {
    return {
      side: this.side,
      pose: this._poser.pose.id,
      grasp: this._grasp,
      aim: rounded(this._goal),
      wrist: rounded(this.wrist),
      holding: this.holding,
    };
  }
}
