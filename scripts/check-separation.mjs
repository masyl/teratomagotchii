#!/usr/bin/env bun
/**
 * Hands and what they hold do not go through things (ARCHITECTURE §7.5), every package real, at both sizes. Measured on the
 * vertices of the hands and of the held thing against the meshes of what stands there, not on what the game computes with.
 * `--at-work` leaves out the long way over the whole desk. `--query renderer=…` adds URL parameters; `--off` shows what the measure finds without the separation (it must fail).
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const extra = process.argv.includes('--query') ? `&${process.argv[process.argv.indexOf('--query') + 1]}` : '';
const OFF = process.argv.includes('--off');
const atWork = process.argv.includes('--at-work');
const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game, off) => {
  const { debug, time, interactables } = game;
  const V = game.camera.position.constructor;
  // Only where things are is measured: no picture is drawn for the many thousand frames of it.
  game.pipeline.render = () => {};
  if (off) for (const hand of Object.values(game.hands)) Object.assign(hand, { nudge() {}, tilt() {} });
  const it = (id) => interactables.get(id);
  const verts = (root, every) => {
    const out = [];
    root.updateMatrixWorld(true);
    root.traverseVisible((o) => {
      const p = o.geometry?.attributes.position;
      if (!o.isMesh || !p) return;
      for (let i = 0; i < p.count; i += every) out.push(new V().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
    });
    return out;
  };
  const faces = (root) => {
    const out = [];
    root.updateMatrixWorld(true);
    root.traverseVisible((o) => {
      const p = o.geometry?.attributes.position;
      if (!o.isMesh || !p || o.name === 'hair') return;
      const { index } = o.geometry;
      const v = Array.from({ length: p.count }, (_, i) => new V().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
      for (let i = 0; i < (index?.count ?? p.count); i += 3) out.push([0, 1, 2].map((k) => v[index ? index.getX(i + k) : i + k]));
    });
    return out;
  };
  /** Triangles → those over each square of the table, and the box around all of them; made once for a list. */
  const SQUARE = 1.5;
  const squareOf = (x, z) => Math.floor(x / SQUARE) * 4096 + Math.floor(z / SQUARE);
  const sorted = new WeakMap();
  const sort = (tris) => {
    if (sorted.has(tris)) return sorted.get(tris);
    const over = new Map();
    const box = [1e9, -1e9, 1e9, -1e9, -1e9];
    for (const tri of tris) {
      const [x0, x1] = [Math.min(...tri.map(({ x }) => x)), Math.max(...tri.map(({ x }) => x))];
      const [z0, z1] = [Math.min(...tri.map(({ z }) => z)), Math.max(...tri.map(({ z }) => z))];
      [box[0], box[1], box[2], box[3], box[4]] = [Math.min(box[0], x0), Math.max(box[1], x1), Math.min(box[2], z0), Math.max(box[3], z1), Math.max(box[4], ...tri.map(({ y }) => y))];
      for (let i = Math.floor((x0 - 1e-6) / SQUARE); i <= Math.floor((x1 + 1e-6) / SQUARE); i++) for (let j = Math.floor((z0 - 1e-6) / SQUARE); j <= Math.floor((z1 + 1e-6) / SQUARE); j++) {
        const key = i * 4096 + j;
        if (!over.has(key)) over.set(key, []);
        over.get(key).push(tri);
      }
    }
    sorted.set(tris, { over, box });
    return sorted.get(tris);
  };
  /** The highest point of `tris` over (x, z), or null. */
  const topAt = (tris, x, z) => {
    let top = null;
    for (const [a, b, c] of sort(tris).over.get(squareOf(x, z)) ?? []) {
      const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d;
      const w = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d;
      if (u < 0 || w < 0 || u + w > 1) continue;
      const y = u * a.y + w * b.y + (1 - u - w) * c.y;
      if (top === null || y > top) top = y;
    }
    return top;
  };
  /** How deep `points` are in `tris`: the shortest of the way up and the ways aside, cm. */
  const deep = (points, tris) => {
    const { box } = sort(tris);
    let worst = 0;
    for (const { x, y, z } of points) {
      if (x < box[0] || x > box[1] || z < box[2] || z > box[3] || y > box[4]) continue;
      const up = (topAt(tris, x, z) ?? -1e9) - y;
      if (up <= worst) continue;
      let least = up;
      for (let a = 0; a < 8 && least > worst; a++) for (let r = 0.5; r < least; r += 0.5) if ((topAt(tris, x + r * Math.cos(a * 0.785), z + r * Math.sin(a * 0.785)) ?? -1e9) < y) least = r;
      worst = Math.max(worst, least);
    }
    return worst;
  };
  const still = new Map();
  /** What stands on the table and belongs to the room, up to 18 cm: books, pencils, radio, cactus, the lamp's foot. */
  const { bounds, group } = game.scenes.current;
  const props = faces(group).filter((t) => {
    const y = t.map((p) => p.y);
    return Math.max(...y) > 0.5 && Math.max(...y) <= 18 && Math.min(...y) > -0.5 && t.every(({ x, z }) => x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ);
  });
  window.sep = {
    it,
    fresh(mode = 'right') {
      game.controls.drop('all', { force: true });
      for (const side of ['left', 'right']) game.controls.setSource(side, null);
      game.controls.setMode(mode);
      game.gotchii.reset();
      game.gotchii.setCare({ wet: 0 });
      game.objects.reset();
      debug.moveTo([4, 0, 12]);
      time.advance(0.8);
      still.clear();
    },
    tap(target, settle = 0.8) {
      debug.moveTo(target);
      time.advance(0.35);
      const { x, y } = debug.screenOf(target);
      debug.pointer('down', x, y);
      time.advance(0.1);
      debug.pointer('up', x, y);
      time.advance(settle);
    },
    holding: () => game.state().controls.holding,
    back: () => game.state().controls.heldBack,
    /** How deep the hand `side` and its tool are in the wall of the container `on`: not what is near `tip`, or over the content. */
    wall(side, on, tip) {
      const { body, def: { opening } } = it(on);
      const outside = (p) => { const q = body.worldToLocal(p.clone()); return Math.hypot(q.x, q.z) > opening.radius; };
      const points = [game.hands[side].rig.mesh, game.controls.holding(side).object3D].flatMap((o) => verts(o, 1)).filter((p) => p.distanceTo(tip) > 6 && outside(p));
      return deep(points, faces(it(on).object3D));
    },
    /** How deep the right hand and what it holds are in the left one and what that holds, cm. */
    between() {
      const of = (side) => [game.hands[side].rig.mesh, game.controls.holding(side)?.object3D].filter(Boolean);
      return Math.max(...of('left').map((root) => { const f = faces(root); return Math.max(...of('right').map((o) => deep(verts(o, 9), f))); }));
    },
    /** How deep the hands `sides` and what they hold are in everything else, cm: { 'right/bowl': 2.1 }, over `slack`. */
    faults(sides, { slack, except = [] }) {
      const out = {};
      const held = new Set(sides.map((side) => game.controls.holding(side)).filter(Boolean));
      const movers = sides.map((side) => [side, verts(game.hands[side].rig.mesh, 3)]);
      for (const thing of held) movers.push([thing.id, verts(thing.object3D, 1)]);
      for (const [name, points] of movers) {
        const low = Math.max(0, ...points.filter(({ x, z }) => Math.abs(x) < 37 && z > -23 && z < 17).map(({ y }) => -y));
        if (low > slack) out[`${name}/table`] = +low.toFixed(2);
        const prop = deep(points, props);
        if (prop > slack) out[`${name}/props`] = +prop.toFixed(2);
        for (const other of interactables.list()) {
          if (held.has(other) || other.kind === 'fixture' || except.includes(other.id)) continue;
          let d;
          if (other.id === 'gotchii') d = Math.max(0, ...points.map((p) => { const c = game.gotchii.contact(p); return c ? c.depth - (c.zone === 'hair' ? 3 : 0) : 0; }));
          else {
            const key = `${other.id}|${other.object3D.matrixWorld.elements.map((e) => e.toFixed(1))}|${other.slot}`;
            if (!still.has(key)) still.set(key, faces(other.object3D));
            d = deep(points, still.get(key));
          }
          if (d > slack) out[`${name}/${other.id}`] = +d.toFixed(2);
        }
      }
      return out;
    },
  };
};

