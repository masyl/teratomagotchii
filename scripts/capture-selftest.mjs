#!/usr/bin/env node
/**
 * Capture self-test in plain node (no browser, no camera):
 *
 *   node scripts/capture-selftest.mjs [--verbose]
 *
 * Landmarks are made from our own rig: forward kinematics of a pose through HandSkeleton (bone
 * heads and tip markers mapped to MediaPipe's 21 points), turned by its `root`, scaled to metres
 * and moved, then given to the retargeter exactly as the camera path does (MediaPipe world axes →
 * fromMediaPipe → Retargeter.solve). Checks:
 *
 * - Horn's fit recovers a known rotation and scale.
 * - Exact round trip on random poses the camera can see (finger hinges without side bend, a twist
 *   only where a bend shows it, knuckle twist within ±10): every joint angle comes back.
 * - The authored poses: landmark error (u) after the recovered facing. The ones a camera can see
 *   come back within 0.5 u; those that use rig-only tricks (a twist of a straight digit, metacarpal
 *   spread) have their known budget; poses added since are reported, not gated.
 * - Invariance: the user's hand size and its place in front of the camera change no angle; a left
 *   hand (mirrored landmarks, handedness 'left') gives exactly the right hand's pose.
 * - Noise: Gaussian noise on every landmark (σ as a fraction of palm size, wrist → middle knuckle),
 *   one frame and the 10-frame average a capture takes; angle error per joint vs the truth.
 * - 1€ filter: a still noisy hand gets quieter, a turning one does not lag far behind.
 *
 * Exits with code 1 if any check fails.
 */
import * as THREE from 'three';
import { HandSkeleton, anglesToQuaternion, facingToQuaternion } from '../src/rig/skeleton.js';
import { FINGERS, JOINTS } from '../src/rig/spec.js';
import { POSES } from '../src/poses/index.js';
import { Retargeter, averagePoints, clampJoint, fromMediaPipe, horn, rigLandmarks, thumbTwistPrior, toMediaPipe } from '../src/capture/retarget.js';
import { PointSmoother } from '../src/capture/oneEuro.js';

const VERBOSE = process.argv.includes('--verbose');
const D2R = Math.PI / 180;
/** Metres per u: our palm (58.5 u, wrist → middle knuckle) at an adult's ~9.4 cm. */
const METRES = 0.094 / 58.5;
const PALM = 58.5;

let failures = 0;
function check(label, ok, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
}

const wrap180 = (a) => a - 360 * Math.ceil((a - 180) / 360);
/** Angle (degrees) of the rotation between two unit quaternions, accurate near zero. */
function rotationDiff(qa, qb) {
  const s = Math.sign(qa.dot(qb)) || 1;
  const d = Math.hypot(qa.x - s * qb.x, qa.y - s * qb.y, qa.z - s * qb.z, qa.w - s * qb.w);
  return (4 * Math.asin(Math.min(1, d / 2))) / D2R;
}
const quantile = (values, q) => {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1) + 0.5))];
};
const fmt = (v, d = 1) => v.toFixed(d).padStart(5);

/** Deterministic random numbers (mulberry32), so a failure reproduces. */
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gaussian(rand) {
  return Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
}

// ── Synthetic landmarks ─────────────────────────────────────────────────────────────────────────

const fk = new HandSkeleton();
const angles = (pose, name) => pose.joints?.[name] ?? [0, 0, 0];

/** The pose's 21 landmarks in the camera frame (u, wrist at the origin), after its facing. */
function cameraLandmarks(pose) {
  fk.reset();
  for (const name of JOINTS) fk.setJointAngles(name, angles(pose, name));
  fk.update();
  const q = facingToQuaternion(pose.root ?? [0, 0, 0]);
  return rigLandmarks(fk).map((p) => p.clone().applyQuaternion(q));
}

/** MediaPipe world landmarks of `pose` (m, y down, z away), at `scale` m per u, moved by `offset`. */
function mediapipeLandmarks(pose, { scale = METRES, offset = [0.012, -0.03, 0.02] } = {}) {
  const o = new THREE.Vector3(...offset);
  return toMediaPipe(cameraLandmarks(pose).map((p) => p.multiplyScalar(scale).add(o)));
}

