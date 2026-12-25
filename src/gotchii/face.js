import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { direction, makeAnchor, updateAnchor } from './shape.js';

/** Two unequal eyes, a small mouth with one tooth, and drool. Nothing here draws an emotion. */

export const EYES = [
  { dir: direction(-21, 29), radius: 2.05, droop: 0, lag: 1.1 },
  { dir: direction(24, 33), radius: 1.4, droop: 9, lag: 2.3 },
];
export const MOUTH = direction(4, 6);
const DEG = Math.PI / 180;
const FORWARD = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);
/** How far a pupil turns from the middle of its eye. */
export const GAZE_LIMIT = 34 * DEG;
/** Turns of a lid; `roll` lowers its outer corner, or a half-shut eye would scowl. */
export const LID = { open: -52, tired: 3, shut: 86, roll: 15 };
const DROOL_STEPS = 6;

/** `tones`: skinTones(), live. */
export function createFace(shape, tones) {
  const group = new THREE.Group();
  const lidMaterial = worldMaterial();
  const white = worldMaterial({ color: '#f7f1e6', emissive: '#3a3634' });
  const black = worldMaterial({ color: '#121212' }); // neutral: a tint turns into stray pixels once posterised
  const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  const basis = new THREE.Matrix4();
  const x = new THREE.Vector3();
  const y = new THREE.Vector3();
  const v = new THREE.Vector3();
  const inverse = new THREE.Quaternion();
  const turn = new THREE.Quaternion();

  /** Puts `object` on its anchor, its +Z out of the skin and its +Y up. */
  function seat(object, anchor, sink) {
    const { position, normal, size } = shape.surface(anchor);
    x.crossVectors(UP, normal);
    if (x.lengthSq() < 1e-4) x.set(1, 0, 0);
    x.normalize();
    y.crossVectors(normal, x);
    object.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, normal));
    object.position.copy(position).addScaledVector(normal, -sink * size);
    object.scale.setScalar(Math.max(size, 1e-3));
    object.visible = size > 0.04;
    return size;
  }

  const eyes = EYES.map(({ dir, radius, droop, lag }) => {
    const eye = new THREE.Group();
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.04, 10, 3, 0, Math.PI * 2, 0, 0.7).rotateX(Math.PI / 2), black);
    pupil.name = 'pupil';
    const shine = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.36, radius * 0.36, 0.2), glint);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.13, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), lidMaterial);
    lid.rotation.order = 'ZXY';
    lid.rotation.z = -Math.sign(dir.x) * LID.roll * DEG;
    eye.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), white), pupil, shine, lid);
    group.add(eye);
    return { eye, pupil, shine, lid, radius, droop, lag, anchor: makeAnchor(dir), gaze: new THREE.Vector3(0, 0.45, 0.9).normalize(), close: 0 };
  });

  // The mouth: domes pressed flat on the skin, a tooth that never quite fits.
  const mouth = new THREE.Group();
  const dome = (material) => new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), material);
  const lip = dome(worldMaterial());
  const hole = dome(worldMaterial({ color: '#3a1220' }));
  const tongue = dome(worldMaterial({ color: '#b8455c' }));
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 0.5), worldMaterial({ color: '#fbf3d6', emissive: '#3d3a2c' }));
  mouth.add(lip, hole, tongue, tooth);
  group.add(mouth);
  const mouthAnchor = makeAnchor(MOUTH);

  const drool = createDrool(shape, group);

  return {
    group,
    mouthAnchor,
    /**
     * lids: per eye, 0 as open as fatigue lets it … 1 shut; wide: 0..1 eyes bulge; open: the mouth, 0..1;
     * hooded: something lies over his eyes; masked: over his mouth; goals: per eye, the direction it drifts to (object frame).
     */
    update(dt, { fatigue, hunger, lids, wide, open, hooded = false, masked = false, goals, skinTint, time, visible }) {
      group.visible = visible;
      if (!visible) return;
      lidMaterial.color.copy(skinTint).multiplyScalar(0.9);
      eyes.forEach((e, i) => {
        seat(e.eye, e.anchor, e.radius * (0.42 - 0.3 * wide));
        if (hooded) e.eye.visible = false;
        e.eye.scale.multiplyScalar(1 + 0.14 * wide);
        e.gaze.lerp(goals[i], 1 - Math.exp(-e.lag * dt)).normalize();
        v.copy(e.gaze).applyQuaternion(inverse.copy(e.eye.quaternion).invert());
        const angle = v.angleTo(FORWARD);
        if (angle > GAZE_LIMIT) v.lerp(FORWARD, 1 - GAZE_LIMIT / angle).normalize();
        e.pupil.quaternion.copy(turn.setFromUnitVectors(FORWARD, v));
        // The glint stays up and left of the pupil's middle.
        e.shine.position.set(v.x - 0.26, v.y + 0.3, v.z).normalize().multiplyScalar(e.radius * 1.06);
        e.shine.quaternion.copy(e.pupil.quaternion);
        const rest = lerp(LID.open, LID.tired + e.droop, clamp(fatigue ** 1.3)) - 14 * wide;
        e.lid.rotation.x = lerp(rest, LID.shut, clamp(lids[i])) * DEG;
        // The glint is off once the lid's edge comes down to it.
        e.shine.visible = Math.asin(e.shine.position.y / (e.radius * 1.06)) + 0.2 < -e.lid.rotation.x;
      });

      lip.material.color.copy(tones.lip);
      const size = seat(mouth, mouthAnchor, 0.1);
      mouth.visible = !masked;
      const height = lerp(0.42, 1.75, open);
      const width = lerp(1.35, 1.6, open);
      hole.scale.set(width, height, 0.5);
      lip.scale.set(width + 0.35, height + 0.42, 0.36);
      tongue.visible = open > 0.3;
      tongue.scale.set(width * 0.66, height * 0.45, 0.62);
      tongue.position.set(-0.1, -height * 0.5, 0.05);
      tooth.position.set(0.55, height - 0.5, 0.42);
      tooth.rotation.z = 0.12;

      drool({ hunger, open, masked, time, size });
    },
  };
}

