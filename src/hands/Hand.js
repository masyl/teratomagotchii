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
const _elbow = new THREE.Vector3();
const _grip = new THREE.Matrix4();
const _quaternion = new THREE.Quaternion();

const rounded = (v) => v.toArray().map((n) => Math.round(n * 1000) / 1000);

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
    this.mirror = new THREE.Group();
    this.mirror.name = `hand-${side}`;
    this.mirror.scale.x = this._sign;
    this.mirror.add(this.rig.object);
    this.forearm = game.handLook.createForearm(side);
    game.world.add(this.mirror, this.forearm.object);
    this.mirror.updateMatrixWorld(true); // the rig's own updates start below the mirror
    for (const root of [this.mirror, this.forearm.object]) {
      root.traverse((o) => {
        o.layers.set(HANDS_LAYER);
        o.frustumCulled = false;
      });
    }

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

  /** Pose, skin, put the hotspot on the smoothed aim, then the forearm. */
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
    this._arm();
  }

  /** Move the whole hand by `way`, world, for this frame. */
  nudge(way) {
    const { object } = this.rig;
    object.position.x += way.x * this._sign;
    object.position.y += way.y;
    object.position.z += way.z;
    object.updateMatrixWorld(true);
    this._arm();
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
    this._arm();
  }

  /** The point its pose puts where it was aimed, as it follows. */
  get at() {
    return this._aim;
  }

  _arm() {
    const { object } = this.rig;
    this.wrist.setFromMatrixPosition(object.matrixWorld);
    this.camera.updateMatrixWorld();
    const [x, y, z] = this.config.elbow;
    this.camera.localToWorld(_elbow.set(x * this._sign, y, z));
    _quaternion.setFromRotationMatrix(this.gripMatrix(_grip));
    this.forearm.update({ wrist: this.wrist, elbow: _elbow, handQuaternion: _quaternion });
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
