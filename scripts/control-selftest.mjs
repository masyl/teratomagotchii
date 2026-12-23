#!/usr/bin/env bun
/**
 * Control methods self-test in plain Bun (no browser):
 *
 *   bun scripts/control-selftest.mjs        (bun run check:control)
 *
 * Tips (src/control/ik.js):
 * - Reachable targets: tips generated from random in-limit variables (the DIP coupled as the
 *   solver couples it) are reached within 0.5 u from the grab, for every digit, from the rest pose
 *   and from library poses; every solution inside JOINT_LIMITS, no NaN, deterministic.
 * - Front-view drag (a target in the view plane): the rest pose's index tip dragged 10 u down the
 *   screen curls the index (MCP and PIP both increase), does not hyperextend, ends on the target.
 * - Out of reach: a target far above a finger gives the nearest pose (the finger points at it,
 *   straight), never NaN; the target at the tip itself changes nothing.
 * - Cost: mean solve time per pointer move of a drag. These are wall-clock budgets for a developer
 *   machine; with CHECK_TIMING=report (a slow or shared machine) they are printed,
 *   not gated.
 * Shape (src/control/fingerModel.js):
 * - Round trip: f(fit(f(P))) = f(P) for random parameters (the model's own poses come back).
 * - Library: f(fit(D)) within 10° of at least 97% of the library fingers' MCP, PIP and DIP flex, and no finger
 *   off by more than 35° (stylised fingerspelling shapes such as the ASL 0 ring are approximations).
 * - Deltas: applyShape(D, P₀, P₀) is D bit for bit for every pose (a gesture moved back to its
 *   start restores the draft exactly); every write stays inside JOINT_LIMITS.
 * - Grasp from the rest pose closes into a fist near the Fist pose.
 * - Curl 0 (from the value the slider shows) straightens every curled finger of every pose: PIP
 *   and DIP at 0, the MCP never bent back, a curled finger back in the hand's fan (not splayed),
 *   the other fingers untouched, the gesture back at its start exact; Grasp 0 likewise.
 * Blend (src/control/blend.js):
 * - A corner pose fits its corner exactly; from it, the puck on another corner gives that pose.
 * - Any other pose keeps its detail at the start: back there bit for bit, moves inside JOINT_LIMITS.
 * - From every pose, the puck on a corner gives exactly that corner's pose and facing (Peace's
 *   puck on Fist is a fist); the detail kept goes from 1 at the start to 0 on the corners, no jumps;
 *   a pose starts on a corner (its readout 100 %) only when it is that corner's pose.
 * - The blended facing (every pose, its puck fitted, moved over the pad) stays within ±180° per
 *   angle, the editor's facing range, and is the rotation the blend makes.
 *
 * Exits with code 1 if any check fails.
 */
import * as THREE from 'three';
import { chainJoints, chainTip, digitChain, solveTip } from '../src/control/ik.js';
import { applyShape, cloneShape, fingerFitError, fitShape, graspShape, neutralShape, SHAPE_JOINTS, SHAPE_RANGES, shapeToAngles, withCurl } from '../src/control/fingerModel.js';
import { BONE_MAP, DIGITS, FINGER_SPECS, FINGERS } from '../src/rig/spec.js';
import { facingToQuaternion } from '../src/rig/skeleton.js';
import { applyBlend, applyBlendFacing, blendFacingAt, blendKeep, blendWeights, digitJoints, fitBlend } from '../src/control/blend.js';
import { POSES, REST_POSE, getPose } from '../src/poses/index.js';

let failures = 0;
function check(label, ok, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
}
/** A wall-clock budget: a check, or only a report where the machine is not a developer's. */
function timing(label, ok, detail = '') {
  if (process.env.CHECK_TIMING !== 'report') return check(label, ok, detail);
  console.log(`${ok ? 'ok  ' : 'slow'} ${label}${detail ? `  (${detail})` : ''}  [timing reported, not checked]`);
}

/**
 * What a piece of work itself costs, ms: its fastest run of twenty. Other tracks load this machine, and what that adds to a run
 * says nothing about the code; it never makes a run faster.
 */