/** Drool: a ribbon that runs down the skin from a corner of the mouth, and its drop, added to `group` → what moves it, each frame; `size`: 0 while he is drawn in; `from`: the place of the mouth. */
export function createDrool(shape, group) {
  const droolMaterial = worldMaterial({ color: '#d5e6b8', emissive: '#3c4a2a' });
  droolMaterial.side = THREE.DoubleSide;
  const ribbon = new THREE.BufferGeometry();
  const ribbonAt = new THREE.BufferAttribute(new Float32Array(DROOL_STEPS * 6), 3).setUsage(THREE.DynamicDrawUsage);
  ribbon.setAttribute('position', ribbonAt);
  ribbon.setIndex(Array.from({ length: DROOL_STEPS - 1 }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]).flat());
  const drool = new THREE.Mesh(ribbon, droolMaterial);
  drool.frustumCulled = false;
  const drop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), droolMaterial);
  drool.name = drop.name = 'drool';
  group.add(drool, drop);
  const droolAnchor = makeAnchor(MOUTH);
  const v = new THREE.Vector3();
  return ({ hunger, open, masked, time, size, from: [across, high] = [4, 6] }) => {
    // Drool lengthens, thins and snaps back in slow uneven pulls.
    const flow = masked ? 0 : clamp((hunger - 0.25) / 0.75) * size;
    drool.visible = drop.visible = flow > 0.05;
    if (!drool.visible) return;
    const reach = flow * (34 + 9 * Math.sin(time * 0.9) + 4 * Math.sin(time * 2.3));
    const corner = across - 9;
    for (let i = 0; i < DROOL_STEPS; i++) {
      const t = i / (DROOL_STEPS - 1);
      direction(corner - 2 * t, high - open * 8 - t * reach, droolAnchor.dir);
      shape.surface(updateAnchor(droolAnchor));
      const half = lerp(0.52, 0.34, t) * lerp(0.7, 1, flow);
      v.copy(droolAnchor.position).addScaledVector(droolAnchor.normal, lerp(0.65, 0.4, t));
      ribbonAt.setXYZ(2 * i, v.x - half, v.y, v.z);
      ribbonAt.setXYZ(2 * i + 1, v.x + half, v.y, v.z);
    }
    ribbonAt.needsUpdate = true;
    drop.position.copy(v);
    drop.scale.set(1, 1.3, 1).multiplyScalar(lerp(0.6, 1, flow));
  };
}