const solver = new Retargeter();
/** Retarget MediaPipe world landmarks as the capture panel does. */
const solve = (mp, options) => solver.solve(fromMediaPipe(mp), options);

/** Largest landmark distance (u) between two poses, facing included. */
function landmarkError(a, b) {
  const pa = cameraLandmarks(a);
  const pb = cameraLandmarks(b);
  return Math.max(...pa.map((p, i) => p.distanceTo(pb[i])));
}

/** Per joint: |Δ| of each axis and the rotation between the two (degrees). */
function jointErrors(truth, got) {
  const out = {};
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  for (const name of JOINTS) {
    const a = angles(truth, name);
    const b = angles(got, name);
    out[name] = [...a.map((v, k) => Math.abs(wrap180(v - b[k]))), rotationDiff(anglesToQuaternion(a, qa), anglesToQuaternion(b, qb))];
  }
  return out;
}
const facingError = (a, b) => rotationDiff(facingToQuaternion(a.root), facingToQuaternion(b.root));

/**
 * A random pose the camera can recover exactly: finger PIP/DIP and thumb MCP/IP are pure hinges,
 * a digit's twist exists only where its chain bends ≥ 25° (else it is the solver's prior), MCP twist
 * only below flex 55 (near 90 only spread − twist shows), index/middle metacarpals rigid.
 */
function randomPose(rand) {
  const u = (lo, hi) => lo + (hi - lo) * rand();
  const joints = { ring_cmc: [u(0, 20), 0, 0], pinky_cmc: [u(0, 25), 0, 0] };
  for (const f of FINGERS) {
    if (rand() < 0.4) {
      joints[`${f}_mcp`] = [u(-20, 70), u(-22, 22), 0];
      joints[`${f}_pip`] = [u(0, 2), 0, 0];
      joints[`${f}_dip`] = [u(0, 2), 0, 0];
    } else {
      const flex = u(-10, 98);
      joints[`${f}_mcp`] = [flex, u(-22, 22), flex < 55 ? u(-9, 9) : 0];
      joints[`${f}_pip`] = [u(35, 110), 0, 0];
      joints[`${f}_dip`] = [u(5, 80), 0, 0];
    }
  }
  if (rand() < 0.3) {
    const flex = u(-15, 60);
    joints.thumb_cmc = [flex, u(-50, 50), thumbTwistPrior(flex)];
    joints.thumb_mcp = [u(0, 2), 0, 0];
    joints.thumb_ip = [u(0, 2), 0, 0];
  } else {
    joints.thumb_cmc = [u(-10, 70), u(-50, 50), u(-68, 25)];
    joints.thumb_mcp = [u(25, 70), 0, 0];
    joints.thumb_ip = [u(15, 85), 0, 0];
  }
  for (const name of Object.keys(joints)) joints[name] = clampJoint(name, joints[name]);
  return { id: 'random', root: [u(-70, 70), u(-180, 180), u(-180, 180)], joints };
}

const rand = random(7);
const RANDOM_POSES = Array.from({ length: 300 }, () => randomPose(rand));

/** Table of per-joint errors (median / p90 of each axis and the rotation) over many samples. */
function jointTable(title, samples) {
  console.log(`\n${title}`);
  console.log('joint          flex med/p90   spread med/p90   twist med/p90   rotation med/p90');
  const stats = {};
  for (const name of JOINTS) {
    const cols = [0, 1, 2, 3].map((k) => samples.map((s) => s[name][k]));
    stats[name] = cols.map((c) => [quantile(c, 0.5), quantile(c, 0.9)]);
    const cell = ([m, p]) => `${fmt(m)} /${fmt(p)}`;
    console.log(`${name.padEnd(14)} ${cell(stats[name][0])}   ${cell(stats[name][1])}     ${cell(stats[name][2])}    ${cell(stats[name][3])}`);
  }
  return stats;
}

