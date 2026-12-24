/**
 * The outline around what a hand would act on (ARCHITECTURE §5, §7.4), every package real: that the
 * target the controls name is what a click then acts on, and which pixels the outline draws.
 * Shots: shots/outline-*.png.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const h = await launch({ query: 'renderer=classic&mode=right' });
let count = 0;
async function check(name, fn) {
  const note = await fn();
  count++;
  console.log(`ok  ${name}${note ? `  ${JSON.stringify(note)}` : ''}`);
}

await h.game((game) => {
  const { pipeline, controls, debug, time } = game;
  const o = (window.o = {
    log: [],
    /** Everything at its place, then `mode`, with { left, right } or { both } in the hands. */
    fresh(mode, held = {}) {
      controls.drop('all');
      for (const side of ['left', 'right']) controls.setSource(side, null);
      controls.setMode(mode);
      game.scenes.setLamp(true);
      game.objects.reset();
      game.gotchii.reset();
      game.gotchii.setCare({ wet: 0.6 }); // so the towel has something to do
      debug.moveTo([4, 0, 12]);
      time.advance(2.6);
      for (const [as, id] of Object.entries(held)) {
        controls.setMode(as);
        debug.click(id);
        time.advance(0.5);
      }
      controls.setMode(mode);
      o.over([4, 0, 12]);
      o.log.length = 0;
    },
    over(target) {
      debug.moveTo(target);
      time.advance(0.6);
      return game.state().controls.targets;
    },
    pixels() {
      pipeline.render();
      const gl = pipeline.renderer.getContext();
      const [w, height] = pipeline.sizes.scene;
      const data = new Uint8Array(w * height * 4);
      gl.readPixels(0, 0, w, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return { w, height, data };
    },
    /** Pixels (indices) that differ. */
    diff(a, b) {
      const out = [];
      for (let i = 0; i < a.data.length; i += 4) if ([0, 1, 2].some((c) => a.data[i + c] !== b.data[i + c])) out.push(i / 4);
      return out;
    },
    unmarked(fn) {
      const { marked } = pipeline;
      pipeline.marked = [];
      const out = fn();
      pipeline.marked = marked;
      return out;
    },
    hands(on) {
      for (const hand of Object.values(game.hands)) for (const part of [hand.mirror, hand.forearm.object]) part.visible = on;
    },
    /** 0, 1 or 2 per pixel: the silhouettes as the pipeline drew them. */
    marks() {
      const { target } = pipeline.marks;
      const half = new Uint16Array(target.width * target.height * 4);
      pipeline.render();
      pipeline.renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, half);
      return Array.from({ length: half.length / 4 }, (_, i) => ({ 0x3c00: 1, 0x4000: 2 })[half[i * 4 + 3]] ?? 0);
    },
    /** The pixels the outline changes, and how they lie to the silhouettes. */
    outline() {
      const drawn = o.diff(o.pixels(), o.unmarked(o.pixels));
      const marks = o.marks();
      const [w, height] = pipeline.sizes.scene;
      const beside = (i, mark) => [i % w ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w].some((n) => n >= 0 && n < w * height && marks[n] && marks[n] !== mark);
      let rim = 0;
      marks.forEach((mark, i) => (rim += !mark && beside(i, 0)));
      return { drawn, rim, marked: marks.filter(Boolean).length, inside: drawn.filter((i) => marks[i]).length, away: drawn.filter((i) => !beside(i, marks[i])).length };
    },
  });
  for (const name of ['grab', 'touch', 'refuse']) game.events.on(name, (e) => o.log.push({ name, ...e }));
});
const g = h.game;
const NONE = { left: null, right: null };

