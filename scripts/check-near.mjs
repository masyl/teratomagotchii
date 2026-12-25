#!/usr/bin/env bun
/**
 * The near view (ARCHITECTURE §10.7), every package real: in and out by every way, by mouse and by finger, at every place, with both hands; the
 * tip of the tool stays where it is pointed; nothing but Gotchii can be hit; how fine a line, a rub and a snip are; around him; both
 * renderers, every pixel size; the time a frame takes. Shots: shots/near-*.png.
 *
 * bun scripts/check-near.mjs [ways|places|fine|look|turn]
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PARTS, WIDTH, createInk } from '../src/gotchii/ink.js';
import { launch } from './lib/harness.mjs';

const only = process.argv[2];
const angles = process.argv[3] === 'angles';
const PLACES = ['desk', 'bed', 'window', 'mirror', 'floor'];
let count = 0;
async function check(name, fn) {
  const note = await fn();
  count++;
  console.log(`ok  ${name}${note ? `  ${typeof note === 'string' ? note : JSON.stringify(note)}` : ''}`);
}

const install = (game) => {
  const { debug, time } = game;
  const mouse = {};
  const finger = { pointerId: 7, pointerType: 'touch' };
  const play = {
    /** What the pointer is: {} a mouse. */
    by: mouse,
    at: [innerWidth / 2, innerHeight / 8],
    finger: () => (play.by = finger),
    seen: [],
    /** A place on him, from his middle, cm: x to the right, z to the front of the room. */
    on: (x, y, z) => {
      const c = game.gotchii.center();
      return [c.x + x, c.y + y, c.z + z];
    },
    to(target, s = 0.5) {
      const { x, y } = Array.isArray(target) && target.length === 2 ? { x: target[0], y: target[1] } : debug.screenOf(target);
      play.at = [x, y];
      debug.pointer('move', x, y, play.by);
      time.advance(s);
    },
    down: () => debug.pointer('down', ...play.at, play.by),
    up: () => debug.pointer('up', ...play.at, play.by),
    click(target) {
      play.to(target);
      play.down();
      time.advance(0.12);
      play.up();
      time.advance(0.8);
    },
    /** Pressed, from place to place, `s` seconds each. */
    line(points, s = 0.5, each = () => {}) {
      play.to(points[0]);
      play.down();
      time.advance(0.35);
      for (const p of points.slice(1)) {
        const [a, b] = [play.at, Object.values(debug.screenOf(p))];
        for (let k = 1, n = Math.round(s * 60); k <= n; k++) {
          play.at = [0, 1].map((i) => a[i] + ((b[i] - a[i]) * k) / n);
          debug.pointer('move', ...play.at, play.by);
          time.advance(1 / 60);
          each();
        }
      }
    },
    async go(place) {
      if (game.scenes.current.id !== place) {
        const done = game.scenes.goTo(place, { fade: 0 });
        time.advance(0.5);
        await done;
        time.advance(1);
      }
    },
    /** Everything as at the start, with this tool in the hand (at its own place), away from him. */
    async with(id, mode = 'right') {
      play.up();
      game.controls.drop('all', { force: true });
      game.controls.setMode(mode);
      game.near.set(true);
      game.gotchii.reset();
      game.near.reset();
      if (game.scenes.looking !== 'front') (game.scenes.look('front'), time.advance(1.5));
      const { place = 'desk' } = game.objects.get(id)?.def ?? {};
      if (!game.interactables.get(id)) await play.go({ scissors: 'mirror', comb: 'mirror', markers: 'floor' }[id] ?? place);
      time.advance(0.5);
      play.click(id);
      play.aside();
      return game.controls.holding(mode === 'left' ? 'left' : 'right')?.id;
    },
    aside: () => play.to([innerWidth * 0.5, innerHeight * 0.13], 0.4),
    camera: () => [...game.camera.position.toArray(), ...game.camera.quaternion.toArray(), game.camera.fov],
    /** Whether the camera is just where the place has it. */
    wide() {
      const v = game.scenes.view({ position: game.camera.position.clone(), quaternion: game.camera.quaternion.clone() });
      return [...v.position.toArray(), ...v.quaternion.toArray(), v.fov].every((n, i) => Math.abs(n - play.camera()[i]) < 1e-5);
    },
    in() {
      play.to(play.on(0, 2, 6.5), 1.2);
      return game.near.on && game.near.amount === 1;
    },
    /** From the pointer to the tip, CSS px. */
    off(it) {
      const s = debug.screenOf(it.tipWorld());
      return Math.hypot(s.x - play.at[0], s.y - (play.at[1] - (play.by === finger ? game.near.above * innerHeight / 2 : 0)));
    },
  };
  window.play = play;
  game.events.on('near', ({ on }) => play.seen.push(on));
};