function cost(work) {
  let least = Infinity;
  for (let i = 0; i < 20; i++) {
    const start = performance.now();
    work();
    least = Math.min(least, performance.now() - start);
  }
  return least;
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

const jointsOf = (pose) => Object.fromEntries(Object.entries(pose.joints ?? {}).map(([k, v]) => [k, [...v]]));
const inLimits = (joints) =>
  Object.entries(joints).every(([name, a]) => a.every((v, i) => Number.isFinite(v) && v >= BONE_MAP.get(name).limits[i][0] - 1e-9 && v <= BONE_MAP.get(name).limits[i][1] + 1e-9));
const fmt = (v, d = 2) => v.toFixed(d);

// ── Tips: reachable 3D targets ─────────────────────────────────────────────────────────────────
{
  const rand = random(7);
  const starts = [REST_POSE, getPose('pointer'), getPose('fist'), getPose('peace'), getPose('call-me')];
  for (const digit of DIGITS) {
    const chain = digitChain(digit);
    let worst = 0;
    let misses = 0;
    let outside = 0;
    let nan = 0;
    let total = 0;
    let deterministic = true;
    for (const pose of starts) {
      const start = jointsOf(pose);
      for (let k = 0; k < 60; k++) {
        const x = chain.vars.map(({ limits: [lo, hi] }) => lo + (hi - lo) * rand());
        const target = chainTip(chain, chainJoints(chain, start, x));
        const r = solveTip(chain, start, target);
        total++;
        if (!Number.isFinite(r.error) || r.x.some((v) => !Number.isFinite(v))) nan++;
        if (!inLimits(r.joints)) outside++;
        worst = Math.max(worst, r.error);
        if (r.error > 0.5) misses++;
        if (k < 3) {
          const again = solveTip(chain, start, target);
          deterministic &&= JSON.stringify(again.joints) === JSON.stringify(r.joints);
        }
      }
    }
    check(`tips: ${digit} reaches reachable 3D targets within 0.5 u`, misses === 0, `${total - misses}/${total}, worst ${fmt(worst, 3)} u`);
    check(`tips: ${digit} solutions inside JOINT_LIMITS, no NaN, deterministic`, !outside && !nan && deterministic, `${outside} outside, ${nan} NaN`);
  }
}

// ── Tips: a front-view drag on the rest pose ───────────────────────────────────────────────────
{
  // Rest pose seen from the front camera: the hand frame is the world frame, the camera looks down −Z.
  const view = new THREE.Vector3(0, 0, -1);
  const chain = digitChain('index');
  const start = {};
  const tip0 = chainTip(chain, start);
  const target = tip0.clone().add(new THREE.Vector3(0, -10, 0));
  const r = solveTip(chain, start, target, { view });
  const [mcp, , ] = r.joints.index_mcp;
  const pip = r.joints.index_pip[0];
  const tip = chainTip(chain, { ...start, ...r.joints });
  const screen = Math.hypot(tip.x - target.x, tip.y - target.y);
  check('tips: front-view drag down curls the index (MCP and PIP increase)', mcp > 5 && pip > 5, `MCP ${fmt(mcp, 1)}°, PIP ${fmt(pip, 1)}°, DIP ${fmt(r.joints.index_dip[0], 1)}°`);
  check('tips: …and lands under the pointer, curled toward the palm', screen < 0.5 && tip.z < tip0.z, `screen error ${fmt(screen, 3)} u, tip z ${fmt(tip.z, 1)}`);
  // A sequence of moves, warm-started like a drag: down, sideways, back up to the start.
  let warm = null;
  let worst = 0;
  let hyper = false;
  const path = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const dy = t < 0.5 ? -24 * (t / 0.5) : -24 * (1 - (t - 0.5) / 0.5);
    const dx = 8 * Math.sin(t * Math.PI);
    path.push(tip0.clone().add(new THREE.Vector3(dx, dy, 0)));
  }
  let moves = 0;
  for (const p of path) {
    const s = solveTip(chain, start, p, { view, warm });
    warm = s.x;
    moves++;
    const tip1 = chainTip(chain, { ...start, ...s.joints });
    worst = Math.max(worst, Math.hypot(tip1.x - p.x, tip1.y - p.y));
    if (s.joints.index_mcp[0] < -0.5 || s.joints.index_pip[0] < -0.5) hyper = true;
  }
  const ms = cost(() => {
    let w = null;
    for (const p of path) w = solveTip(chain, start, p, { view, warm: w }).x;
  }) / path.length;
  check('tips: a warm-started front-view drag follows the pointer without hyperextending', worst < 0.5 && !hyper, `worst ${fmt(worst, 3)} u over ${moves} moves`);
  const last = solveTip(chain, start, tip0, { view, warm });
  check('tips: …and dragged back to the start, the finger is straight again', Math.abs(last.joints.index_mcp[0]) < 1 && Math.abs(last.joints.index_pip[0]) < 1, `MCP ${fmt(last.joints.index_mcp[0], 2)}°, PIP ${fmt(last.joints.index_pip[0], 2)}°`);

  // The Pointer pose (pitched 22°, its index flexed 22° back so it lies in the screen plane): a
  // drag down the screen could curl it or tip it toward the camera; it curls.
  {
    const pose = getPose('pointer');
    const facing = facingToQuaternion(pose.root);
    const inverse = facing.clone().invert();
    const v = new THREE.Vector3(0, 0, -1).applyQuaternion(inverse);
    const s = jointsOf(pose);
    const t0 = chainTip(chain, s);
    let w = null;
    let r = null;
    for (const dy of [-1.5, -4, -8, -12]) {
      r = solveTip(chain, s, new THREE.Vector3(0, dy, 0).applyQuaternion(inverse).add(t0), { view: v, warm: w });
      w = r.x;
    }
    check('tips: the Pointer’s index dragged down the screen curls (not tipped toward the camera)', r.joints.index_mcp[0] > 22 && r.joints.index_pip[0] > 0 && r.error < 0.5, `MCP 22° → ${fmt(r.joints.index_mcp[0], 1)}°, PIP ${fmt(r.joints.index_pip[0], 1)}°`);
  }

  // Cost per pointer move, over many drags of every digit from a few poses.
  let n = 0;
  const mean = cost(() => {
    const rand = random(3); // the same jumps at every run
    n = 0;
    for (const pose of [REST_POSE, getPose('pointer'), getPose('fist')]) {
      const joints = jointsOf(pose);
      for (const digit of DIGITS) {
        const c = digitChain(digit);
        const base = chainTip(c, joints);
        let w = null;
        for (let i = 0; i < 30; i++) {
          const p = base.clone().add(new THREE.Vector3((rand() - 0.5) * 30, (rand() - 0.5) * 30, 0));
          w = solveTip(c, joints, p, { view, warm: w }).x;
          n++;
        }
      }
    }
  }) / n;
  timing('tips: a drag costs ≤ 0.05 ms of solving per pointer move', ms <= 0.05, `${fmt(ms, 3)} ms`);
  timing('tips: random jumps of every digit (some out of reach) ≤ 0.5 ms per move', mean <= 0.5, `${fmt(mean, 3)} ms over ${n} moves`);
}

