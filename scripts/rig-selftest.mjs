#!/usr/bin/env node
/**
 * Rig self-test in plain node (no browser):
 *
 *   node scripts/rig-selftest.mjs
 *
 * - Joint angles: anglesToQuaternion → quaternionToAngles returns the same [flex, spread, twist]
 *   for every joint across its JOINT_LIMITS (grid + random samples, flex past 90 included). At
 *   flex exactly ±90 (gimbal lock) only spread ± twist is defined: the rotation must match, and
 *   the triple must come back exactly when the original is passed as the hint.
 * - Facing: facingToQuaternion → quaternionToFacing round-trips every root with |pitch| < 90
 *   (yaw and roll anywhere), and any root at all when it is passed as the hint.
 * - Skin: no weight jump across the thumb/palm seam; index_cmc motion does not tear it.
 * - Markers: every HandRig marker stays on the skinned surface (cupped palm, fist); derived markers
 *   (the pinch point) are the midpoint of their two.
 *
 * Exits with code 1 if any check fails.
 */
import * as THREE from 'three';
import { anglesToQuaternion, quaternionToAngles, facingToQuaternion, quaternionToFacing, HandSkeleton } from '../src/rig/skeleton.js';
import { BONES, BONE_MAP, FINGERS, JOINTS } from '../src/rig/spec.js';

let failures = 0;
function check(label, ok, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
}

const wrap180 = (a) => a - 360 * Math.ceil((a - 180) / 360);
const angleDiff = (a, b) => Math.max(...a.map((v, i) => Math.abs(wrap180(v - b[i]))));
/** Angle (degrees) of the rotation between two unit quaternions, accurate near zero. */
function rotationDiff(qa, qb) {
  const s = Math.sign(qa.dot(qb)) || 1;
  const d = Math.hypot(qa.x - s * qb.x, qa.y - s * qb.y, qa.z - s * qb.z, qa.w - s * qb.w);
  return (4 * Math.asin(Math.min(1, d / 2))) / (Math.PI / 180);
}

/** Deterministic random numbers (mulberry32), so a failure reproduces. */
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Joint angles ---------------------------------------------------------------------------
{
  const TOL = 1e-6;
  const rand = random(1);
  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const out = [0, 0, 0];
  const skeleton = new HandSkeleton();
  for (const name of JOINTS) {
    const limits = BONE_MAP.get(name).limits;
    const samples = [];
    const steps = 8;
    const axis = (k, i) => limits[k][0] + ((limits[k][1] - limits[k][0]) * i) / steps;
    for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps; j++) for (let k = 0; k <= steps; k++) samples.push([axis(0, i), axis(1, j), axis(2, k)]);
    for (let i = 0; i < 3000; i++) samples.push(limits.map(([lo, hi]) => lo + (hi - lo) * rand()));
    for (const flex of [89, 89.9, 89.999, 90.001, 90.1, 91, -89.999]) {
      if (flex >= limits[0][0] && flex <= limits[0][1]) samples.push([flex, limits[1][1] * 0.7, limits[2][0] * 0.6]);
    }
    let worstAngle = 0;
    let worstRotation = 0;
    let worstSample = null;
    let lockSamples = 0;
    let lockWorst = 0;
    for (const a of samples) {
      anglesToQuaternion(a, q);
      quaternionToAngles(q, out);
      worstRotation = Math.max(worstRotation, rotationDiff(q, anglesToQuaternion(out, q2)));
      if (Math.abs(Math.abs(a[0]) - 90) < 1e-7) {
        // Gimbal lock: the triple is not unique; with the original as hint it must come back.
        lockSamples++;
        lockWorst = Math.max(lockWorst, angleDiff(a, quaternionToAngles(q, out, a)));
        continue;
      }
      const d = angleDiff(a, out);
      if (d > worstAngle) {
        worstAngle = d;
        worstSample = [a, [...out]];
      }
    }
    // The skeleton's own accessor (default hint: bind) agrees, near the flex limit (off the lock).
    const mid = [limits[0][1] - 3, limits[1][0], limits[2][1]];
    skeleton.setJointAngles(name, mid);
    const back = skeleton.getJointAngles(name, [0, 0, 0]);
    check(
      `angles round-trip ${name.padEnd(10)} flex [${limits[0]}] spread [${limits[1]}] twist [${limits[2]}]`,
      worstAngle < TOL && worstRotation < TOL && lockWorst < TOL && angleDiff(mid, back) < TOL,
      `${samples.length} samples, worst ${worstAngle.toExponential(1)}°, rotation ${worstRotation.toExponential(1)}°` +
        (lockSamples ? `, ${lockSamples} at lock (hinted ${lockWorst.toExponential(1)}°)` : '') +
        (worstAngle >= TOL ? `, ${JSON.stringify(worstSample)}` : ''),
    );
  }
}