for (const [size, phone] of [[[1280, 800], false], [[390, 844], true], [[844, 390], true]]) {
  if (only && only !== 'ways') break;
  const tag = `-${size.join('x')}`;
  const say = (name) => `${name} (${size.join('x')}, ${phone ? 'finger' : 'mouse'})`;
  const h = await launch({ near: true, size, phone, query: 'mode=right&lang=en&footsteps=0&fresh=1' });
  const { page, game: g } = h;
  try {
    await g(install);
    if (phone) await g(() => void play.finger());
    const button = (ui) => page.locator(`[data-ui="${ui}"]`);

    await check(say('over him with the tool it comes closer, before any press; carried past him it does not; it stays while the pointer is off him'), async () => {
      const s = await g(async (game) => {
        const out = { held: await play.with('brush'), wide: play.wide() };
        play.to(play.on(0, 2, 6.5), 0.06);
        play.aside();
        game.time.advance(1);
        out.past = [game.near.on, play.wide()];
        out.in = play.in();
        const was = play.camera();
        const moved = [];
        for (let i = 0; i < 6; i++) {
          play.to(i % 2 ? play.on(0, 2, 6.5) : [innerWidth * 0.5, innerHeight * 0.13], 0.4);
          moved.push(Math.hypot(...play.camera().slice(0, 3).map((v, k) => v - was[k])));
        }
        out.stays = [game.near.on, Math.max(...moved)];
        out.seen = play.seen;
        const { x, y } = game.debug.screenOf('gotchii');
        const edge = game.debug.screenOf(play.on(0, 9, 0));
        const low = game.debug.screenOf(play.on(0, -7, 0));
        out.fills = [Math.max((low.y - edge.y) / innerHeight, (game.debug.screenOf(play.on(7, 0, 0)).x - game.debug.screenOf(play.on(-7, 0, 0)).x) / innerWidth), Math.abs(x / innerWidth - 0.5), y / innerHeight];
        return out;
      });
      await h.shot(`near-in${tag}`);
      assert.deepEqual([s.held, s.wide, s.past, s.in, s.stays, s.seen], ['brush', true, [false, true], true, [true, 0], [true]], JSON.stringify(s));
      assert(s.fills[0] > 0.4 && s.fills[1] < 0.05, JSON.stringify(s.fills));
      return s.fills.map((v) => +v.toFixed(2));
    });

    await check(say('the buttons: Step back like that of a close-up, then Closer; neither keeps the keys; none is under the bar or over the action button'), async () => {
      assert.equal(await button('near-close').getAttribute('aria-label'), 'Step back (Esc)');
      const boxes = await page.evaluate(() => ['near-close', 'near-left', 'near-right', 'action', 'mode-right', 'place'].map((ui) => document.querySelector(`[data-ui="${ui}"]`)).filter((n) => n && !n.hidden && n.getClientRects().length).map((n) => { const { left, top, right, bottom } = n.getBoundingClientRect(); return [n.dataset.ui, left, top, right, bottom]; }));
      for (const [ui, left, top, right, bottom] of boxes) {
        assert(left >= 0 && top >= 0 && right <= size[0] && bottom <= size[1], `${ui} is out of the window`);
        for (const [other, l, t, r, b] of boxes) assert(ui === other || r <= left || l >= right || b <= top || t >= bottom, `${ui} over ${other}`);
        const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-ui]')?.dataset.ui, [(left + right) / 2, (top + bottom) / 2]);
        assert.equal(hit, ui);
      }
      if (phone) {
        // The drawer of the bar lies there while it is open; Escape shuts that first.
        await button('tools').tap();
        assert.deepEqual([await button('sound').isVisible(), await button('near-close').isVisible()], [true, false]);
        await page.keyboard.press('Escape');
        assert.deepEqual([await button('sound').isVisible(), await button('near-close').isVisible(), await g((game) => game.near.on)], [false, true, true]);
      }
      await (phone ? button('near-close').tap() : button('near-close').click());
      const out = await g((game) => { const now = [game.near.on, document.activeElement?.dataset?.ui ?? null]; game.time.advance(1); return [...now, play.wide(), game.controls.holding('right')?.id]; });
      assert.deepEqual(out, [false, null, true, 'brush']);
      // The tool is over him all along: not again by itself.
      await g(() => (play.in(), null));
      await page.keyboard.press('Escape');
      await g((game) => (game.time.advance(1), null));
      assert.deepEqual(await g((game) => { play.to(play.on(1, 2, 6.5), 1); return [game.near.on, play.wide()]; }), [false, true]);
      await h.shot(`near-stepped-back${tag}`);
      assert.equal(await button('near-closer').textContent(), 'Closer');
      await (phone ? button('near-closer').tap() : button('near-closer').click());
      assert.deepEqual(await g((game) => { game.time.advance(1); return [game.near.on, game.near.amount, document.activeElement?.dataset?.ui ?? null]; }), [true, 1, null]);
      await g((game) => { game.near.stepBack(); game.time.advance(1); });
      assert.deepEqual(await g((game) => { play.aside(); const off = game.near.on; return [off, play.in()]; }), [false, true]);
      return boxes.map(([ui]) => ui).join(', ');
    });

    await check(say('back again by: Esc, putting it down, going to another place, a close-up, a look aside, his turning inside out, somebody taking him, both resets, the switch'), async () => {
      const ways = {
        esc: async () => void (await page.keyboard.press('Escape')),
        drop: () => g((game) => void game.controls.drop('all')),
        place: () => g(() => play.go('bed')),
        closeup: () => g((game) => void game.closeups.open('radio')),
        look: () => g((game) => (game.scenes.look('left'), null)),
        inside: () => g((game) => void game.gotchii.flip(true)),
        taken: () => g((game) => void game.interactables.get('gotchii').heldBy.push('left')),
        gotchii: () => g((game) => (game.reset.gotchii(), null)),
        scene: () => g((game) => (game.reset.scene(), null)),
        setting: () => g((game) => void game.near.set(false)),
      };
      for (const [name, way] of Object.entries(ways)) {
        assert.deepEqual(await g(async () => { await play.go('desk'); return [await play.with('brush'), play.in()]; }), ['brush', true], name);
        await way();
        await page.waitForTimeout(30);
        const s = await g((game, name) => {
          game.time.advance(name === 'inside' ? 0.3 : 0.1);
          const on = game.near.on;
          game.time.advance(1);
          const own = game.closeups.current ? true : play.wide();
          const amount = game.near.amount;
          if (name === 'taken') game.interactables.get('gotchii').heldBy.length = 0;
          game.closeups.close({ now: true });
          return [on, own, amount];
        }, name);
        assert.deepEqual(s, [false, true, 0], name);
      }
      return Object.keys(ways).join(', ');
    });

    await check(say('a press that comes first: the picture waits for the end of the stroke; during a stroke it never moves; the tip stays where it is pointed'), async () => {
      const s = await g(async (game) => {
        await play.with('brush');
        const it = game.interactables.get('brush');
        const wide = play.camera();
        play.to(play.on(-2, 3, 6), 0);
        play.down();
        game.time.advance(0.6);
        const out = { first: [game.near.on, play.camera().every((v, i) => v === wide[i])] };
        play.up();
        game.time.advance(1.4);
        out.then = [game.near.on, game.near.amount];
        // Pressed half way in: it stops there until the end.
        game.near.stepBack();
        game.time.advance(1);
        play.aside();
        play.to(play.on(0, 3, 6), 0.4);
        out.half = game.near.amount;
        const was = play.camera();
        play.down();
        const offs = [];
        for (let i = 0; i < 40; i++) {
          game.time.advance(1 / 60);
          if (i > 25) offs.push(play.off(it));
        }
        out.still = play.camera().every((v, i) => v === was[i]);
        play.up();
        game.time.advance(1);
        out.end = game.near.amount;
        let still;
        let [moved, most, sum, n] = [0, 0, 0, 0];
        play.line([play.on(-3, 3, 6), play.on(3, 3, 6), play.on(2, -2, 6)], 0.8, () => {
          still ??= play.camera();
          if (play.camera().some((v, i) => v !== still[i])) moved++;
          const off = play.off(it);
          most = Math.max(most, off);
          sum += off;
          n++;
        });
        game.time.advance(0.4);
        out.stroke = { moved, most, mean: sum / n, end: play.off(it) };
        play.up();
        out.offs = Math.max(...offs);
        return out;
      });
      assert.deepEqual([s.first, s.then, s.still, s.end, s.stroke.moved], [[false, true], [true, 1], true, 1, 0], JSON.stringify(s));
      assert(s.half > 0.05 && s.half < 0.95, `half way: ${s.half}`);
      assert(s.offs < 3 && s.stroke.end < 1.5 && s.stroke.mean < 14, JSON.stringify(s));
      return { mean: +s.stroke.mean.toFixed(1), most: +s.stroke.most.toFixed(1), end: +s.stroke.end.toFixed(2) };
    });

    await check(say('nothing but him: all over the picture no other thing is pointed at, pressed, outlined or moved, and the other hand is out of it'), async () => {
      const s = await g(async (game) => {
        await play.with('brush');
        play.in();
        const before = JSON.stringify(game.objects.list.filter(({ id }) => id !== 'brush').map((o) => [o.id, o.slot, o.object3D.position.toArray().map((v) => +v.toFixed(2))]));
        const hit = new Set();
        for (let y = 0.12; y < 0.9; y += 0.11) {
          for (let x = 0.06; x < 1; x += 0.11) {
            play.to([x * innerWidth, y * innerHeight], 0.05);
            hit.add(game.controls.target('right')?.id ?? null);
            game.debug.pointer('down', ...play.at, play.by);
            game.time.advance(0.05);
            play.up();
          }
        }
        game.time.advance(0.5);
        const after = JSON.stringify(game.objects.list.filter(({ id }) => id !== 'brush').map((o) => [o.id, o.slot, o.object3D.position.toArray().map((v) => +v.toFixed(2))]));
        const wrist = game.debug.screenOf(game.hands.left.markerWorld('middle_tip', game.camera.position.clone()));
        return { hit: [...hit].sort(), same: before === after, held: game.controls.holding('right')?.id, on: game.near.on, marked: game.pipeline.marked.length, left: wrist.y / innerHeight };
      });
      assert.deepEqual([s.hit, s.same, s.held, s.on, s.marked], [['gotchii', null], true, 'brush', true, 0], JSON.stringify(s));
      assert(s.left > 1, `the left hand shows: ${s.left}`);
    });

    await check(say('around him in eight steps, by the buttons and the keys'), async () => {
      const s = await g(async (game) => {
        await play.with('brush');
        play.in();
        const steps = [];
        for (let i = 0; i < 8; i++) {
          document.querySelector('[data-ui="near-right"]').click();
          game.time.advance(1);
          const { y, w } = game.interactables.get('gotchii').object3D.quaternion;
          steps.push([game.near.turned, Math.round((2 * Math.atan2(y, w) * 180) / Math.PI)].map((d) => (d + 720) % 360));
        }
        return { steps, label: document.querySelector('[data-ui="near-right"]').getAttribute('aria-label') };
      });
      assert.deepEqual(s.steps, [45, 90, 135, 180, 225, 270, 315, 0].map((d) => [d, d]), JSON.stringify(s));
      if (!phone) {
        await page.keyboard.press('ArrowLeft');
        assert.equal(await g((game) => { game.time.advance(1); return game.near.turned; }), -45);
      } else await g((game) => { game.near.around(-1); game.time.advance(1); });
      return s.label;
    });
    assert.deepEqual(await g((game) => game.debug.errors), []);
  } finally {
    await h.close();
  }
}