// ── Tips: out of reach, and no-op ──────────────────────────────────────────────────────────────
{
  for (const digit of DIGITS) {
    const chain = digitChain(digit);
    const start = jointsOf(getPose('pointer'));
    const tip0 = chainTip(chain, start);
    const same = solveTip(chain, start, tip0);
    const unchanged = chain.writes.every((n) => JSON.stringify(same.joints[n]) === JSON.stringify(start[n] ?? [0, 0, 0]));
    check(`tips: ${digit} target at its own tip changes nothing`, unchanged && same.error < 1e-6);
    const far = tip0.clone().add(new THREE.Vector3(0, 200, 40));
    const r = solveTip(chain, start, far);
    const before = tip0.distanceTo(far);
    const ok = Number.isFinite(r.error) && r.error < before && inLimits(r.joints);
    check(`tips: ${digit} out-of-reach target gives a nearer pose, in limits, no NaN`, ok, `${fmt(before, 1)} → ${fmt(r.error, 1)} u`);
  }
  // A straight index aimed straight up: the singular configuration.
  const chain = digitChain('index');
  const tip0 = chainTip(chain, {});
  const r = solveTip(chain, {}, tip0.clone().add(new THREE.Vector3(0, 30, 0)));
  check('tips: straight finger pulled along its own axis: no NaN, stays straight', r.x.every(Number.isFinite) && Math.abs(r.joints.index_pip[0]) < 1, `PIP ${fmt(r.joints.index_pip[0], 2)}°`);
}

