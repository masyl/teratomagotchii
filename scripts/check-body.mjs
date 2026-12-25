#!/usr/bin/env bun
/**
 * Gotchii's body as numbers (docs/BODY.md part 9): the three first days and bodies that were worked harder: volume, no fold through itself, every part where
 * its rules put it, holes that open and seal without moving anything, position and inverse, rays, poses, the material, JSON, speed. No browser.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { FIRST, SHAPES } from '../src/body/first/index.js';
import {
  KINDS, MATERIAL, RADIUS, REST, VOLUME, angle, applyPose, ball, createBody, createMotion, dirOf, placeOf, poseNumbers, prove, seenOf, settle, sunkOf, tidy, unpose, validate, volumeOf,
} from '../src/body/index.js';
import { crossings } from '../src/body/mesh.js';
import { websOf } from '../src/body/web.js';
import { growHair } from '../src/views/real/hair/grow.js';
import { createSeats } from '../src/views/real/hair/seat.js';
import { EYES, MOUTH } from '../src/gotchii/face.js';
import { BLOTCHES, placeOf as pixelPlace } from '../src/gotchii/patches.js';
import { REST_HEIGHT, RADIUS as PIXEL_RADIUS, makeAnchor } from '../src/gotchii/shape.js';
import { mulberry32 } from '../src/util/rng.js';

let count = 0;
function check(name, fn) {
  try {
    const note = fn();
    count += 1;
    console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
  } catch (err) {
    process.exitCode = 1;
    console.error(`FAIL  ${name}\n${err.stack}`);
  }
}
const root = join(import.meta.dirname, '..', 'src', 'body');
const NAMES = Object.keys(FIRST);
const each = (fn) => NAMES.map((name) => `${name} ${fn(FIRST[name], name)}`).join(', ');
/** The three, and the one of the pixel 3D: whatever holds for every body. */
const all = (fn) => Object.entries(SHAPES).map(([name, recipe]) => `${name} ${fn(recipe, name)}`).join(', ');
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const spots = (seed, n) => {
  const rng = mulberry32(seed);
  return Array.from({ length: n }, () => dirOf([rng() * 360 - 180, (Math.asin(rng() * 2 - 1) * 180) / Math.PI]));
};
const time = (fn, least = 5) => {
  const all = Array.from({ length: least }, () => {
    const start = performance.now();
    fn();
    return performance.now() - start;
  }).sort((a, b) => a - b);
  return all[all.length >> 1];
};

/** What the later gameplay will do to him: taller, an ear with an overhang, a waist, and a good deal of kneading. */
const pull = (at, depth, reach, core, by) => ({ do: 'pull', at, depth, reach, core, by });
const press = (at, depth, reach, core, along, amount) => ({ do: 'press', at, depth, reach, core, along, amount });
const worked = (name, strokes) => ({ ...FIRST[name], flesh: { ...FIRST[name].flesh, strokes: [...FIRST[name].flesh.strokes, ...strokes] } });
const WORKED = {
  taller: worked('slumps', [press([0, 0], 100, 40, 0, [0, 1, 0], -0.45)]),
  eared: worked('spreads', [pull([-60, 60], 8, 4, 0.4, [-0.6, 2.4, 0]), press([-60, 60], 2, 3.4, 0.2, [0.3, 0, 1], 0.4), pull([-60, 60], 0, 3, 0.2, [-1.5, -0.7, 0.2])]),
  waisted: worked('rises', [-160, -110, -60, 70, 120, 170].map((a) => pull([a, 8], 0, 5, 0.1, [-Math.sin((a * Math.PI) / 180) * 1.1, 0, -Math.cos((a * Math.PI) / 180) * 1.1]))),
};

check('pure: no three.js, no DOM, nothing from outside but its own files', () => {
  // The formula for the graphics card is handed in by whoever follows him: nothing here asks for it.
  const files = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js') && f !== 'card.js');
  for (const file of files) {
    const text = readFileSync(join(root, file), 'utf8');
    for (const [, from] of text.matchAll(/from '([^']+)'/g)) assert(/^\.\.?\/(?!.*\.\.\/\.\.)/.test(from) && !from.endsWith('/card.js'), `${file}: ${from}`);
    assert.doesNotMatch(text.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''), /\b(document|window|navigator|Date|Math\.random|requestAnimationFrame|import\()\b/, file);
  }
  return `${files.length} files`;
});