if (!only || only === 'fine') {
  await check('the ink: a fine line has no gap, what is saved comes back cell by cell, and what an older game saved is whole triangles', () => {
    const { position } = new THREE.IcosahedronGeometry(1, 8).attributes;
    const corners = Array.from({ length: position.count / 3 }, (_, f) => [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, f * 3 + k)));
    const ink = createInk(corners);
    const [a, b] = [new THREE.Vector3(-0.6, 0.1, 0.8).normalize(), new THREE.Vector3(0.7, 0.3, 0.6).normalize()];
    ink.draw(a, b, 2, WIDTH.fine);
    const parted = corners.filter((_, f) => ink.parted(f)).length;
    assert(parted > 5);
    const saved = ink.save();
    const again = createInk(corners);
    again.load(JSON.parse(JSON.stringify(saved)));
    assert.deepEqual([again.total, again.save()], [ink.total, saved]);
    let gaps = 0;
    for (let i = 0; i <= 400; i++) {
      const at = a.clone().lerp(b, i / 400).normalize();
      if (again.draw(null, at, 2, 1e-4) > 0) gaps++;
    }
    assert.equal(gaps, 0, 'places on the line without ink');
    // As it was saved before the cells: triangle * 100 + colour * 10 + tenths.
    const old = [3 * 100 + 1 * 10 + 9, 250 * 100 + 3 * 10 + 9];
    again.load(old);
    assert.deepEqual([again.total, again.save(), again.parted(3)], [2, old, false]);
    return { parted, cells: PARTS ** 2 };
  });
}