// ── Shape: round trip, library fit, deltas ─────────────────────────────────────────────────────
{
  const rand = random(11);
  const R = SHAPE_RANGES;
  const pick = ([lo, hi]) => lo + (hi - lo) * rand();
  let worst = 0;
  for (let k = 0; k < 500; k++) {
    const p = neutralShape();
    for (const f of FINGERS) {
      p.fingers[f].curl = pick(R.curl);
      p.fingers[f].tuck = pick(R.tuck);
      p.fingers[f].knuckle = pick([-40, 40]);
      p.fingers[f].spread = pick([-10, 10]);
    }
    p.fan = pick([-1.2, 1.8]);
    p.cup = pick(R.cup);
    p.thumb.oppose = pick(R.oppose);
    p.thumb.bend = pick([0, 1.2]);
    const a = shapeToAngles(p);
    const b = shapeToAngles(fitShape(a, p));
    for (const name of SHAPE_JOINTS) for (let i = 0; i < 3; i++) worst = Math.max(worst, Math.abs(a[name][i] - b[name][i]));
  }
  check('shape: f(fit(f(P))) = f(P) for random parameters', worst < 1e-6, `worst ${worst.toExponential(1)}°`);

  let fingers = 0;
  let within10 = 0;
  let within5 = 0;
  let worstFit = { error: 0 };
  for (const pose of POSES) {
    for (const f of FINGERS) {
      const error = fingerFitError(pose.joints ?? {}, f);
      fingers++;
      if (error <= 10) within10++;
      if (error <= 5) within5++;
      if (error > worstFit.error) worstFit = { error, at: `${pose.id} ${f}` };
    }
  }
  check('shape: the model fits the library fingers (≥ 97% within 10°, none past 35°; MCP, PIP, DIP flex)', within10 >= 0.97 * fingers && worstFit.error <= 35, `${within10}/${fingers} within 10°, ${within5} within 5°, worst ${fmt(worstFit.error, 1)}° (${worstFit.at})`);

  let exact = true;
  let limited = true;
  for (const pose of [...POSES, REST_POSE]) {
    const d = jointsOf(pose);
    const p0 = fitShape(d);
    const back = applyShape(d, p0, p0);
    for (const name of SHAPE_JOINTS) {
      const want = d[name] ?? [0, 0, 0];
      if (back[name].some((v, i) => !Object.is(v, want[i]))) exact = false;
    }
    // A move of every parameter, then the same gesture back.
    const p1 = fitShape(d);
    for (const f of FINGERS) p1.fingers[f].curl = Math.min(R.curl[1], p1.fingers[f].curl + 0.4);
    p1.fan += 0.7;
    p1.thumb.oppose = -1;
    const moved = applyShape(d, p0, p1);
    if (!inLimits(clampCheck(d, moved))) limited = false;
    const again = applyShape(d, p0, p0);
    for (const name of SHAPE_JOINTS) if (again[name].some((v, i) => !Object.is(v, (d[name] ?? [0, 0, 0])[i]))) exact = false;
  }
  check('shape: a gesture moved back to its start gives the draft bit for bit (every pose)', exact);
  check('shape: changed channels stay inside JOINT_LIMITS', limited);

  // Grasp 0 → 1 from the rest pose: a fist like the Fist pose (finger flexes and spreads).
  const rest = {};
  const p0 = fitShape(rest);
  const fist = jointsOf(getPose('fist'));
  const closed = applyShape(rest, p0, graspShape(p0, 1));
  let worstFist = 0;
  let at = '';
  for (const f of FINGERS) {
    for (const [j, axis] of [['mcp', 0], ['pip', 0], ['dip', 0], ['mcp', 1]]) {
      const d = Math.abs(closed[`${f}_${j}`][axis] - (fist[`${f}_${j}`]?.[axis] ?? 0));
      if (d > worstFist) {
        worstFist = d;
        at = `${f}_${j}[${axis}]`;
      }
    }
  }
  check('shape: Grasp 1 from the rest pose is within 15° of the Fist pose on every finger', worstFist <= 15, `worst ${fmt(worstFist, 1)}° at ${at}`);

  // Curl 0 (from the value the slider shows) straightens every curled finger of every pose: PIP
  // and DIP at 0, the MCP never bent back (a hook's or a fist's knuckle detail lets go with the
  // curl), a curled finger back in the hand's fan (not splayed by the fist pull's offset), the
  // other fingers untouched; the gesture back at its start is the draft bit for bit.
  {
    let opened = 0;
    let straight = 0;
    let back = 0;
    let bent = 0;
    let fan = 0;
    let others = 0;
    let exactBack = true;
    const worst = {};
    const note = (key, value, where) => {
      if (value > (worst[key]?.value ?? -Infinity)) worst[key] = { value, where };
    };
    for (const pose of [...POSES, REST_POSE]) {
      const d = jointsOf(pose);
      const fit = fitShape(d);
      for (const f of FINGERS) {
        const c0 = Math.round(fit.fingers[f].curl * 100) / 100; // the Curl slider's step
        if (c0 <= 0) continue;
        const p0 = cloneShape(fit);
        p0.fingers[f].curl = c0;
        const out = applyShape(d, p0, withCurl(p0, f, 0));
        const where = `${pose.id} ${f}`;
        opened++;
        const [mcp, spread] = out[`${f}_mcp`];
        straight = Math.max(straight, Math.abs(out[`${f}_pip`][0]), Math.abs(out[`${f}_dip`][0]));
        back = Math.min(back, mcp);
        note('back', -mcp, where);
        if (c0 >= 0.8) {
          bent = Math.max(bent, mcp);
          note('bent', mcp, where);
          const off = Math.abs(spread - fit.fan * FINGER_SPECS[f].splay);
          fan = Math.max(fan, off);
          note('fan', off, where);
        }
        for (const g of FINGERS) {
          if (g === f) continue;
          for (const j of ['cmc', 'mcp', 'pip', 'dip']) if (out[`${g}_${j}`].some((v, i) => !Object.is(v, (d[`${g}_${j}`] ?? [0, 0, 0])[i]))) others++;
        }
        const again = applyShape(d, p0, withCurl(p0, f, c0));
        for (const name of SHAPE_JOINTS) if (again[name].some((v, i) => !Object.is(v, (d[name] ?? [0, 0, 0])[i]))) exactBack = false;
      }
    }
    check('shape: Curl 0 straightens every curled library finger: PIP and DIP at 0, the MCP never bent back', straight < 0.01 && back > -0.01, `${opened} fingers, PIP/DIP worst ${fmt(straight, 3)}°, MCP lowest ${fmt(back, 3)}° (${worst.back?.where})`);
    check('shape: …a curled finger (≥ 80 %) opens straight (MCP ≤ 10°) into the hand’s fan (spread within 2°)', bent <= 10 && fan <= 2, `MCP up to ${fmt(bent, 1)}° (${worst.bent?.where}), fan off by up to ${fmt(fan, 2)}° (${worst.fan?.where})`);
    check('shape: …the other fingers untouched, and the gesture back at its start is the draft bit for bit', others === 0 && exactBack, `${others} other joints moved`);
  }

  // Grasp 0 from every pose: every curled finger straight (PIP, DIP 0, MCP never bent back), the
  // curled ones in the hand's fan.
  {
    let straight = 0;
    let back = 0;
    let fan = 0;
    let at = '';
    for (const pose of [...POSES, REST_POSE]) {
      const d = jointsOf(pose);
      const p0 = fitShape(d);
      const out = applyShape(d, p0, graspShape(p0, 0));
      for (const f of FINGERS) {
        if (p0.fingers[f].curl <= 0) continue;
        straight = Math.max(straight, Math.abs(out[`${f}_pip`][0]), Math.abs(out[`${f}_dip`][0]));
        if (out[`${f}_mcp`][0] < back) {
          back = out[`${f}_mcp`][0];
          at = `${pose.id} ${f}`;
        }
        if (p0.fingers[f].curl >= 0.8) fan = Math.max(fan, Math.abs(out[`${f}_mcp`][1] - p0.fan * FINGER_SPECS[f].splay));
      }
    }
    check('shape: Grasp 0 from every pose opens every curled finger straight, never bent back or splayed', straight < 0.01 && back > -0.01 && fan <= 2, `PIP/DIP worst ${fmt(straight, 3)}°, MCP lowest ${fmt(back, 3)}°${at ? ` (${at})` : ''}, fan off by ${fmt(fan, 2)}°`);
  }
}