try {
  await check('the target is what a click acts on, with which hands: every thing, mode and load', async () => {
    const loads = [
      ['left'], ['right'], ['both'],
      ['right', { right: 'sponge' }], ['left', { left: 'spoon' }], ['right', { right: 'bowl' }], ['both', { right: 'brush' }],
      ['right', { left: 'bowl', right: 'spoon' }], ['left', { right: 'sponge' }], ['both', { left: 'towel', right: 'brush' }],
      ['both', { both: 'towel' }], ['right', { right: 'basin' }], ['both', { both: 'gotchii' }],
    ];
    let clicks = 0;
    let acted = 0;
    const found = {};
    for (const [mode, held = {}] of loads) {
      const results = await g((game, [mode, held]) => {
        const results = [];
        for (const it of game.interactables.list()) {
          o.fresh(mode, held);
          const before = game.state().controls.holding;
          const named = o.over(it.id);
          o.log.length = 0;
          const { x, y } = game.debug.screenOf(it.id);
          // Down long enough for a held tool to arrive, short enough for a tap.
          game.debug.pointer('move', x, y);
          game.time.advance(0.05);
          const again = game.state().controls.targets;
          game.debug.pointer('down', x, y);
          const during = [];
          for (let t = 0; t < 0.2; t += 1 / 60) {
            game.time.advance(1 / 60);
            during.push(game.state().controls.targets);
          }
          // What did a held tool come to?
          const did = { left: null, right: null };
          for (const side of ['left', 'right']) {
            const tool = game.controls.holding(side);
            if (!tool || before[side] !== tool.id || !tool.def?.use) continue;
            const tip = tool.tipWorld();
            const from = tool.def.takes && game.interactables.get(tool.def.takes.from);
            const near = from && tip.distanceTo(from.object3D.position) < from.def.opening.radius;
            if (game.gotchii.contact(tip, 1.2) && !game.gotchii.heldBy) did[side] = 'gotchii';
            else if (near && tool.flags[tool.def.takes.flag]) did[side] = from.id;
          }
          game.debug.pointer('up', x, y);
          game.time.advance(0.3);
          game.closeups.close({ now: true }); // the radio's touch opens one
          for (const e of o.log) if (e.name !== 'refuse') for (const side of e.sides ?? [e.side]) did[side] = e.id;
          results.push({ id: it.id, named, again, did, during, refused: o.log.some((e) => e.name === 'refuse') });
        }
        return results;
      }, [mode, held]);
      for (const r of results) {
        const what = `${mode} ${JSON.stringify(held)} on ${r.id}: ${JSON.stringify({ ...r, during: r.during.at(-1) })}`;
        assert.deepEqual(r.named, r.again, what);
        assert.deepEqual(r.did, r.again, what);
        if (r.refused) assert.deepEqual(r.named, NONE, what);
        clicks++;
        acted += r.did.left || r.did.right ? 1 : 0;
        found[`${mode} ${Object.values(held)} ${r.id}`] = r.did;
      }
    }
    for (const [what, did] of Object.entries({
      'right sponge basin': { left: null, right: 'basin' }, 'right sponge gotchii': { left: null, right: 'gotchii' }, 'right sponge brush': NONE,
      'right bowl,spoon bowl': { left: null, right: 'bowl' }, 'both brush gotchii': { left: null, right: 'gotchii' }, 'both brush sponge': { left: 'sponge', right: null },
      'both towel gotchii': { left: 'gotchii', right: 'gotchii' }, 'both towel,brush gotchii': NONE, 'left sponge basin': NONE, 'right  basin': { left: 'basin', right: 'basin' },
      'left  lamp': { left: 'lamp', right: null }, 'right sponge lamp': NONE, 'both brush lamp': { left: 'lamp', right: null }, 'both towel lamp': NONE, 'both gotchii lamp': NONE,
    })) assert.deepEqual(found[what], did, what);
    return { clicks, acted };
  });

  await check('it follows the pointer; nothing over the free table; steady while a hand takes and pokes', async () => {
    const s = await g((game) => {
      const out = {};
      o.fresh('right');
      out.path = ['sponge', [0, 0, 14], 'brush', 'gotchii', [4, 0, 12]].map((t) => o.over(t).right);
      out.table = game.pipeline.marked.length;
      const during = (target, seconds) => {
        o.fresh('right');
        o.over(target);
        const { x, y } = game.debug.screenOf(target);
        const seen = [];
        game.debug.pointer('down', x, y);
        for (let t = 0; t < seconds; t += 1 / 60) {
          if (t > 0.08) game.debug.pointer('up', x, y);
          game.time.advance(1 / 60);
          seen.push(game.controls.holding('right') ? 'held' : game.state().controls.targets.right);
        }
        return seen.filter((v, i) => v !== seen[i - 1]);
      };
      out.take = during('brush', 0.4);
      out.poke = during('gotchii', 0.4);
      // Holding, over the table: the held thing itself gets none.
      o.fresh('right', { right: 'sponge' });
      out.held = [game.state().controls.holding.right, game.pipeline.marked.length];
      return out;
    });
    assert.deepEqual(s, { path: ['sponge', null, 'brush', 'gotchii', null], table: 0, take: ['brush', 'held'], poke: ['gotchii'], held: ['sponge', 0] });
  });

  await check('exactly one pixel, around the silhouette, never on it, at the five densities', async () => {
    const out = {};
    for (const id of ['sponge', 'basin', 'towel', 'brush', 'spoon', 'bowl', 'gotchii', 'lamp']) {
      for (const step of [0, 1, 2, 3, 4, 5]) {
        const s = await g((game, [id, step]) => {
          const { pipeline } = game;
          o.fresh('right');
          pipeline.setDensity(step);
          o.over(id);
          o.hands(false);
          const line = o.outline();
          // The same silhouette, found without the pipeline's: what changes when the thing goes.
          const { object3D } = game.interactables.get(id);
          const marks = o.marks();
          const seen = o.unmarked(() => {
            const there = o.pixels();
            object3D.visible = false;
            const gone = o.pixels();
            object3D.visible = true;
            return o.diff(there, gone);
          });
          o.hands(true);
          return { ...line, drawn: line.drawn.length, seen: seen.length, off: seen.filter((i) => !marks[i]).length };
        }, [id, step]);
        const what = `${id} at density ${step + 1}: ${JSON.stringify(s)}`;
        assert.deepEqual([s.inside, s.away, s.off], [0, 0, 0], what);
        assert(s.seen > s.marked * (id === 'lamp' ? 0.8 : 0.9), what); // the basin stands before the foot of the lamp
        assert(s.drawn > s.rim * (id === 'lamp' ? 0.8 : 0.9), what); // whole, but for a few pixels whose colour does not change
        if (step === 1) out[id] = [s.drawn, s.rim];
      }
    }
    await g((game) => game.pipeline.setDensity(1));
    return out;
  });

  await check('faint: a visible step, far from a solid line', async () => {
    const s = await g((game) => {
      o.fresh('right');
      o.over('brush');
      const [a, b] = [o.pixels(), o.unmarked(o.pixels)];
      const steps = o.diff(a, b).map((i) => [0, 1, 2].reduce((sum, c) => sum + Math.abs(a.data[i * 4 + c] - b.data[i * 4 + c]), 0) / 3).sort((x, y) => x - y);
      return { median: Math.round(steps[steps.length >> 1]), most: Math.round(steps.at(-1)) };
    });
    assert(s.median > 25 && s.most < 130, JSON.stringify(s));
    return s;
  });

  await check('hands, and what stands before the thing, hide it', async () => {
    const s = await g((game) => {
      const out = {};
      o.fresh('right');
      o.over('brush');
      const line = new Set(o.outline().drawn);
      const [bare, covered] = o.unmarked(() => {
        const covered = o.pixels();
        o.hands(false);
        const bare = o.pixels();
        o.hands(true);
        return [bare, covered];
      });
      out.onHand = o.diff(bare, covered).filter((i) => line.has(i)).length;
      o.hands(false);
      out.behindHand = o.outline().drawn.length - line.size;
      // The basin moved behind Gotchii: a script points at it.
      const basin = game.interactables.get('basin').object3D;
      basin.position.set(-4, basin.position.y, -18);
      const spot = basin.position.clone();
      game.controls.setSource('right', game.controls.sources.script(() => ({ active: true, point: spot })));
      game.time.advance(0.3);
      out.target = game.state().controls.targets.right;
      const { drawn, rim } = o.outline();
      const body = game.interactables.get('gotchii').object3D;
      const his = o.unmarked(() => {
        const there = o.pixels();
        body.visible = false;
        const gone = o.pixels();
        body.visible = true;
        return new Set(o.diff(there, gone));
      });
      Object.assign(out, { onHim: drawn.filter((i) => his.has(i)).length, drawn: drawn.length, rim });
      o.hands(true);
      return out;
    });
    assert.equal(s.onHand, 0);
    assert(s.behindHand > 20, JSON.stringify(s));
    assert(s.target === 'basin' && s.onHim <= 2 && s.drawn > 40 && s.drawn < s.rim - 20, JSON.stringify(s));
    await h.shot('outline-behind');
    return s;
  });

  await check('two hands, two things: both outlined, also where they overlap', async () => {
    const s = await g((game) => {
      o.fresh('both');
      const at = (id) => game.interactables.get(id).object3D.position;
      at('brush').set(-12, at('brush').y, 9);
      const point = (id) => game.controls.sources.script(() => ({ active: true, point: at(id) }));
      game.controls.setSource('left', point('towel'));
      game.controls.setSource('right', point('brush'));
      game.time.advance(0.5);
      o.hands(false);
      const { targets } = game.state().controls;
      const line = o.outline();
      const marks = new Set(o.marks());
      o.hands(true);
      return { targets, things: marks.has(1) && marks.has(2), ...line, drawn: line.drawn.length };
    });
    assert.deepEqual([s.targets, s.things, s.away], [{ left: 'towel', right: 'brush' }, true, 0], JSON.stringify(s));
    assert(s.inside > 5 && s.drawn > s.rim * 0.8, JSON.stringify(s)); // inside: the nearer one's line on the other
    await h.shot('outline-two');
  });

  for (const [name, mode, held, target] of [
    ['sponge', 'right', {}, 'sponge'], ['gotchii', 'right', {}, 'gotchii'], ['basin', 'both', {}, 'basin'],
    ['spoon', 'left', {}, 'spoon'], ['wash', 'right', { right: 'sponge' }, 'gotchii'], ['dip', 'right', { right: 'sponge' }, 'basin'], ['none', 'right', {}, [4, 0, 12]], ['lamp', 'right', {}, 'lamp'],
  ]) {
    await g((game, [mode, held, target]) => (o.fresh(mode, held), o.over(target)), [mode, held, target]);
    await h.shot(`outline-${name}`);
  }
  console.log(`outline ok, ${count} checks`);
} finally {
  await h.close();
}