// ---- Facing ---------------------------------------------------------------------------------
{
  const TOL = 1e-6;
  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const out = [0, 0, 0];
  let n = 0;
  let worst = 0;
  let worstRotation = 0;
  let worstHinted = 0;
  let worstSample = null;
  for (let pitch = -85; pitch <= 85; pitch += 17) {
    for (let yaw = -180; yaw <= 180; yaw += 15) {
      for (let roll = -180; roll <= 180; roll += 20) {
        const r = [pitch, yaw, roll];
        facingToQuaternion(r, q);
        quaternionToFacing(q, out);
        n++;
        worstRotation = Math.max(worstRotation, rotationDiff(q, facingToQuaternion(out, q2)));
        if (Math.abs(Math.abs(yaw) - 90) < 1e-7) continue; // lock: pitch ± roll only
        const d = angleDiff(r, out);
        if (d > worst) {
          worst = d;
          worstSample = [r, [...out]];
        }
      }
    }
  }
  check('facing round-trip |pitch| < 90, any yaw/roll', worst < TOL && worstRotation < TOL, `${n} roots, worst ${worst.toExponential(1)}°, rotation ${worstRotation.toExponential(1)}°${worst >= TOL ? `, ${JSON.stringify(worstSample)}` : ''}`);
  for (const r of [[0, 180, 0], [-30, 150, -20], [10, 180, 5], [120, 30, 0], [-170, 95, 160], [40, 90, 10], [0, -90, 30]]) {
    facingToQuaternion(r, q);
    worstHinted = Math.max(worstHinted, angleDiff(r, quaternionToFacing(q, out, r)));
  }
  check('facing round-trip with the root as hint (|pitch| > 90, yaw ±90)', worstHinted < TOL, `worst ${worstHinted.toExponential(1)}°`);
  facingToQuaternion([0, 180, 0], q);
  check('palm-to-camera root [0, 180, 0] decodes as yaw 180', angleDiff([0, 180, 0], quaternionToFacing(q, out)) < TOL, JSON.stringify(out.map((v) => +v.toFixed(6))));
}