// ── Blend: corners exact, moves reversible, in limits ──────────────────────────────────────────
{
  const ids = ['splayed', 'pointer', 'fist', 'pinched'];
  const corners = ids.map((id) => getPose(id).joints);
  const names = digitJoints(DIGITS);
  let fitExact = true;
  let reach = 0;
  for (const [c, id] of ids.entries()) {
    const fit = fitBlend(jointsOf(getPose(id)), corners, names);
    const want = [[0, 0], [1, 0], [0, 1], [1, 1]][c];
    if (fit.u !== want[0] || fit.v !== want[1] || fit.error > 1e-9) fitExact = false;
    // From this corner to every other: exactly that corner's joints.
    for (const [k, other] of ids.entries()) {
      const to = [[0, 0], [1, 0], [0, 1], [1, 1]][k];
      const out = applyBlend(jointsOf(getPose(id)), corners, fit, { u: to[0], v: to[1] }, names);
      for (const n of names) reach = Math.max(reach, ...out[n].map((v, i) => Math.abs(v - (getPose(other).joints[n]?.[i] ?? 0))));
    }
  }
  check('blend: a corner pose fits its corner exactly', fitExact);
  check('blend: from a corner, the puck on another corner gives that pose', reach < 1e-9, `worst ${reach.toExponential(1)}°`);
  const d = jointsOf(getPose('wave'));
  const p0 = fitBlend(d, corners, names);
  const back = applyBlend(d, corners, p0, p0, names);
  const exact = names.every((n) => back[n].every((v, i) => Object.is(v, d[n]?.[i] ?? 0)));
  const moved = applyBlend(d, corners, p0, { u: 0.9, v: 0.8 }, names);
  check('blend: another pose keeps its detail, back at the start bit for bit, moves in limits', exact && inLimits(Object.fromEntries(names.map((n) => [n, moved[n]]))), `Wave fits at (${fmt(p0.u)}, ${fmt(p0.v)}), RMS ${fmt(p0.error, 1)}°`);
  const r0 = getPose('wave').root;
  const same = applyBlendFacing(r0, ids.map((id) => getPose(id).root), p0, p0);
  check('blend: the facing is untouched at the start', same.every((v, i) => v === r0[i]));

  // Every library pose, its puck fitted (Peace fits near Splayed and Fist, keeping its V): the puck
  // on each corner gives exactly that corner's pose ("Fist 100 %" is a fist), facing included;
  // back at the start it is the draft bit for bit; the detail it keeps is all of it at the start,
  // none on a corner, and changes by little for a little move of the puck.
  {
    const pts = [[0, 0], [1, 0], [0, 1], [1, 1]];
    const roots = ids.map((id) => getPose(id).root ?? [0, 0, 0]);
    let worstCorner = { error: 0 };
    let worstFacing = 0;
    let backExact = true;
    let keepOk = true;
    let steep = 0;
    let onCorner = '';
    let gun = { u: NaN, v: NaN };
    const qa = new THREE.Quaternion();
    const qb = new THREE.Quaternion();
    for (const pose of [...POSES, REST_POSE]) {
      const dj = jointsOf(pose);
      const root0 = pose.root ?? [0, 0, 0];
      const p = fitBlend(dj, corners, names);
      const at = pts.findIndex(([u, v]) => u === p.u && v === p.v);
      const off = at < 0 ? 0 : Math.max(...names.map((n) => Math.max(...(dj[n] ?? [0, 0, 0]).map((x, i) => Math.abs(x - (corners[at][n]?.[i] ?? 0))))));
      if (off > 1e-3) onCorner ||= `${pose.id} starts on ${ids[at]}, ${fmt(off, 1)}° off it`;
      if (pose.id === 'finger-gun') gun = p;
      const again = applyBlend(dj, corners, p, p, names);
      if (!names.every((n) => again[n].every((v, i) => Object.is(v, dj[n]?.[i] ?? 0)))) backExact = false;
      if (blendKeep(p, p) !== 1) keepOk = false;
      for (const [k, [u, v]] of pts.entries()) {
        if (u === p.u && v === p.v) continue; // its own corner: the draft itself
        if (blendKeep(p, { u, v }) !== 0) keepOk = false;
        const out = applyBlend(dj, corners, p, { u, v }, names);
        for (const n of names) {
          const error = Math.max(...out[n].map((x, i) => Math.abs(x - (corners[k][n]?.[i] ?? 0))));
          if (error > worstCorner.error) worstCorner = { error, at: `${pose.id} → ${ids[k]} ${n}` };
        }
        facingToQuaternion(applyBlendFacing(root0, roots, p, { u, v }), qa);
        facingToQuaternion(roots[k], qb);
        worstFacing = Math.max(worstFacing, qa.angleTo(qb));
      }
      // No jumps: a 1 % step of the puck anywhere on the pad changes the kept detail by at most
      // 2 % over the room the start leaves to its nearest other corner (1 − its weight there), so
      // ≤ 2.7 % when the puck starts mid-pad; a start right by a corner lets go over that short way.
      const room = Math.min(...blendWeights(p.u, p.v).map((w) => 1 - w).filter((r) => r > 1e-9));
      for (let i = 0; i <= 40; i++) {
        for (let j = 0; j <= 40; j++) {
          const a = { u: i / 40, v: j / 40 };
          const b = { u: Math.min(1, a.u + 0.01), v: Math.min(1, a.v + 0.01) };
          const ka = blendKeep(p, a);
          if (!(ka >= 0 && ka <= 1)) keepOk = false;
          steep = Math.max(steep, (Math.abs(blendKeep(p, b) - ka) * room) / 0.0201);
        }
      }
    }
    check('blend: from every library pose, the puck on a corner gives exactly that corner’s pose (Fist 100 % is a fist)', worstCorner.error < 1e-9, `worst ${worstCorner.error.toExponential(1)}°${worstCorner.at ? ` (${worstCorner.at})` : ''}`);
    check('blend: …and that corner’s facing (Facing on)', worstFacing < 1e-6, `worst ${worstFacing.toExponential(1)} rad`);
    check('blend: …back at the start bit for bit; the own detail kept is 1 there, 0 on the corners, in [0, 1]', backExact && keepOk);
    check('blend: …a pose starts on a corner (100 %) only when it is that corner’s pose (Finger gun starts inside Pointer)', !onCorner, onCorner || `Finger gun at (${fmt(gun.u)}, ${fmt(gun.v)})`);
    check('blend: …and a 1 % move of the puck changes the detail kept by ≤ 2 % / the room to the nearest corner (no jumps)', steep <= 1, `worst ${fmt(steep * 100, 1)} % of the bound`);
  }
  // Every library pose, its puck fitted, moved over the pad: the blended facing stays inside the
  // facing sliders' range (the editor clamps there) and is the rotation the mix makes.
  const roots = ids.map((id) => getPose(id).root);
  let outside = 0;
  let worstAngle = 0;
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  for (const pose of [...POSES, REST_POSE]) {
    const root0 = pose.root ?? [0, 0, 0];
    const p0f = fitBlend(jointsOf(pose), corners, names);
    for (let i = 0; i <= 10; i++) {
      for (let j = 0; j <= 10; j++) {
        const p = { u: i / 10, v: j / 10 };
        const root = applyBlendFacing(root0, roots, p0f, p);
        if (p.u === p0f.u && p.v === p0f.v) continue;
        if (root.some((v) => !(v >= -180 && v <= 180))) outside++;
        // The decoded facing is the rotation the blend makes (the mix, with the draft's own turn kept).
        facingToQuaternion(root, qa);
        blendFacingAt(root0, roots, p0f, p, qb);
        worstAngle = Math.max(worstAngle, qa.angleTo(qb));
      }
    }
  }
  check('blend: the blended facing stays within ±180° per angle and is the blend’s rotation', outside === 0 && worstAngle < 1e-6, `${outside} outside, worst ${worstAngle.toExponential(1)} rad`);
}

/** Channels moved by applyShape must be inside the limits (unchanged ones are D₀'s, whatever they are). */
function clampCheck(d, moved) {
  const out = {};
  for (const name of SHAPE_JOINTS) {
    const was = d[name] ?? [0, 0, 0];
    out[name] = moved[name].map((v, i) => (Object.is(v, was[i]) ? BONE_MAP.get(name).limits[i][0] : v));
  }
  return out;
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall control checks passed');
process.exit(failures ? 1 : 0);