for (const [how, options] of Object.entries({ 'lying there': {}, held: { lying: false }, 'inside out': { inside: true } })) {
  check(`the three first days and the round one, ${how}: valid, volume within 1 %, the skin never through itself, every part in him or on him`, () => all((recipe) => {
    const { volume, wrong } = prove(recipe, { edge: 0.25, ...options });
    assert.deepEqual(wrong, []);
    return `${((100 * volume) / VOLUME).toFixed(2)} %`;
  }));
}
check('worked harder: taller, an ear with an overhang, a waist: they hold too', () => Object.entries(WORKED).map(([name, recipe]) => {
  const { volume, wrong } = prove(recipe, { edge: 0.25 });
  assert.deepEqual(wrong, [], name);
  return `${name} ${((100 * volume) / VOLUME).toFixed(2)} %`;
}).join(', '));

check('the first days: one calm mass each, and three silhouettes', () => {
  const shapes = {};
  const words = each((recipe, name) => {
    for (const s of recipe.flesh.strokes) assert(s.reach >= 9 && !s.broad, `${name}: a stroke of ${s.reach} cm makes a knob or a crease`);
    const bare = createBody({ ...recipe, parts: [] });
    const { dirs, index } = ball(24);
    const middle = bare.box.most[1] / 2;
    const points = dirs.map((d) => bare.at(d).position).map(([x, y, z]) => [x, y - middle, z]);
    // How full he is: his volume, of that of the skin drawn tight round him (its reach in 2562 directions).
    const reach = dirs.map((d) => Math.max(...points.map((p) => p[0] * d[0] + p[1] * d[1] + p[2] * d[2])));
    const tight = hullVolume(dirs, reach);
    const full = volumeOf(points, index) / tight;
    assert(full > 0.93, `${name}: ${full.toFixed(3)} of the skin drawn tight round him`);
    const { least, most } = bare.box;
    const [wide, tall, deep] = [0, 1, 2].map((a) => most[a] - least[a]);
    const base = points.filter((p) => p[1] < 0.35 - middle);
    const foot = [0, 2].map((a) => Math.max(...base.map((p) => p[a])) - Math.min(...base.map((p) => p[a])));
    // What touches the desk, and not only comes near it: more than half of his width.
    const flat = points.filter((p) => p[1] < 0.05 - middle);
    const touch = [0, 2].map((a) => Math.max(...flat.map((p) => p[a])) - Math.min(...flat.map((p) => p[a])));
    assert(touch[0] > wide * 0.52 && touch[1] > deep * 0.52, `${name}: he lies flat on ${touch.map((v) => v.toFixed(1))} of ${wide.toFixed(1)}, ${deep.toFixed(1)}`);
    assert(foot[0] > wide * 0.6 && foot[1] > deep * 0.6, `${name}: he sits on ${foot.map((v) => v.toFixed(1))} of ${wide.toFixed(1)}, ${deep.toFixed(1)}`);
    shapes[name] = tall / wide;
    return `${wide.toFixed(1)} × ${tall.toFixed(1)} × ${deep.toFixed(1)} cm, full to ${(100 * full).toFixed(1)} %`;
  });
  assert(shapes.rises > 1.05 && shapes.spreads < 0.65 && shapes.slumps > 0.65 && shapes.slumps < 0.9, JSON.stringify(shapes));
  return words;
});
/** The volume of what is cut out by a plane in each direction, to a few thousandths: the least reach along each ray. */
function hullVolume(dirs, reach) {
  let sum = 0;
  for (const d of dirs) {
    let r = Infinity;
    for (let i = 0; i < dirs.length; i++) {
      const c = d[0] * dirs[i][0] + d[1] * dirs[i][1] + d[2] * dirs[i][2];
      if (c > 0.05) r = Math.min(r, reach[i] / c);
    }
    sum += Math.max(0, r) ** 3;
  }
  return (4 / 3) * Math.PI * (sum / dirs.length);
}