// ---- Skinned rig ----------------------------------------------------------------------------
{
  const { HandRig } = await import('../src/rig/HandRig.js');
  const info = console.info;
  console.info = () => {};
  const rig = new HandRig();
  console.info = info;
  const geometry = rig.mesh.geometry;
  const index = geometry.index.array;
  const part = geometry.attributes.partId.array;
  const skinIndex = geometry.attributes.skinIndex.array;
  const skinWeight = geometry.attributes.skinWeight.array;
  const rest = rig.skinner.restPositions;
  const pos = geometry.attributes.position.array;
  const B = BONES.length;
  const count = rest.length / 3;
  const W = new Float32Array(count * B);
  for (let v = 0; v < count; v++) for (let m = 0; m < 4; m++) W[v * B + skinIndex[v * 4 + m]] += skinWeight[v * 4 + m];
  const isSeam = (a, b) => (part[a] === 0 && part[b] === 1) || (part[a] === 1 && part[b] === 0);

  let jump = 0;
  for (let t = 0; t < index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = index[t + e];
      const b = index[t + ((e + 1) % 3)];
      if (!isSeam(a, b)) continue;
      let d = 0;
      for (let j = 0; j < B; j++) d += Math.abs(W[a * B + j] - W[b * B + j]);
      jump = Math.max(jump, d);
    }
  }
  check('thumb/palm seam: weight jump across one edge (L1)', jump < 0.4, jump.toFixed(3));

  const all = (a) => Object.fromEntries(FINGERS.map((f) => [`${f}_cmc`, a]));
  for (const [label, joints] of [
    ['index_cmc [20,0,0]', { index_cmc: [20, 0, 0] }],
    ['index_cmc [-5,0,0]', { index_cmc: [-5, 0, 0] }],
    ['all cmc [30,6,10]', all([30, 6, 10])],
  ]) {
    rig.applyPose({ root: [0, 0, 0], joints });
    let grown = 0;
    for (let t = 0; t < index.length; t += 3) {
      for (let e = 0; e < 3; e++) {
        const a = index[t + e];
        const b = index[t + ((e + 1) % 3)];
        if (!isSeam(a, b)) continue;
        const l0 = Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]);
        const l1 = Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);
        if (l1 - l0 > 1) grown++;
      }
    }
    check(`thumb/palm seam stays closed under ${label}`, grown === 0, `${grown} edges grown > 1 u`);
  }

  // Markers vs the skinned surface (closest point on the mesh).
  const tri = new THREE.Triangle();
  const closest = new THREE.Vector3();
  const p = new THREE.Vector3();
  const surfaceDistance = (point) => {
    let d0 = Infinity;
    for (let v = 0; v < count; v++) d0 = Math.min(d0, (pos[v * 3] - point.x) ** 2 + (pos[v * 3 + 1] - point.y) ** 2 + (pos[v * 3 + 2] - point.z) ** 2);
    const r2 = (Math.sqrt(d0) + 2) ** 2;
    let best = Math.sqrt(d0);
    for (let t = 0; t < index.length; t += 3) {
      const a = index[t];
      if ((pos[a * 3] - point.x) ** 2 + (pos[a * 3 + 1] - point.y) ** 2 + (pos[a * 3 + 2] - point.z) ** 2 > r2) continue;
      tri.a.fromArray(pos, a * 3);
      tri.b.fromArray(pos, index[t + 1] * 3);
      tri.c.fromArray(pos, index[t + 2] * 3);
      best = Math.min(best, tri.closestPointToPoint(point, closest).distanceTo(point));
    }
    return best;
  };
  const fist = {
    ...Object.fromEntries(FINGERS.flatMap((f) => [[`${f}_mcp`, [100, 0, 0]], [`${f}_pip`, [115, 0, 0]], [`${f}_dip`, [90, 0, 0]]])),
    thumb_cmc: [60, -40, 50],
    thumb_mcp: [60, 0, 0],
    thumb_ip: [80, 0, 0],
  };
  for (const [label, joints, tol] of [
    ['bind', {}, 0.05],
    ['all cmc [30,0,0] (cupped)', all([30, 0, 0]), 0.1],
    ['fist + cmc [20,3,5]', { ...fist, ...all([20, 3, 5]) }, 0.6],
  ]) {
    rig.applyPose({ root: [0, 0, 0], joints });
    let worst = 0;
    let worstName = '';
    for (const [name, marker] of Object.entries(rig.skeleton.markers)) {
      if (marker.between) continue; // derived (the pinch point): checked below
      const d = surfaceDistance(rig.getMarkerWorld(name, p));
      if (d > worst) {
        worst = d;
        worstName = name;
      }
    }
    check(`markers on the skinned surface: ${label}`, worst < tol, `worst ${worst.toFixed(3)} u at ${worstName}`);
    // Derived markers: the midpoint of their two, on the skinned rig and on the rigid skeleton.
    let off = 0;
    for (const [name, { between }] of Object.entries(rig.skeleton.markers)) {
      if (!between) continue;
      const mid = rig.getMarkerWorld(between[0], new THREE.Vector3()).add(rig.getMarkerWorld(between[1], new THREE.Vector3())).multiplyScalar(0.5);
      off = Math.max(off, rig.getMarkerWorld(name, p).distanceTo(mid));
      const rigid = rig.skeleton.getMarker(between[0], new THREE.Vector3()).add(rig.skeleton.getMarker(between[1], new THREE.Vector3())).multiplyScalar(0.5);
      off = Math.max(off, rig.skeleton.getMarker(name, p).distanceTo(rigid));
    }
    check(`derived markers are midpoints: ${label}`, off < 1e-9, `off by ${off.toExponential(1)} u`);
  }
}

console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exitCode = failures ? 1 : 0;