// ── Horn ────────────────────────────────────────────────────────────────────────────────────────
{
  const r = random(3);
  let worst = 0;
  let worstScale = 0;
  for (let n = 0; n < 200; n++) {
    const q = new THREE.Quaternion(r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5).normalize();
    const s = 0.1 + r() * 3;
    const t = new THREE.Vector3(r(), r(), r());
    const model = Array.from({ length: 5 }, () => new THREE.Vector3(r() * 60, r() * 60, r() * 8));
    const data = model.map((m) => m.clone().applyQuaternion(q).multiplyScalar(s).add(t));
    const fit = horn(model, data, [1, 1, 1, 0.5, 0.25]);
    worst = Math.max(worst, rotationDiff(fit.q, q));
    worstScale = Math.max(worstScale, Math.abs(fit.scale / s - 1));
  }
  check('Horn fit: rotation and scale recovered', worst < 1e-6 && worstScale < 1e-9, `rotation ${worst.toExponential(1)}°, scale ${worstScale.toExponential(1)}`);
}

// ── Exact round trip ────────────────────────────────────────────────────────────────────────────
{
  const samples = [];
  let facing = 0;
  let landmarks = 0;
  for (const pose of RANDOM_POSES) {
    const got = solve(mediapipeLandmarks(pose));
    samples.push(jointErrors(pose, got));
    facing = Math.max(facing, facingError(pose, got));
    landmarks = Math.max(landmarks, landmarkError(pose, got));
  }
  if (VERBOSE) jointTable('Exact round trip, 300 random poses the camera can see (degrees):', samples);
  const worst = Math.max(...samples.flatMap((s) => JOINTS.map((name) => s[name][3])));
  const worstJoint = JOINTS.reduce((a, name) => (Math.max(...samples.map((s) => s[name][3])) > Math.max(...samples.map((s) => s[a][3])) ? name : a));
  check('exact round trip: every joint comes back', worst < 0.05, `worst rotation ${worst.toFixed(4)}° (${worstJoint})`);
  check('exact round trip: facing', facing < 0.01, `${facing.toFixed(4)}°`);
  check('exact round trip: landmarks', landmarks < 0.01, `${landmarks.toFixed(4)} u`);
  const lm = RANDOM_POSES.slice(0, 50).map((pose) => fromMediaPipe(mediapipeLandmarks(pose)));
  const t0 = performance.now();
  for (let n = 0; n < 4; n++) for (const points of lm) solver.solve(points);
  console.log(`     ${((performance.now() - t0) / 200).toFixed(2)} ms per solve (node)`);
}

// ── Authored poses ──────────────────────────────────────────────────────────────────────────────
{
  /**
   * Poses whose landmarks cannot come back exactly, and why (their error budget in u). Everything
   * else must be within 0.5 u.
   */
  const KNOWN = {
    'loser-l': [3, 'ring_cmc/pinky_cmc spread'],
    'finger-gun': [3, 'ring_cmc/pinky_cmc spread'],
    'hook-nine': [7, 'index PIP twist 10: the captured knuckle twist stops at ±10'],
    peace: [3, 'pinky_cmc spread 3'],
    pointer: [3, 'metacarpal spread'],
    horns: [6, 'thumb_mcp twist 30 turns the IP out of the hinge plane'],
    'point-up': [6, 'thumb_mcp twist 30 turns the IP out of the hinge plane'],
    'corna-down': [6, 'thumb_mcp twist 30 turns the IP out of the hinge plane'],
    'three-finger-salute': [4.5, 'pinky_cmc spread 6, pinky MCP at the lock'],
    pinched: [11, 'metacarpal spread and twist cup the bud (rig only)'],
    'pinch-drag': [Infinity, 'index_cmc 18: a rig trick for the short thumb (reported only)'],
  };
  /** Poses the camera sees exactly (no rig-only trick): within 0.5 u. */
  const EXACT = [
    'fist', 'fuck-you', 'stop', 'call-me', 'wave', 'raised-back', 'splayed', 'vulcan', 'love-you', 'point-right',
    'point-left', 'point-down', 'point-at-you', 'thumbs-up', 'thumbs-down', 'oncoming-fist', 'palm-up', 'rightwards', 'pinky-up',
  ];
  console.log('\nAuthored poses: landmark error after the recovered facing (u), facing error (°)');
  const bad = [];
  const added = [];
  for (const pose of POSES) {
    const got = solve(mediapipeLandmarks(pose));
    const err = landmarkError(pose, got);
    const fe = facingError(pose, got);
    const [budget, why] = KNOWN[pose.id] ?? (EXACT.includes(pose.id) ? [0.5, ''] : [Infinity, 'added since: reported only']);
    if (budget === Infinity && !KNOWN[pose.id]) added.push(pose.id);
    const ok = err <= budget;
    if (!ok) bad.push(`${pose.id} ${err.toFixed(2)} u > ${budget}`);
    if (VERBOSE || why || !ok) console.log(`  ${ok ? '  ' : '✗ '}${pose.id.padEnd(20)} ${fmt(err, 2)} u  ${fmt(fe, 1)}°  ${why}`);
  }
  check('authored poses within their landmark budget', !bad.length, bad.join('; ') || `${EXACT.length} exact within 0.5 u${added.length ? `, ${added.length} new reported` : ''}`);
}