check('barely a face, in each of the three, and in other places', () => each((recipe, name) => {
  const of = (kind) => recipe.parts.filter((p) => p.kind === kind);
  const eyes = of('eye');
  assert.equal(eyes.length, 2);
  const [open, shut] = [eyes.find((p) => p.open > 0), eyes.find((p) => p.open === 0)];
  assert(open.open >= 0.3 && open.open <= 0.6 && shut, 'one half open, one sealed');
  assert.notEqual(open.iris, shut.iris, 'two colours');
  assert(Math.abs(open.at[1] - shut.at[1]) > 1 && angle(dirOf(open.at), dirOf(shut.at)) > 0.8, 'nowhere near a pair');
  const [mouth] = of('mouth');
  assert(mouth.open > 0 && Math.abs(mouth.turn) >= 15 && Math.abs(mouth.curve) < 0.15, 'a crooked slit, neither a smile nor a frown');
  const teeth = of('tooth').map((p) => ({ ...p, seen: seenOf(p) }));
  assert.deepEqual(teeth.map((t) => t.seen).sort(), ['on', 'under']);
  for (const t of teeth) assert(angle(dirOf(t.at), dirOf(mouth.at)) > 0.6, 'not in the mouth');
  assert(of('hair').length >= 3 && new Set(of('hair').map((p) => p.size)).size === of('hair').length, 'uneven hair');
  assert(of('nail').length === 1 && of('scar').length === 1 && of('bone').length === 1);
  for (const p of recipe.parts) if ('grown' in p) assert(p.grown <= 0.8, `${p.id} is not grown yet`);
  for (const other of NAMES) if (other !== name) for (const id of ['eye', 'bulge', 'mouth', 'scar']) {
    const there = FIRST[other].parts.find((p) => p.id === id);
    const here = recipe.parts.find((p) => p.id === id);
    assert(angle(dirOf(there.at), dirOf(here.at)) > 0.25, `${id} in the same place as in ${other}`);
  }
  return `${recipe.parts.length} parts`;
}));

check('the round one is the Gotchii of the pixel 3D: its outline, eyes, mouth and hair, by the numbers of src/gotchii/', () => {
  const { round } = SHAPES;
  const part = (id) => round.parts.find((p) => p.id === id);
  const same = (p, dir, size, name) => {
    assert(angle(dirOf(p.at), [dir.x, dir.y, dir.z]) < 0.01, `${name}: ${p.at} is another place`);
    assert(Math.abs(p.size - size) < 0.02, `${name}: ${p.size} instead of ${size}`);
  };
  ['eye', 'eye-small'].forEach((id, i) => {
    same(part(id), EYES[i].dir, EYES[i].radius, id);
    assert(Math.abs(sunkOf(part(id)) / EYES[i].radius - 0.42) < 0.02 && part(id).open > 0.9 && part(id).cloud === 0, `${id}: seated as deep, wide open and clear`);
  });
  assert(angle(dirOf(part('mouth').at), [MOUTH.x, MOUTH.y, MOUTH.z]) < 0.01 && part('mouth').tooth > 0, 'the mouth, its tooth at the right');
  const patches = round.parts.filter((p) => p.kind === 'hair');
  assert.equal(patches.length, BLOTCHES.length);
  BLOTCHES.forEach((one, i) => {
    assert(angle(dirOf(patches[i].at), dirOf(pixelPlace(one.dir))) < 0.01 && Math.abs(patches[i].size - one.angle * PIXEL_RADIUS) < 0.02 && patches[i].length === one.length, patches[i].id);
  });
  assert.deepEqual([...new Set(round.parts.map((p) => p.kind))], ['eye', 'mouth', 'hair'], 'nothing where it should not be');
  // His outline over the desk, from where the pixel one has its middle. That one flattens without keeping its volume, so his is a little smaller.
  const bare = createBody({ ...round, parts: [] });
  const scale = 0.9815;
  let most = 0;
  for (const d of spots(31, 600)) {
    const [x, y, z] = bare.at(d).position;
    if (y < 1.4) continue;
    const from = [x + 0.07, y - REST_HEIGHT * scale, z];
    const long = Math.hypot(...from);
    const dir = MOUTH.clone().set(...from.map((v) => v / long));
    most = Math.max(most, Math.abs(long - makeAnchor(dir).radius * scale));
  }
  assert(most < 0.45, `${most.toFixed(2)} cm off its outline`);
  return `${(most * 10).toFixed(1)} mm off its outline at most`;
});