if (!only || only === 'places') {
  const h = await launch({ near: true, query: 'mode=right&footsteps=0&fresh=1' });
  try {
    await h.game(install);
    await check('at every place, with each hand: in, a stroke where it is pointed, around, out', async () => {
      const offs = [];
      for (const mode of ['right', 'left']) {
        for (const place of PLACES) {
          const s = await h.game(async (game, [mode, place]) => {
            await play.go('desk');
            await play.with('brush', mode);
            await play.go(place);
            play.aside();
            const it = game.interactables.get('brush');
            const out = { place, held: game.controls.holding(mode)?.id, in: play.in() };
            const all = [];
            for (const spot of [[-4, 5, 3], [4, 4, 4], [0, -1, 6], [-5, 0, 4], [5.5, 1, 3]]) {
              play.to(play.on(...spot), 0.6);
              const waits = play.off(it);
              play.down();
              game.time.advance(0.5);
              all.push([Math.round(waits), +play.off(it).toFixed(1), game.controls.target(mode)?.id ?? null]);
              play.up();
              game.time.advance(0.5);
            }
            Object.assign(out, { all, off: Math.max(...all.map(([waits, off]) => (waits > 90 ? 999 : off))) });
            game.near.around(1);
            game.time.advance(1);
            return out;
          }, [mode, place]);
          await h.shot(`near-${place}-${mode}`);
          assert.deepEqual([s.held, s.in], ['brush', true], JSON.stringify(s));
          assert(s.off < 3, JSON.stringify(s));
          offs.push(+s.off.toFixed(1));
          assert.deepEqual(await h.game((game) => { game.near.stepBack(); game.time.advance(1); return play.wide(); }), true);
        }
      }
      return offs;
    });
    await check('on the pillow too: in, strokes where it is pointed, around, out, and he sits there as before', async () => {
      const s = await h.game(async (game) => {
        const him = game.interactables.get('gotchii');
        const it = game.interactables.get('brush');
        const held = () => ['left', 'right'].map((side) => game.controls.holding(side)?.id ?? null);
        await play.go('desk');
        await play.with('brush', 'right');
        await play.go('bed');
        game.controls.drop('all', { force: true });
        game.time.advance(1);
        // Both hands seat him; then the brush again, from where it lies on the bed.
        game.controls.setMode('both');
        play.click('gotchii');
        const lifted = held();
        play.click('pillow');
        game.time.advance(1.5);
        const seat = [him.slot, held()];
        game.controls.setMode('right');
        play.click('brush');
        play.aside();
        game.time.advance(1);
        const stand = () => [...him.object3D.position.toArray(), ...him.object3D.quaternion.toArray()];
        const was = stand();
        const out = { lifted, seat, held: held()[1], in: play.in(), offs: [] };
        for (const spot of [[-4, 4, 4], [3, 3, 5]]) {
          play.to(play.on(...spot), 0.8);
          play.down();
          game.time.advance(0.5);
          out.offs.push(+play.off(it).toFixed(1));
          play.up();
          game.time.advance(0.5);
        }
        game.near.around(1);
        game.time.advance(1);
        out.around = [game.near.on, game.near.turned];
        out.slot = him.slot;
        return { ...out, was };
      });
      await h.shot('near-on-the-pillow');
      const after = await h.game((game) => {
        game.near.stepBack();
        game.time.advance(2);
        const { object3D, slot } = game.interactables.get('gotchii');
        return { wide: play.wide(), slot, at: [...object3D.position.toArray(), ...object3D.quaternion.toArray()], errors: game.debug.errors };
      });
      const text = JSON.stringify([s, after]);
      assert(s.lifted.includes('gotchii'), text);
      assert.deepEqual([s.seat, s.held, s.in], [['pillow.seat', [null, null]], 'brush', true], text);
      assert(Math.max(...s.offs) < 3, text);
      assert.deepEqual([s.around, s.slot], [[true, 45], 'pillow.seat'], text);
      assert.deepEqual([after.wide, after.slot, after.errors], [true, 'pillow.seat', []], text);
      assert(Math.hypot(...after.at.slice(0, 3).map((n, i) => n - s.was[i])) < 0.5, text);
      return { offs: s.offs, slot: after.slot };
    });
    await check('at the mirror: from near nothing shows through the fog where his head would be, from the front and from behind him', async () => {
      const s = await h.game(async (game) => {
        await play.go('desk');
        await play.with('brush', 'right');
        await play.go('mirror');
        play.aside();
        const { mesh } = game.pipeline.mirrors[0];
        const V = game.camera.position.constructor;
        const things = [game.room.part('desk').group, game.room.group.getObjectByName('wall-desk')];
        const read = (from = -12, to = 12) => {
          const eye = mesh.worldToLocal(game.camera.position.clone());
          const a = game.debug.pixels();
          for (const o of things) o.visible = false;
          const b = game.debug.pixels();
          for (const o of things) o.visible = true;
          let [n, seen] = [0, 0];
          for (let high = from; high <= to; high += 2) {
            for (let x = -14.5; x <= 14.5; x += 0.5) {
              const at = mesh.localToWorld(new V(x, eye.y + high / 2, 0)).project(game.camera);
              if (Math.abs(at.x) >= 1 || Math.abs(at.y) >= 1) continue;
              const i = (Math.floor(((at.y + 1) / 2) * a.h) * a.w + Math.floor(((at.x + 1) / 2) * a.w)) * 4;
              n++;
              if ([0, 1, 2].some((c) => Math.abs(a.data[i + c] - b.data[i + c]) > 14)) seen++;
            }
          }
          return [n, seen];
        };
        // The same reading under the fog, from the wide view, does see the room behind it.
        const out = [read(-28, -16)];
        play.in();
        play.line([play.on(0, -1, 6), play.on(1, -1, 6)], 0.2);
        play.up();
        game.time.advance(1);
        for (const steps of [0, 2, 2]) {
          game.near.around(steps);
          game.time.advance(1);
          out.push(read());
        }
        return out;
      });
      const [control, ...near] = s;
      assert(control[1] / control[0] > 0.02, `the reading sees nothing at all: ${JSON.stringify(s)}`);
      for (const [n, seen] of near) assert(n > 50 && seen / n < 0.02, JSON.stringify(s));
      await h.shot('near-mirror-behind-him');
      return s;
    });
  } finally {
    await h.close();
  }
}