// ── Invariance ──────────────────────────────────────────────────────────────────────────────────
{
  let scaleWorst = 0;
  let mirrorWorst = 0;
  for (const pose of RANDOM_POSES.slice(0, 60)) {
    const a = solve(mediapipeLandmarks(pose));
    const b = solve(mediapipeLandmarks(pose, { scale: METRES * 0.6, offset: [-0.2, 0.1, -0.4] }));
    // A left hand: the right hand's landmarks mirrored in X (MediaPipe x is the camera's x).
    const left = mediapipeLandmarks(pose).map((p) => ({ x: -p.x, y: p.y, z: p.z }));
    const c = solve(left, { handedness: 'left' });
    for (const name of JOINTS) {
      for (let k = 0; k < 3; k++) {
        scaleWorst = Math.max(scaleWorst, Math.abs(a.joints[name][k] - b.joints[name][k]));
        mirrorWorst = Math.max(mirrorWorst, Math.abs(a.joints[name][k] - c.joints[name][k]));
      }
    }
    for (let k = 0; k < 3; k++) mirrorWorst = Math.max(mirrorWorst, Math.abs(a.root[k] - c.root[k]));
  }
  check('hand size and place change no angle', scaleWorst < 1e-6, `${scaleWorst.toExponential(1)}°`);
  check('a left hand (mirrored, handedness left) gives the right hand pose', mirrorWorst < 1e-6, `${mirrorWorst.toExponential(1)}°`);
}