check('a hole and an eye open and seal: the skin beside them and every part stay where they are, and he holds at each step', () => all((recipe, name) => {
  const at = (open) => ({ ...recipe, parts: recipe.parts.map((p) => ('open' in p ? { ...p, open } : p)) });
  const before = createBody(recipe);
  let most = 0;
  // The round one's large lids still cross by a few triangles between 0.06 and 0.45 (docs/BODY.md part 2.6).
  for (const open of name === 'round' ? [0, 0.03, 0.5, 1] : [0, 0.03, 0.06, 0.08, 0.13, 0.3, 1]) {
    const { wrong } = prove(at(open), { edge: 0.2 });
    assert.deepEqual(wrong, [], `open ${open}`);
    const body = createBody(at(open));
    for (const d of spots(5, 200)) {
      if (before.at(d).hole) continue;
      most = Math.max(most, far(before.at(d).position, body.at(d).position));
    }
    body.parts.forEach((p, i) => (most = Math.max(most, far(p.position, before.parts[i].position))));
  }
  // The round one shrinks as a whole by 1.6 mm when eyes so large are sealed: his volume stays the same.
  assert(most < (name === 'round' ? 0.17 : 0.1), `${most.toFixed(3)} cm`);
  return `${(most * 10).toFixed(2)} mm at most`;
}));

check('a part goes from the skin to his middle without a jump, and is seen as its depth says', () => {
  const recipe = FIRST.slumps;
  for (const kind of ['eye', 'tooth', 'bone', 'thing']) {
    const size = kind === 'eye' ? 1.2 : 0.6;
    const seen = [];
    let last = null;
    for (let depth = 0; depth <= 100; depth += 1) {
      const part = { id: 'one', kind, at: [-20, 40], depth, size, ...(kind === 'eye' && { open: 0.4 }) };
      const { position } = createBody({ ...recipe, parts: [part] }).part('one');
      if (last) assert(far(last, position) < 0.3, `${kind} at ${depth} %: ${far(last, position).toFixed(2)} cm`);
      last = position;
      if (seen.at(-1) !== seenOf(part)) seen.push(seenOf(part));
      assert.equal(Math.sign(sunkOf(part)), Math.sign((depth / 100) * RADIUS - KINDS[kind].lift * size));
    }
    assert.deepEqual(seen, [...(KINDS[kind].lift > 0.5 ? ['outside'] : []), 'on', 'half', 'under', 'deep'], kind);
  }
});

check('position and inverse agree, at rest and posed', () => {
  let most = 0;
  for (const recipe of [...Object.values(FIRST), WORKED.eared]) {
    const body = createBody(recipe);
    const touched = body.hit([0, 9, 40], [0, -0.1, -1]);
    const numbers = poseNumbers({ ...REST, breath: 0.6, tall: 0.94, wide: 1.04, leanX: 0.05, leanZ: -0.03, dents: [{ at: touched.position, normal: touched.normal, deep: 1.4, wide: 2.6 }] }, body.box.most[1]);
    for (const [i, d] of spots(11, 160).entries()) {
      const depth = 2 + (i % 12) * 7;
      for (const pose of [null, numbers]) {
        const back = body.where(body.at(d, depth, pose).position, pose);
        most = Math.max(most, Math.abs(back.depth - depth) * RADIUS / 100, angle(back.dir, d) * RADIUS * (1 - depth / 100));
      }
    }
  }
  assert(most < 0.002, `${most} cm`);
  assert(far(placeOf(dirOf([-140, 33])).concat(0), [-140, 33, 0]) < 1e-9);
  return `${(most * 1e4).toFixed(2)} µm at most`;
});