if (!only || only === 'fine') {
  const h = await launch({ near: true, query: 'mode=right&footsteps=0&fresh=1&scene=floor' });
  try {
    await h.game(install);
    await check('a line drawn from near is less than half as wide, without a gap; both are kept over a reload', async () => {
      const s = await h.game(async (game) => {
        const line = [[-4, 0, 6], [3.5, 0, 6.2]];
        const area = {};
        for (const near of [false, true]) {
          await play.with('markers');
          game.near.set(near);
          if (near) play.in();
          play.line(line.map((p) => play.on(...p)), 0.9);
          play.up();
          game.time.advance(0.3);
          area[near ? 'near' : 'wide'] = game.gotchii.ink;
        }
        // cm² of ink over the length of the line.
        return area;
      });
      assert(s.near > 1 && s.near < s.wide / 2.2, JSON.stringify(s));
      const kept = await h.game(async (game) => {
        game.store.save();
        return { total: game.gotchii.ink };
      });
      await h.page.reload();
      await h.ready();
      await h.game(install);
      const again = await h.game((game) => game.gotchii.ink);
      assert(Math.abs(again - kept.total) < 0.01, `${kept.total} → ${again}`);
      return { wide: +s.wide.toFixed(1), near: +s.near.toFixed(1) };
    });
    await check('a snip from near takes less than one from afar', async () => {
      const s = await h.game(async (game) => {
        const out = {};
        for (const near of [false, true]) {
          await play.go('mirror');
          await play.with('scissors');
          game.near.set(near);
          if (near) play.in();
          const was = game.gotchii.hairLong;
          play.to(play.on(-3, 6.2, 2.5));
          play.down();
          game.time.advance(0.35);
          play.up();
          game.time.advance(0.4);
          out[near ? 'near' : 'wide'] = was - game.gotchii.hairLong;
        }
        return out;
      });
      assert(s.near > 0 && s.near < s.wide * 0.7, JSON.stringify(s));
      return s;
    });
    await check('a frame from near takes no longer than a wide one, about', async () => {
      const s = await h.game(async (game) => {
        await play.go('floor');
        const time = () => {
          const gl = game.pipeline.renderer.getContext();
          const all = [];
          for (let i = 0; i < 50; i++) {
            const t = performance.now();
            game.time.advance(1 / 60);
            game.pipeline.render();
            gl.finish();
            all.push(performance.now() - t);
          }
          return all.sort((a, b) => a - b)[25];
        };
        await play.with('markers');
        const wide = time();
        play.in();
        return { wide, near: time() };
      });
      assert(s.near < s.wide * 1.5 + 3, JSON.stringify(s));
      return { wide: +s.wide.toFixed(1), near: +s.near.toFixed(1) };
    });
  } finally {
    await h.close();
  }
}