/** The way the pointer goes over the desk: along the table in five lines, x and z in cm. */
const LINES = [-21, -14, -6, 2, 9, 15];
/** How deep something may be in a thing, cm: at rest (the skin between the points the game looks at), and on the way at 30 cm/s. */
const AT_REST = 1.2;
const MOVING = 3;

async function suite([width, height]) {
  const tag = `${width}x${height}`;
  const reach = width < 600 ? 16 : 32;
  const h = await launch({ width, height, query: `mode=right&autoUpdate=false&footsteps=false${extra}` });
  try {
    await h.game(install, OFF);
    const bad = [];
    for (const [id, mode, guest] of atWork ? [['gotchii', 'both']] : [[null, 'right'], ['sponge', 'right'], ['towel', 'right'], ['brush', 'right'], ['spoon', 'right'], ['bowl', 'right'], ['jar', 'right'], ['basin', 'right'], ['gotchii', 'both'], ['towel', 'both'], [null, 'left'], ['sponge', 'left'], [null, 'right', true]]) {
      const r = await h.game((game, { id, mode, guest, reach, LINES }) => {
        const { sep } = window;
        sep.fresh(mode);
        if (guest) {
          // The spoon stands in the bowl, the sponge floats in the basin.
          for (const [thing, on] of [['spoon', 'bowl'], ['sponge', 'basin']]) for (const target of [thing, on, on]) sep.tap(target);
          if (!sep.it('spoon').slot || !sep.it('sponge').slot) return { error: 'the slots are empty' };
        }
        if (id) {
          sep.tap(id);
          if (!Object.values(sep.holding()).includes(id)) return { error: `${id} not taken` };
        }
        const sides = id && sep.it(id).heldBy.length === 2 ? ['left', 'right'] : [mode];
        const seen = { rest: {}, moving: {} };
        const note = (all, at) => { for (const [pair, d] of Object.entries(sep.faults(sides, { slack: 0.01 }))) if (!all[pair] || d > all[pair][0]) all[pair] = [d, ...at]; };
        let most = 0;
        let shiver = 0;
        let where = null;
        let settles = 0;
        for (const z of LINES) {
          const way = z % 2 ? 1 : -1;
          game.debug.moveTo([-way * reach, 0, z]);
          game.time.advance(0.8);
          for (let x = -reach; x < reach; x += 4) {
            for (let f = 1; f <= 8; f++) {
              game.debug.moveTo([way * (x + f / 2), 0, z]); // 30 cm/s
              game.time.advance(1 / 60);
            }
            note(seen.moving, [way * (x + 4), z]);
          }
          for (let x = -reach; x <= reach; x += 8) {
            game.debug.moveTo([x, 0, z]);
            game.time.advance(0.7);
            note(seen.rest, [x, z]);
            // Nothing moves, so the hand does not go back and forth; it may settle once, by a few cm (its fingers drift).
            const back = [];
            for (let f = 0; f < 90; f++) { game.time.advance(1 / 60); back.push(sep.back()[sides[0]]); }
            const net = Math.abs(back.at(-1) - back[0]);
            const moved = back.slice(1).reduce((sum, b, i) => sum + Math.abs(b - back[i]), 0) - net;
            settles = Math.max(settles, net);
            if (moved > shiver) [shiver, where] = [moved, [x, z, +back[0].toFixed(1), +back.at(-1).toFixed(1)]];
            most = Math.max(most, ...back);
          }
        }
        return { ...seen, most, shiver, where, settles };
      }, { id, mode, guest: !!guest, reach, LINES });
      assert(!r.error, r.error);
      const top = (all) => Object.fromEntries(Object.entries(all).sort((a, b) => b[1][0] - a[1][0]).slice(0, 3));
      const over = [[r.rest, AT_REST, 'at rest'], [r.moving, MOVING, 'moving']].flatMap(([all, most, how]) => Object.entries(all).filter(([, [d]]) => d > most).map(([pair, d]) => `${id ?? 'empty'}, ${how}: ${pair} ${d}`));
      if (r.shiver > 1) over.push(`${id ?? 'empty'} shivers: ${r.shiver.toFixed(1)} at ${r.where}`);
      if (r.settles > 6) over.push(`${id ?? 'empty'} settles late by ${r.settles.toFixed(1)}`);
      bad.push(...over);
      console.log(`${over.length ? 'BAD' : 'ok '} ${tag}: over the whole desk, ${mode}, with ${id ?? 'an empty hand'}${guest ? ', slots filled' : ''}`, JSON.stringify({ rest: top(r.rest), moving: top(r.moving), back: +r.most.toFixed(1), shiver: +r.shiver.toFixed(2), settles: +r.settles.toFixed(2) }));
    }
    assert.deepEqual(bad, []);

    // At work: the contact is exact, and the hand is out of the table and of everything else.
    for (const side of ['right', 'left']) {
      for (const [id, on] of [['spoon', 'bowl'], ['sponge', 'basin'], ['spoon', 'gotchii'], ['sponge', 'gotchii'], ['brush', 'gotchii'], ['towel', 'gotchii'], [null, 'gotchii']]) {
        const r = await h.game((game, [side, id, on]) => {
          const { sep } = window;
          sep.fresh(side);
          game.gotchii.setCare({ wet: 0.6 });
          if (id) sep.tap(id);
          game.debug.moveTo(on);
          game.time.advance(0.4);
          const { x, y } = game.debug.screenOf(on);
          game.debug.pointer('down', x, y);
          game.time.advance(0.45);
          const tool = id && sep.it(id);
          const tips = tool ? [tool.tipWorld(new (game.camera.position.constructor)())] : ['middle_pad', 'index_tip'].map((name) => game.hands[side].markerWorld(name, new (game.camera.position.constructor)()));
          // (He gives way under a finger.)
          const reached = on === 'gotchii' ? tips.some((tip) => game.gotchii.contact(tip, tool ? 1 : 3)) : !!tool.flags[tool.def.takes.flag];
          const faults = sep.faults([side], { slack: 1.2, except: [on] });
          const wall = on === 'gotchii' ? 0 : sep.wall(side, on, tips[0]);
          if (wall > (id === 'sponge' ? 3 : 1.2)) faults[on] = wall; // the hand around the wide sponge goes in with it
          game.debug.pointer('up', x, y);
          game.time.advance(0.3);
          return { reached, faults };
        }, [side, id, on]);
        assert.deepEqual(r, { reached: true, faults: {} }, `${side}: ${id} on ${on}`);
      }
    }
    passed(`${tag}: every tool reaches what it works on, with either hand, and nothing else`);

    // The quickest click, one frame, still dips.
    const quick = await h.game((game) => [['sponge', 'basin', 'wet'], ['spoon', 'bowl', 'loaded']].map(([id, on, flag]) => {
      const { sep } = window;
      sep.fresh('right');
      sep.tap(id);
      game.debug.moveTo(on);
      game.time.advance(0.25);
      const { x, y } = game.debug.screenOf(on);
      game.debug.pointer('down', x, y);
      game.time.advance(1 / 60);
      game.debug.pointer('up', x, y);
      game.time.advance(0.2);
      return sep.it(id).flags[flag];
    }));
    assert.deepEqual(quick, [true, true], 'a quick click dips');

    // Put down anywhere, it is set down: not swung up first over what the hand would be in, and dropped from there.
    const rise = await h.game((game, reach) => {
      const { sep } = window;
      const worst = [0];
      for (const id of ['sponge', 'towel', 'brush', 'spoon', 'bowl', 'basin', 'jar']) for (const at of [[4, 0, 12], [-13, 0, -4], [-reach, 0, 8], [reach, 0, -8]]) {
        sep.fresh('right');
        sep.tap(id);
        game.debug.moveTo(at);
        game.time.advance(0.4);
        const it = sep.it(id);
        const from = it.object3D.position.y;
        const { x, y } = game.debug.screenOf(at);
        game.debug.pointer('down', x, y);
        for (let f = 0; f < 60 && it.heldBy.length; f++) {
          game.time.advance(1 / 60);
          if (f === 4) game.debug.pointer('up', x, y);
          const up = it.object3D.position.y - from;
          if (up > worst[0]) worst.splice(0, 5, +up.toFixed(1), id, ...at);
        }
      }
      return worst;
    }, reach - 6);
    assert(rise[0] < 5, `put down, it rises: ${rise}`);
    passed(`${tag}: what is put down goes down`, rise);

    // The left hand rests, or stays where it holds something; the right one goes over the same place.
    for (const [left, right] of [[null, null], [null, 'brush'], ['sponge', null], ['sponge', 'spoon'], ['bowl', null]]) {
      const r = await h.game((game, [left, right]) => {
        const { sep } = window;
        sep.fresh('left');
        if (left) {
          sep.tap(left);
          game.debug.moveTo([-8, 0, 6]);
          game.time.advance(0.6);
        }
        game.controls.setMode('right');
        if (right) sep.tap(right);
        const held = sep.holding();
        const { x, z } = game.hands.left.markerWorld('palm_center');
        const deepest = [0];
        for (const dz of [-8, -3, 2]) for (const dx of [-8, 0, 8]) {
          const at = [Math.max(-34, x + dx), 0, Math.min(15, z + dz)];
          game.debug.moveTo(at);
          game.time.advance(0.8);
          const d = sep.between();
          if (d > deepest[0]) deepest.splice(0, 9, +d.toFixed(2), ...at.map(Math.round));
        }
        return { held, deepest };
      }, [left, right]);
      assert.deepEqual(r.held, { left, right });
      assert(r.deepest[0] <= 2, JSON.stringify([left, right, r]));
      passed(`${tag}: the right hand with ${right ?? 'nothing'} over the left one with ${left ?? 'nothing'}`, r.deepest);
    }
  } finally {
    await h.close();
  }
}

for (const size of [[1280, 800], [390, 844]]) await suite(size);
console.log('separation ok');