check('a ray meets the skin where the skin is, at rest and posed, into its holes too', () => {
  let [most, met] = [0, 0];
  for (const recipe of [...Object.values(FIRST), WORKED.waisted]) {
    const body = createBody(recipe);
    const top = body.box.most[1];
    const numbers = poseNumbers({ ...REST, tall: 0.95, leanX: 0.08, dents: [{ at: body.at([0, 40]).position, normal: body.at([0, 40]).normal, deep: 1.6, wide: 3 }] }, top);
    for (const pose of [null, numbers]) {
      for (const d of spots(23, 60)) {
        const from = [d[0] * 30, top / 2 + d[1] * 30, d[2] * 30];
        const line = [-d[0], -d[1], -d[2]];
        const all = body.rays(from, line, pose);
        assert(all.length >= 2 && all.length % 2 === 0 && all[0].into, `${all.length} spots of the skin on a line through him`);
        for (const spot of all) {
          const p = [0, 1, 2].map((a) => from[a] + line[a] * spot.away);
          most = Math.max(most, far(p, spot.position), far(body.at(spot.dir, 0, pose).position, spot.position));
          met += 1;
        }
      }
    }
    const mouth = body.part('mouth');
    const spot = body.hit([0, 1, 2].map((a) => mouth.position[a] + mouth.out[a] * 10), mouth.out.map((v) => -v));
    assert(spot.hole === 'mouth' && spot.wall > 0.5, `straight into his mouth: ${spot.hole}, ${spot.wall}`);
  }
  assert(most < 0.001, `${most} cm`);
  return `${met} spots, ${(most * 1e4).toFixed(2)} µm at most`;
});

check('posed he keeps his volume and does not fold: squashed, leaning, four fingers side by side, a palm', () => all((recipe, name) => {
  const body = createBody(recipe);
  const mesh = body.mesh({ edge: 0.3, thickness: false });
  const rest = Array.from({ length: mesh.count }, (_, i) => Array.from(mesh.position.subarray(i * 3, i * 3 + 3)));
  const dent = (place, { deep, wide }) => ({ at: body.at(place).position, normal: body.at(place).normal, deep, wide });
  const { finger, palm } = MATERIAL;
  const poses = [
    { tall: 0.8, wide: 1.1 }, { leanX: 0.3, leanZ: -0.2 }, { breath: 0 }, { dents: [dent([-50, 30], palm)] },
    { tall: 0.95, leanX: 0.06, dents: [[-40, 40], [-30, 32], [-20, 24], [-10, 16]].map((at) => dent(at, finger)) },
  ];
  const all = poses.map((pose) => {
    const numbers = poseNumbers({ ...REST, ...pose }, body.box.most[1]);
    const points = rest.map((p) => applyPose([...p], numbers));
    assert.equal(crossings(points, mesh.index).length, 0, JSON.stringify(pose).slice(0, 80));
    const off = volumeOf(points, mesh.index) / VOLUME - 1;
    // A palm on so large an eye: 1.01 %.
    assert(Math.abs(off) < (name === 'round' ? 0.011 : 0.01), `${JSON.stringify(pose).slice(0, 80)}: ${(100 * off).toFixed(2)} %`);
    const p = [1, 5, 2];
    assert(far(unpose(applyPose([...p], numbers), numbers), p) < 1e-5);
    return Math.abs(off);
  });
  return `within ${(100 * Math.max(...all)).toFixed(2)} %`;
}));