if (!only || only === 'look') {
  for (const renderer of ['stable', 'classic']) {
    const h = await launch({ near: true, query: `mode=right&footsteps=0&fresh=1&renderer=${renderer}` });
    try {
      await h.game(install);
      await check(`${renderer}: every pixel size, texels on and off: he is there, the rest is dark, and the camera is back where it was afterwards`, async () => {
        await h.game(async () => { await play.with('brush'); });
        const steps = await h.game((game) => game.pipeline.steps.length);
        for (let step = 0; step < steps; step++) {
          for (const texels of renderer === 'stable' ? [true, false] : [false]) {
            const s = await h.game((game, [step, texels]) => {
              game.pipeline.setDensity(step);
              game.pipeline.stable.setTexels(texels);
              const base = play.wide();
              const inside = play.in();
              const out = { base, inside, px: game.pipeline.pixel.size };
              const { w, h, data } = game.debug.pixels();
              /** The mean of a part of the picture, shares of it from the top left. */
              const bright = (x0, y0, x1, y1) => {
                let [sum, n] = [0, 0];
                for (let y = Math.floor((1 - y1) * h); y < (1 - y0) * h; y++) for (let x = Math.floor(x0 * w); x < x1 * w; x++, n++) for (let c = 0; c < 3; c++) sum += data[(y * w + x) * 4 + c];
                return Math.round(sum / n);
              };
              Object.assign(out, { him: bright(0.4, 0.4, 0.6, 0.75), rest: bright(0, 0.15, 0.25, 0.4) });
              return out;
            }, [step, texels]);
            if ([9, 3, 6, 1].includes(s.px)) await h.shot(`near-${renderer}-${s.px}px${texels ? '-texels' : ''}`);
            assert(s.base && s.inside && s.him > 2 * s.rest, JSON.stringify(s));
            assert.equal(await h.game((game) => { game.near.stepBack(); game.time.advance(1); play.aside(); return play.wide(); }), true);
          }
        }
        await h.game((game) => (game.pipeline.setDensity(1), null));
      });
      if (renderer === 'stable') {
        await check('the size of the texels changes once on the way, not in every frame', async () => {
          const s = await h.game(async (game) => {
            game.pipeline.stable.setTexels(true);
            const sizes = [];
            const look = () => { const { fov, away } = game.near.lens ?? { fov: game.camera.fov, away: 55 }; sizes.push(away * Math.tan((fov * Math.PI) / 360)); };
            look();
            play.to(play.on(0, 2, 6.5), 0);
            for (let i = 0; i < 60; i++) { game.time.advance(1 / 60); look(); }
            return [...new Set(sizes.map((v) => +v.toFixed(6)))];
          });
          assert(s.length <= 2, JSON.stringify(s));
          return s;
        });
      }
    } finally {
      await h.close();
    }
  }
  const h = await launch({ near: true, query: 'mode=right&footsteps=0' });
  try {
    await h.page.emulateMedia({ reducedMotion: 'reduce' });
    await h.page.reload();
    await h.ready();
    await h.game(install);
    await check('for who asks for less motion it is a cut; the setting is kept, and near=0 in the address switches it off without being kept', async () => {
      const cut = await h.game(async (game) => {
        await play.with('brush');
        play.to(play.on(0, 2, 6.5), 0);
        const all = new Set();
        for (let i = 0; i < 40; i++) (game.time.advance(1 / 60), all.add(game.near.amount));
        return [...all];
      });
      assert.deepEqual(cut, [0, 1]);
      await h.game((game) => (game.near.set(false), game.store.save(), null));
      await h.page.reload();
      await h.ready();
      assert.deepEqual(await h.game((game) => [game.near.enabled, document.querySelector('[data-ui="render-near"]').getAttribute('aria-pressed')]), [false, 'false']);
      await h.game((game) => (game.near.set(true), null));
      const url = new URL(h.page.url());
      url.searchParams.set('near', '0');
      await h.page.goto(url.href);
      await h.ready();
      assert.equal(await h.game((game) => game.near.enabled), false);
      url.searchParams.delete('near');
      await h.page.goto(url.href);
      await h.ready();
      assert.equal(await h.game((game) => game.near.enabled), true);
    });
  } finally {
    await h.close();
  }
}
if (!only || only === 'turn') {
  for (const [size, phone] of angles ? [] : [[[1280, 800], false], [[390, 844], true]]) {
    const h = await launch({ near: true, size, phone, query: 'mode=both&lang=en&footsteps=0&fresh=1' });
    const { page, game: g } = h;
    const ui = (name) => page.locator(`[data-ui="${name}"]`);
    const press = (name) => (phone ? ui(name).tap() : ui(name).click());
    const wait = (s) => g((game, s) => void game.time.advance(s), s);
    try {
      await g(install);
      if (phone) await g(() => void play.finger());
      await check(`with empty hands: the loupe opens it, an arrow that is held turns him on and one that is tapped by a step, he is poked and stroked and not taken up, a tool comes and goes, his face, and out (${size.join('x')})`, async () => {
        await wait(0.5);
        assert.equal(await ui('near-look').getAttribute('aria-label'), 'Look closely');
        await press('near-look');
        await wait(1);
        assert.deepEqual(await g((game) => [game.near.on, game.near.amount, game.near.turned, document.activeElement?.dataset?.ui ?? null]), [true, 1, 0, null]);
        assert.deepEqual([await ui('near-look').isVisible(), await ui('near-face').isVisible()], [false, false]);
        await ui('near-left').dispatchEvent('pointerdown', { button: 0, pointerId: 1 }).catch(() => {});
        await wait(1.4);
        const held = await g((game) => game.near.turned);
        await ui('near-left').dispatchEvent('pointerup', { button: 0, pointerId: 1 });
        await wait(1.5);
        const swung = await g((game) => game.near.turned);
        assert(held < -100 && held > -160 && swung < held - 10, `${held}, ${swung}`);
        await wait(1);
        assert.equal(await g((game) => game.near.turned), swung, 'he has come to rest');
        await press('near-right');
        await wait(1);
        assert.equal(await g((game) => game.near.turned), swung + 45);
        const felt = await g((game) => {
          const how = [];
          game.events.on('felt', (e) => how.push(e.how));
          play.click(play.on(1, 0, 5));
          play.line([play.on(3, 1, 5), play.on(-3, 1, 5)], 0.6);
          play.up();
          game.time.advance(0.5);
          return { how: [...new Set(how)], held: game.interactables.get('gotchii').heldBy.length, on: game.near.on };
        });
        assert(felt.how.includes('poke') && felt.how.includes('stroke') && !felt.held && felt.on, JSON.stringify(felt));
        const tool = await g((game) => {
          const was = game.near.turned;
          const out = [game.objects.hairTools.take('razor')];
          game.time.advance(1);
          out.push(game.near.on, game.near.turned === was);
          game.objects.hairTools.putAway();
          game.time.advance(1);
          return [...out, game.near.on, game.near.turned === was];
        });
        assert.deepEqual(tool, [true, true, true, true, true]);
        await h.shot(`near-turned-${size.join('x')}`);
        assert.equal(await ui('near-face').textContent(), 'Face me');
        await press('near-face');
        await wait(1.2);
        assert.deepEqual([await g((game) => game.near.turned), await ui('near-face').isVisible()], [0, false]);
        await press('near-close');
        await wait(1);
        assert.deepEqual(await g((game) => [game.near.on, play.wide(), game.debug.errors]), [false, true, []]);
        await press('near-look');
        await page.keyboard.press('Escape');
        await wait(1);
        assert.equal(await g((game) => game.near.on), false);
        return { held, swung };
      });
      await check(`dragged beside him he goes with the ${phone ? 'finger' : 'mouse'} and swings on; a press on him stops him and turns nothing; from the wide view he is still turned, his face comes back there too (${size.join('x')})`, async () => {
        const s = await g((game) => {
          play.up();
          game.near.look();
          game.time.advance(1);
          const him = game.debug.screenOf('gotchii');
          const y = Math.min(innerHeight - 100, him.y + (innerWidth < innerHeight ? 215 : 0));
          const drag = (from, to, hold = 0) => {
            play.to([from * innerWidth, y], 0.1);
            play.down();
            game.time.advance(1 / 60);
            for (let k = 1; k <= 20; k++) {
              play.at = [(from + ((to - from) * k) / 20) * innerWidth, y];
              game.debug.pointer('move', ...play.at, play.by);
              game.time.advance(1 / 60);
            }
            game.time.advance(hold);
          };
          const out = {};
          const [a, b] = innerWidth < innerHeight ? [0.35, 0.65] : [0.05, 0.17];
          drag(a, b);
          out.dragged = game.near.turned;
          play.up();
          game.time.advance(2);
          out.swung = game.near.turned;
          drag(b, a, 1);
          const still = game.near.turned;
          play.up();
          game.time.advance(1);
          out.heldStill = game.near.turned - still;
          drag(a, b);
          play.up();
          play.to([him.x, him.y], 0);
          play.down();
          game.time.advance(0.05);
          const caught = game.near.turned;
          game.time.advance(1);
          out.caught = game.near.turned - caught;
          game.debug.pointer('move', him.x + 60, him.y, play.by);
          game.time.advance(0.5);
          out.onHim = game.near.turned - caught;
          play.up();
          out.wheel = game.near.turned;
          game.debug.pointer('wheel', 0, 0, { deltaY: 100 });
          game.time.advance(1);
          out.wheel -= game.near.turned;
          out.near = game.near.turned;
          game.near.stepBack();
          game.time.advance(1);
          out.wide = [game.near.on, play.wide(), game.near.turned === out.near];
          return out;
        });
        const text = JSON.stringify(s);
        assert(s.dragged > 15 && s.swung > s.dragged + 5, text);
        assert.deepEqual([s.heldStill, s.caught, s.onHim, s.wide], [0, 0, 0, [false, true, true]], text);
        assert(s.wheel > 10 && s.wheel < 25, text);
        await h.shot(`near-turned-wide-${size.join('x')}`);
        await press('near-face');
        await wait(2);
        assert.equal(await g((game) => game.near.turned), 0);
        return s;
      });
    } finally {
      await h.close();
    }
  }
  const h = await launch({ near: true, query: 'mode=right&footsteps=0&fresh=1&scene=floor' });
  try {
    const url = h.page.url();
    /** What the checks at the angles use. */
    const aids = (game) => {
      const V = game.camera.position.constructor;
      const him = game.interactables.get('gotchii').object3D;
      /** A world point → where it is on him, whatever way he is turned: from the angle alone, not from his own frame. */
      play.local = (p) => {
        const c = game.gotchii.center();
        const a = (-game.near.turned * Math.PI) / 180;
        const [x, y, z] = [p.x - c.x, p.y - c.y, p.z - c.z];
        return new V(x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)).normalize();
      };
      /** What is under the pointer there. */
      play.under = () => play.local(game.interactables.get('gotchii').surfacePoint(game.pointer.ray(game.pointer.primary.nx, game.pointer.primary.ny)));
      /** By the wheel: right to any angle. */
      play.turnTo = (degrees) => {
        game.debug.pointer('wheel', 0, 0, { deltaY: ((game.near.turned - degrees) * Math.PI) / 180 / 0.003 });
        game.time.advance(2);
      };
      play.saved = async () => {
        await game.store.save();
        const db = await new Promise((done) => { const o = indexedDB.open('ttg'); o.onsuccess = () => done(o.result); });
        const data = await new Promise((done) => { const o = db.transaction('state').objectStore('state').get('gotchii'); o.onsuccess = () => done(o.result.data); });
        db.close();
        return data;
      };
      /** The place on him of one of his patches, world. */
      play.patch = (az, el) => {
        const at = him.localToWorld(new V(Math.sin(az * 0.01745) * Math.cos(el * 0.01745), Math.sin(el * 0.01745), Math.cos(az * 0.01745) * Math.cos(el * 0.01745)).multiplyScalar(7));
        return game.gotchii.isShared ? game.gotchii.skinAt(game.gotchii.placeAt(at)) : at;
      };
      return null;
    };
    /** As at the start, every thing at its own place. */
    const anew = async () => {
      const again = new URL(url);
      again.searchParams.set('fresh', '1');
      again.searchParams.set('scene', 'floor');
      await h.page.goto(again.href);
      await h.ready();
      await h.game(install);
      await h.game(aids);
    };
    const { position } = new THREE.IcosahedronGeometry(1, 8).attributes;
    const middleOf = (saved) => {
      const f = Math.floor((saved % 1e6) / 100);
      return [0, 1, 2].reduce((sum, k) => sum.add(new THREE.Vector3().fromBufferAttribute(position, f * 3 + k)), new THREE.Vector3()).normalize();
    };
    const away = (a, b) => THREE.MathUtils.radToDeg(new THREE.Vector3(...a).angleTo(new THREE.Vector3(...b)));
    for (const degrees of [180, 130, -90]) {
      await check(`turned by ${degrees}: a line, a snip, a dab of each cream and the sponge land right under the pointer`, async () => {
        await anew();
        const drawn = await h.game(async (game, degrees) => {
          await play.go('floor');
          await play.with('markers');
          play.in();
          play.turnTo(degrees);
          const under = [];
          play.line([play.on(-3, 0, 6), play.on(3, 1.5, 6)], 0.9, () => under.push(play.under().toArray()));
          play.up();
          game.time.advance(0.3);
          return { turned: game.near.turned, under, ink: (await play.saved()).ink };
        }, degrees);
        assert(Math.abs(drawn.turned - degrees) < 8, `${drawn.turned}`);
        const off = drawn.ink.map((n) => Math.min(...drawn.under.map((at) => away(at, middleOf(n).toArray()))));
        assert(off.length > 5 && Math.max(...off) < 9, `ink ${Math.max(...off)}° beside it, ${off.length} triangles`);
        await h.shot(`near-line-${degrees}`);
        const cut = await h.game(async (game, degrees) => {
          await play.go('mirror');
          const back = game.near.turned;
          await play.with('scissors');
          play.in();
          play.turnTo(degrees);
          play.to(play.patch(-50, 78).toArray());
          const under = play.under().toArray();
          const was = game.gotchii.groom.locks();
          play.down();
          game.time.advance(0.35);
          play.up();
          game.time.advance(0.4);
          const locks = game.gotchii.groom.locks();
          return { back, under, held: game.controls.holding('right')?.id, turned: game.near.turned, coat: game.gotchii.groom.coat(game.interactables.get('scissors').tipWorld()), tip: play.local(game.interactables.get('scissors').tipWorld()).toArray(), off: play.off(game.interactables.get('scissors')), diff: locks.map(({ long }, i) => +(long - was[i].long).toFixed(3)).filter(Boolean), cut: locks.filter(({ long }, i) => long < was[i].long - 0.01).map(({ dir }) => dir) };
        }, degrees);
        const snips = cut.cut.map((dir) => away(dir, cut.under));
        assert(cut.back === 0 && snips.length && Math.max(...snips) < 25, JSON.stringify(cut));
        const dabs = [];
        for (const id of ['cream', 'remover']) {
          const dab = await h.game(async (game, [degrees, id]) => {
            play.up();
            game.controls.drop('all', { force: true });
            game.objects.hairTools.take(id);
            play.in();
            play.turnTo(degrees);
            play.to(play.on(2.5, 0.5, 6), 0.8);
            const under = play.under().toArray();
            play.down();
            game.time.advance(0.7);
            play.up();
            const lies = game.gotchii.groom.lying()[id].map((dir) => dir.toArray());
            game.objects.hairTools.putAway();
            game.gotchii.groom.own();
            return { under, lies, turned: game.near.turned };
          }, [degrees, id]);
          assert(dab.lies?.length === 1 && away(dab.lies[0], dab.under) < 12, JSON.stringify(dab));
          dabs.push(+away(dab.lies[0], dab.under).toFixed(1));
        }
        const washed = await h.game(async (game, degrees) => {
          await play.go('desk');
          play.up();
          game.controls.setMode('right');
          game.near.reset();
          game.gotchii.reset();
          game.near.look();
          game.time.advance(1);
          play.turnTo(degrees);
          game.near.stepBack();
          game.time.advance(1);
          // Two dots of ink, by hand: one before the player, one behind him.
          for (const z of [6.5, -6.5]) game.gotchii.applyCare({ kind: 'draw', amount: 0, colour: 1, point: new game.camera.position.constructor(...play.on(0, 0, z)), tool: 'markers' });
          play.click('sponge');
          for (const it of ['basin', 'gotchii']) {
            play.to(it, 0.6);
            if (it === 'basin') (play.down(), game.time.advance(0.7), play.up(), game.time.advance(0.6));
          }
          const out = { held: game.controls.holding('right')?.id, was: (await play.saved()).ink.length, turned: game.near.turned };
          play.line([play.on(-1, 0, 6.5), play.on(1, 0, 6.5), play.on(-1, 0, 6.5), play.on(1, 0, 6.5)], 0.7);
          play.up();
          game.time.advance(0.3);
          out.front = play.local(new game.camera.position.constructor(...play.on(0, 0, 6.5))).toArray();
          out.left = (await play.saved()).ink;
          out.after = game.near.turned;
          return out;
        }, degrees);
        const rest = washed.left.map((n) => away(middleOf(n).toArray(), washed.front));
        assert.equal(washed.held, 'sponge');
        assert.equal(washed.after, washed.turned, 'the sponge does not turn him');
        // What is left of each, in ninths: that behind him all of it.
        const left = washed.left.map((n, i) => [rest[i] > 100, n % 10]);
        assert(left.some(([behind]) => behind) && left.every(([behind, ninths]) => (behind ? ninths === 9 : ninths < 8)), JSON.stringify({ ...washed, rest }));
        return { ink: +Math.max(...off).toFixed(1), snip: +Math.max(...snips).toFixed(0), dabs };
      });
    }
    await check('his face is needed: he turns round by himself when the spoon comes, and is straight in two hands', async () => {
      const s = await h.game(async (game) => {
        const out = {};
        for (const id of ['spoon', 'gotchii']) {
          await play.go('desk');
          play.up();
          game.controls.drop('all', { force: true });
          game.gotchii.reset();
          game.near.reset();
          game.controls.setMode(id === 'spoon' ? 'right' : 'both');
          game.near.look();
          game.time.advance(1);
          play.turnTo(180);
          game.near.stepBack();
          game.time.advance(1);
          const was = game.near.turned;
          play.click(id);
          if (id === 'spoon') play.to(play.on(0, 1, 6.5), 0.3);
          const during = game.near.turned;
          game.time.advance(1.6);
          const { x, y, z } = game.interactables.get('gotchii').object3D.quaternion;
          out[id] = { was, during, now: game.near.turned, held: game.controls.holding('right')?.id, off: Math.hypot(x, y, z) };
        }
        return { ...out, errors: game.debug.errors };
      });
      const text = JSON.stringify(s);
      assert.deepEqual([s.spoon.held, s.spoon.now, s.gotchii.held, s.gotchii.now, s.errors], ['spoon', 0, 'gotchii', 0, []], text);
      assert(Math.abs(s.spoon.was) > 150 && Math.abs(s.spoon.during) > 0 && s.spoon.off < 0.02 && s.gotchii.off < 0.1, text);
      return s.spoon;
    });
  } finally {
    await h.close();
  }
}
console.log(`near ok, ${count} checks`);