// ── Noise ───────────────────────────────────────────────────────────────────────────────────────
{
  const r = random(11);
  const noisy = (mp, sigma) => {
    const s = sigma * PALM * METRES;
    return mp.map((p) => ({ x: p.x + s * gaussian(r), y: p.y + s * gaussian(r), z: p.z + s * gaussian(r) }));
  };
  /**
   * Gates per joint group: median of the rotation error (degrees). The 10-frame average is what a
   * capture takes (0.4 s at 30 fps after the 1€ filter); one frame is the live glove.
   */
  const LEVELS = [
    { label: 'σ 1 %, one frame', sigma: 0.01, frames: 1, gate: { finger: 6, thumb: 8, facing: 3 } },
    { label: 'σ 3 %, one frame', sigma: 0.03, frames: 1, gate: { finger: 16, thumb: 20, facing: 8 } },
    { label: 'σ 3 %, 10 frames averaged', sigma: 0.03, frames: 10, gate: { finger: 6, thumb: 8, facing: 3 } },
    { label: 'σ 5 %, 10 frames averaged', sigma: 0.05, frames: 10, gate: { finger: 9, thumb: 12, facing: 5 } },
  ];
  const poses = RANDOM_POSES.slice(0, 120);
  console.log('\nNoise: rotation error per joint group vs the truth, median / p90 (degrees); tip error (u)');
  for (const level of LEVELS) {
    const samples = [];
    const facing = [];
    const tips = [];
    for (const pose of poses) {
      const mp = mediapipeLandmarks(pose);
      for (let trial = 0; trial < 3; trial++) {
        const frames = Array.from({ length: level.frames }, () => noisy(mp, level.sigma));
        const got = solve(averagePoints(frames));
        samples.push(jointErrors(pose, got));
        facing.push(facingError(pose, got));
        const a = cameraLandmarks(pose);
        const b = cameraLandmarks(got);
        for (const i of [4, 8, 12, 16, 20]) tips.push(a[i].distanceTo(b[i]));
      }
    }
    const group = (filter) => samples.flatMap((s) => JOINTS.filter(filter).map((name) => s[name][3]));
    const fingers = group((n) => !n.startsWith('thumb') && !n.endsWith('_cmc'));
    const thumb = group((n) => n.startsWith('thumb'));
    const med = { finger: quantile(fingers, 0.5), thumb: quantile(thumb, 0.5), facing: quantile(facing, 0.5) };
    console.log(
      `  ${level.label.padEnd(28)} facing ${fmt(med.facing)} /${fmt(quantile(facing, 0.9))}   fingers ${fmt(med.finger)} /${fmt(quantile(fingers, 0.9))}   thumb ${fmt(med.thumb)} /${fmt(quantile(thumb, 0.9))}   tips ${fmt(quantile(tips, 0.5))} /${fmt(quantile(tips, 0.9))} u`,
    );
    const capture = level.sigma === 0.03 && level.frames === 10;
    if (VERBOSE || capture) {
      const stats = jointTable(`Per joint, ${level.label} (degrees):`, samples);
      // A capture (0.4 s averaged) at MediaPipe-like noise: every joint within 8° (median) and 16° (p90).
      if (capture) {
        const over = JOINTS.filter((name) => stats[name][3][0] > 8 || stats[name][3][1] > 16);
        const worst = JOINTS.reduce((a, b) => (stats[b][3][0] > stats[a][3][0] ? b : a));
        const cell = (n) => `${n} ${stats[n][3].map((v) => v.toFixed(1)).join(' / ')}`;
        check('noise σ 3 %, 10 frames: every joint within 8° median / 16° p90', !over.length, over.map(cell).join(', ') || `worst ${cell(worst)}`);
      }
    }
    const over = Object.entries(level.gate).filter(([k, g]) => med[k] > g);
    check(`noise ${level.label}: medians within gates`, !over.length, over.map(([k, g]) => `${k} ${med[k].toFixed(1)} > ${g}`).join(', ') || Object.entries(level.gate).map(([k, g]) => `${k} ≤ ${g}`).join(', '));
  }
}

// ── 1€ filter ───────────────────────────────────────────────────────────────────────────────────
{
  const r = random(5);
  const pose = POSES.find((p) => p.id === 'peace');
  const mp = mediapipeLandmarks(pose);
  const s = 0.03 * PALM * METRES;
  const smoother = new PointSmoother(21);
  let raw = 0;
  let filtered = 0;
  let n = 0;
  for (let frame = 0; frame < 90; frame++) {
    const noisy = mp.map((p) => ({ x: p.x + s * gaussian(r), y: p.y + s * gaussian(r), z: p.z + s * gaussian(r) }));
    const out = smoother.smooth(noisy, frame / 30);
    if (frame < 30) continue; // one second to settle
    for (let i = 0; i < 21; i++) {
      raw += (noisy[i].x - mp[i].x) ** 2 + (noisy[i].y - mp[i].y) ** 2 + (noisy[i].z - mp[i].z) ** 2;
      filtered += (out[i].x - mp[i].x) ** 2 + (out[i].y - mp[i].y) ** 2 + (out[i].z - mp[i].z) ** 2;
      n++;
    }
  }
  const ratio = Math.sqrt(raw / n) / Math.sqrt(filtered / n);
  check('1€: a still hand is quieter', ratio > 2.8, `jitter ÷ ${ratio.toFixed(1)}`);

  // A hand turning at 180°/s about the vertical, no noise: the filtered facing's lag.
  const turning = new PointSmoother(21);
  let lag = 0;
  for (let frame = 0; frame < 60; frame++) {
    const yaw = 180 * (frame / 30);
    const lm = mediapipeLandmarks({ ...pose, root: [0, yaw, 0] }, { offset: [0, 0, 0] });
    const out = turning.smooth(lm, frame / 30);
    if (frame < 20) continue;
    const got = solve(out);
    lag = Math.max(lag, facingError({ root: [0, yaw, 0] }, got));
  }
  check('1€: a hand turning at 180°/s lags little', lag < 12, `${lag.toFixed(1)}° behind`);
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