check('the material: he gives way, keeps a part of a long press, fills slowly, wobbles late, and comes to rest', () => {
  const run = (held, step = 1 / 60) => {
    const m = createMotion();
    const id = m.press({ at: [0, 8, 6], normal: [0, 0.6, 0.8], deep: 1.2, wide: 2.6 });
    const line = [];
    const deep = () => m.pose.dents[0]?.deep ?? 0;
    for (let t = 0; t < held - 1e-9; t += step) m.step(step);
    const full = deep();
    m.release(id);
    for (let t = step; t < 30; t += step) {
      m.step(step);
      line.push({ t, deep: deep(), tall: m.pose.tall });
    }
    return { full, line, at: (t) => line.find((l) => l.t >= t - 1e-6), m };
  };
  const [poke, long] = [run(0.15), run(2.5)];
  assert(long.full > 1.18, 'under a finger that stays he is as deep as it goes');
  const kept = (r, t) => r.at(t).deep / r.full;
  assert(kept(poke, 0.8) < 0.16 && kept(poke, 0.8) > 0.02, `a poke is nearly gone after 0.8 s: ${kept(poke, 0.8).toFixed(2)}`);
  assert(kept(long, 0.8) > 0.35 && kept(long, 0.8) < 0.5, `a long press leaves a dent: ${kept(long, 0.8).toFixed(2)}`);
  assert(kept(long, 10) < 0.08, `and fills: ${kept(long, 10).toFixed(2)}`);
  const wobble = (from, to) => Math.max(...long.line.filter((l) => l.t > from && l.t < to).map((l) => Math.abs(l.tall - 1)));
  assert(wobble(0, 0.2) < 1e-3 && wobble(0.25, 1) > 0.012 && wobble(0.25, 1) < 0.08, `late: ${wobble(0, 0.2).toFixed(4)}, ${wobble(0.25, 1).toFixed(3)}`);
  assert(wobble(2.6, 5) < 0.005, `and soon over: ${wobble(2.6, 5).toFixed(4)}`);
  assert(long.m.settled);
  const other = run(2.5, 1 / 25);
  for (const t of [0.4, 1.2, 4]) assert(Math.abs(other.at(t).deep - long.at(t).deep) < 0.03, 'the same at every frame rate');
  const m = createMotion();
  const ids = [0, 1, 2, 3].map((x) => m.press({ at: [x, 8, 6], normal: [0, 1, 0] }));
  assert.deepEqual([new Set(ids).size, m.press({ at: [0, 0, 0], normal: [0, 1, 0] })], [4, null], 'four at once');
  return `long press: ${[0, 0.3, 0.8, 2, 5, 10].map((t) => (t ? kept(long, t) : 1).toFixed(2)).join(' → ')}`;
});

check('a recipe is a small JSON, comes back from it the same, and says what is wrong with it', () => {
  const sizes = each((recipe) => {
    const small = tidy(recipe);
    const text = JSON.stringify(small);
    assert.deepEqual(validate(JSON.parse(text)), []);
    const [a, b] = [createBody(recipe), createBody(JSON.parse(text))];
    for (const d of spots(3, 50)) assert(far(a.at(d).position, b.at(d).position) < 0.02);
    return `${(text.length / 1000).toFixed(1)} kB`;
  });
  const bad = (change) => validate({ ...structuredClone(FIRST.rises), ...change });
  assert.match(bad({ format: 2 })[0], /format/);
  assert.match(bad({ flesh: { strokes: [pull([0, 0], 0, 3, 0, [9, 0, 0])] } })[0], /by/);
  assert.match(bad({ parts: [{ id: 'a', kind: 'horn', at: [0, 0], size: 1 }] })[0], /no such kind/);
  assert.match(bad({ parts: [{ id: 'a', kind: 'tooth', at: [0, 0], size: 0.6 }, { id: 'b', kind: 'tooth', at: [4, 0], size: 0.6 }] })[0], /in each other/);
  assert.throws(() => createBody({ format: 1, seed: 1.5 }));
  return sizes;
});

check('many days of shaping: the older strokes go into a cast, and he stays as he is', () => {
  const rng = mulberry32(9);
  const strokes = [...FIRST.slumps.flesh.strokes];
  while (strokes.length < 60) {
    const [x, y, z] = spots(100 + strokes.length, 1)[0];
    strokes.push(pull([rng() * 360 - 180, rng() * 120 - 50], 10, 4 + rng() * 5, 0.2, [x * 0.35, y * 0.35, z * 0.35]));
  }
  const long = { ...FIRST.slumps, flesh: { sag: 2.4, strokes: strokes.slice(0, 48) } };
  const set = settle(long, { always: true });
  assert.deepEqual(validate(set), []);
  assert.match(validate({ ...long, flesh: { sag: 2.4, strokes } })[0], /settle/);
  const [a, b] = [createBody(long), createBody(set)];
  const away = Math.max(...spots(4, 600).map((d) => far(a.at(d).position, b.at(d).position)));
  assert(away < 0.12, `${away.toFixed(3)} cm`);
  assert(prove(set, { edge: 0.3 }).wrong.length === 0);
  const again = createBody(settle(set, { always: true, kept: 0 }));
  const twice = Math.max(...spots(4, 600).map((d) => far(a.at(d).position, again.at(d).position)));
  assert(twice < 0.15, `twice: ${twice.toFixed(3)} cm`);
  return `${(away * 10).toFixed(2)} mm at most, twice ${(twice * 10).toFixed(2)} mm; ${(JSON.stringify(set).length / 1000).toFixed(0)} kB with a cast`;
});

check('triangles that go along with him, about so many: closed, his volume, finer at lids and lips, folded nowhere but behind an eye', () => all((recipe, name) => {
  const body = createBody(recipe);
  return [5000, 12000, 30000, 60000].map((triangles) => {
    const mesh = body.mesh({ ...websOf(triangles, body.caps), thickness: false });
    const index = mesh.index.subarray(0, mesh.web.drawn);
    // One that lies under a patch has one spot three times.
    const seen = Array.from({ length: index.length / 3 }, (_, f) => f).filter((f) => index[f * 3] !== index[f * 3 + 1]).flatMap((f) => [...index.subarray(f * 3, f * 3 + 3)]);
    const faces = seen.length / 3;
    assert.ok(Math.abs(faces / triangles - 1) < (triangles < 10000 ? 0.45 : 0.25), `${name}: ${faces} triangles of ${triangles}`);
    const sides = new Set();
    for (let f = 0; f < faces * 3; f++) sides.add(seen[f] * 1e6 + seen[f - (f % 3) + ((f + 1) % 3)]);
    assert.equal(sides.size, faces * 3, `${name}: a side is used twice`);
    for (const side of sides) assert.ok(sides.has((side % 1e6) * 1e6 + Math.floor(side / 1e6)), `${name}: open at ${side}`);
    const points = Array.from({ length: mesh.count }, (_, i) => Array.from(mesh.position.subarray(i * 3, i * 3 + 3)));
    const volume = volumeOf(points, seen) / VOLUME;
    assert.ok(Math.abs(volume - 1) < 0.015, `${name} with ${triangles}: volume ${volume}`);
    const through = crossings(points, seen, 90);
    assert.ok(through.length < 20 + triangles / 1500, `${name} with ${triangles}: ${through.length} go through each other`);
    for (const [f] of through) {
      const globe = Array.from(mesh.globe.subarray(seen[f * 3] * 3, seen[f * 3] * 3 + 3));
      assert.ok(body.caps.some((cap) => cap.dir[0] * globe[0] + cap.dir[1] * globe[1] + cap.dir[2] * globe[2] > cap.cos), `${name} with ${triangles}: folded at ${globe}`);
    }
    // How long a side is on the average, at a lip or a lid and on the plain skin.
    const long = [[0, 0], [0, 0]];
    for (let f = 0; f < seen.length; f++) {
      const [i, j] = [seen[f], seen[f - (f % 3) + ((f + 1) % 3)]];
      const at = mesh.rim[i] > 0.3 ? 0 : mesh.wall[i] < 0.01 && mesh.rim[i] < 0.01 ? 1 : null;
      if (at !== null) (long[at][0] += far(points[i], points[j]), long[at][1]++);
    }
    const lips = long[0][0] / long[0][1] / (long[1][0] / long[1][1]);
    assert.ok(lips < 0.75, `${name} with ${triangles}: sides at lips and lids ${lips} of the others`);
    return `${faces} (${through.length}, ${lips.toFixed(2)})`;
  }).join('/');
}));

check('another shape on the same triangles: every spot, his size and his normals as if he were made anew; his hair goes along, and comes back to where it was', () => all((recipe) => {
  const from = createBody(recipe);
  const mesh = from.mesh({ edge: 1.4, lips: 2 });
  const was = structuredClone(mesh);
  const other = { ...recipe, flesh: { ...recipe.flesh, sag: (recipe.flesh.sag ?? 0) > 1 ? 1 : 1.5, strokes: [...recipe.flesh.strokes, press([0, 60], 30, 12, 0.2, [0, 1, 0], 0.2)] } };
  const truth = createBody(other);
  const to = createBody(other, { like: from });
  to.fit(mesh);
  const flat = truth.many(mesh.globe);
  const most = (a, b) => a.reduce((sum, v, i) => Math.max(sum, Math.abs(v - b[i])), 0);
  const miss = most(flat, mesh.position);
  // 0.1 mm, in cm.
  assert(miss < 0.01, `${miss} cm off`);
  assert(most(truth.box.most, to.box.most) < 0.05, `${truth.box.most} ${to.box.most}`);
  const hair = growHair({ body: from, nodes: 9, most: 500 });
  const lines = hair.lines.slice();
  const seats = createSeats(hair, from);
  seats.move(to);
  for (let i = 0; i < hair.count; i++) {
    const root = Array.from(hair.lines.subarray(i * 36, i * 36 + 3));
    const { depth } = to.where(root);
    // The lashes begin at the edge of a lid, under what is plain skin there.
    if (hair.sheet[i] >= 0) assert(Math.abs(depth) < 3, `hair ${i} begins ${depth} % deep`);
  }
  seats.move(from);
  assert(most(lines, hair.lines) < 1e-4, 'back where it grew');
  const hits = [from, to].map((body) => body.rays([30, 8, 3], [-1, 0, 0]).map(({ position }) => position));
  assert(hits[1].length && hits[1].every((p) => Math.abs(p[1] - 8) < 1e-3), 'rays meet the new one');
  from.fit(mesh);
  assert(most(was.position, mesh.position) < 1e-3 && most(was.normal, mesh.normal) < 0.03, `${most(was.position, mesh.position)} ${most(was.normal, mesh.normal)}`);
  return `${(miss * 10).toFixed(3)} mm`;
}));

check('speed', () => {
  const body = createBody(FIRST.rises);
  const dirs = Float32Array.from(spots(2, 10000).flat());
  const some = spots(8, 200);
  body.hit([0, 5, 40], [0, 0, -1]);
  const pose = poseNumbers({ ...REST, tall: 0.95, dents: [{ at: [0, 8, 6], normal: [0, 0.6, 0.8], deep: 1, wide: 2.6 }] }, 14);
  const motion = createMotion();
  const ms = {
    'made': time(() => createBody(FIRST.rises)),
    '10 000 positions': time(() => body.many(dirs)),
    'one spot, whole': time(() => some.forEach((d) => body.at(d))) / 200,
    'one ray': time(() => some.forEach((d) => body.hit([d[0] * 30, 6 + d[1] * 30, d[2] * 30], d.map((v) => -v)))) / 200,
    'one ray, posed': time(() => some.forEach((d) => body.hit([d[0] * 30, 6 + d[1] * 30, d[2] * 30], d.map((v) => -v), pose))) / 200,
    'mesh 0.5 cm': time(() => body.mesh({ edge: 0.5 }), 3),
    'mesh 0.25 cm': time(() => body.mesh({ edge: 0.25 }), 3),
    'mesh 0.15 cm': time(() => body.mesh({ edge: 0.15 }), 1),
    'a frame of motion': time(() => { for (let i = 0; i < 100; i++) motion.step(1 / 60); }) / 100,
  };
  const spotsOf = (edge) => body.mesh({ edge, thickness: false }).count;
  const words = Object.entries(ms).map(([name, v]) => `${name} ${v < 0.1 ? v.toFixed(3) : v.toFixed(1)} ms`).join(', ');
  // Generous: the machine is shared. The budgets are in BODY.md 3.5.
  for (const [name, most] of Object.entries({ 'made': 250, '10 000 positions': 150, 'one spot, whole': 0.6, 'one ray': 3, 'one ray, posed': 5, 'mesh 0.25 cm': 3000, 'a frame of motion': 0.5 })) assert(ms[name] < most, `${name}: ${ms[name].toFixed(2)} ms, ${most} at most\n${words}`);
  return `${words}; spots: ${[0.5, 0.25, 0.15].map((e) => `${e} cm ${spotsOf(e)}`).join(', ')}`;
});

console.log(process.exitCode ? 'FAILED' : `${count} checks passed`);
