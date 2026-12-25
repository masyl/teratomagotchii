#!/usr/bin/env bun
/**
 * The thermostat with the light switches beside the door, its close-up, and the way there (docs/ROOM.md part 4, ARCHITECTURE §10.1,
 * §10.2): the look to the side by button and key, the plate touched in every mode and both renderers, switches flipped, the dial
 * turned fast, very slowly, by wheel and by key, the two buttons, both languages, a reload, the address, the reset; at 1280x800 and
 * 390x844. Shots: shots/plate-*.png.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

let count = 0;
async function check(name, fn) {
  let note;
  try {
    note = await fn();
  } catch (err) {
    throw new Error(`${name}: ${err.message}`, { cause: err });
  }
  count++;
  console.log(`ok  ${name}${note ? `  ${JSON.stringify(note)}` : ''}`);
}

for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < size[1] ? '-390x844' : '';
  const say = (name) => `${name} (${size.join('x')})`;
  const h = await launch({ size, query: 'mode=right&lang=en&footsteps=0&vision=full' });
  const { page, game: g } = h;
  const wait = (s) => g((game, s) => void game.time.advance(s), s);
  const ui = (id) => page.locator(`[data-ui="${id}"]`);
  const line = () => ui('closeup-says').textContent();
  const state = () => g((game) => { const { lights, temperature, closeup } = game.state(); return { bulb: lights.bulb, lamp: lights.lamp, temperature, closeup }; });
  const place = (id) => g((game, id) => { const { x, y } = game.debug.screenOf(game.closeups.current ? game.closeups.at(id) : id); return [x, y]; }, id);
  const looking = () => g((game) => game.scenes.looking);
  const played = (n = 1) => g((game, n) => game.sound.played.slice(-n), n);
  const click = async (id) => {
    await page.mouse.move(...(await place(id)));
    await wait(0.4);
    await page.mouse.down();
    await wait(0.1);
    await page.mouse.up();
    await wait(0.4);
  };
  const away = async () => { await page.mouse.move(size[0] / 2, size[1] - 3); await wait(0.5); };
  const open = async () => {
    await g((game) => { game.closeups.close({ now: true }); game.closeups.open('plate'); game.time.advance(0.5); });
    assert.equal((await state()).closeup, 'plate');
  };
  /** Mean lightness of a part of the picture, CSS px. */
  const light = (box) => g((game, [x0, y0, x1, y1]) => {
    const { data, w, h } = game.debug.pixels(); // from the bottom up
    const [kx, ky] = [w / innerWidth, h / innerHeight];
    let [sum, n] = [0, 0];
    for (let y = Math.floor(y0 * ky); y < y1 * ky; y++) for (let x = Math.floor(x0 * kx); x < x1 * kx; x++) {
      const i = ((h - 1 - y) * w + x) * 4;
      sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      n++;
    }
    return sum / n;
  }, box);

  try {
    await check(say('two buttons look to the sides, as do the arrows: in the lower corners, on a phone in the bar; they are in nobody’s way'), async () => {
      const boxes = async () => Object.fromEntries(await Promise.all(['turn-left', 'turn-right', 'mode-left', 'mode-both', 'reset', 'time'].map(async (id) => [id, (await ui(id).isVisible()) && (await ui(id).boundingBox())])));
      const b = await boxes();
      for (const id of ['turn-left', 'turn-right']) {
        assert(b[id].x >= 0 && b[id].x + b[id].width <= size[0] && b[id].y + b[id].height <= size[1] && b[id].width >= 40 && b[id].height >= 40, JSON.stringify(b[id]));
        if (size[0] > 720) for (const other of ['mode-left', 'mode-both', 'reset', 'time']) assert(b[id].y > b[other].y + b[other].height);
        else assert(b[id].y + b[id].height < 66, `${id} is in the row at the top: ${JSON.stringify(b[id])}`);
      }
      await h.shot(`plate-front${tag}`);
      // The action button is between them.
      await g((game) => { game.controls.setMode('both'); game.debug.moveTo('gotchii'); game.time.advance(0.5); });
      await page.mouse.move(...(await place('gotchii')));
      await wait(0.5);
      await page.mouse.down();
      await page.mouse.up();
      await wait(1);
      assert(await ui('action').isVisible(), 'he is in the hands');
      const a = await ui('action').boundingBox();
      if (size[0] > 720) assert(a.x > b['turn-left'].x + b['turn-left'].width && a.x + a.width < b['turn-right'].x, JSON.stringify([a, b]));
      else assert(a.y > size[1] / 2, JSON.stringify(a));
      await g((game) => { game.controls.drop('all', { force: true }); game.controls.setMode('right'); game.time.advance(1); });

      await ui('turn-right').click();
      await wait(1);
      assert.equal(await looking(), 'right');
      assert.deepEqual([await ui('turn-left').isVisible(), await ui('turn-right').isVisible()], [true, false]);
      assert.equal(await page.evaluate(() => document.activeElement === document.body), true, 'no focus is kept');
      await ui('turn-left').click();
      await wait(1);
      assert.equal(await looking(), 'front');
      const seen = [];
      for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowRight', 'ArrowRight', 'ArrowRight']) {
        await page.keyboard.press(key);
        await wait(0.8);
        seen.push(await looking());
      }
      assert.deepEqual(seen, ['left', 'left', 'front', 'right', 'right']);
    });

    await check(say('there hangs the plate: it reads the temperature, and a touch opens it, in every mode and both renderers, and changes nothing'), async () => {
      const before = await state();
      for (const renderer of ['classic', 'stable']) for (const mode of ['left', 'right', 'both']) {
        await g((game, [renderer, mode]) => { game.pipeline.setRenderer(renderer); game.controls.setMode(mode); game.time.advance(0.3); }, [renderer, mode]);
        await away();
        if (mode === 'right') await h.shot(`plate-wall-${renderer}${tag}`);
        await page.mouse.move(...(await place('plate')));
        await wait(0.6);
        const { left, right } = await g((game) => game.state().controls.targets);
        assert.deepEqual([left, right].filter(Boolean), ['plate'], `${renderer} ${mode}`);
        await h.shot(`plate-reach-${renderer}-${mode}${tag}`);
        await click('plate');
        await wait(0.3);
        assert.deepEqual(await state(), { ...before, closeup: 'plate' }, `${renderer} ${mode}`);
        assert.deepEqual([await ui('turn-left').isVisible(), await ui('turn-right').isVisible()], [false, false]);
        await page.mouse.move(...(await place(mode === 'both' ? 'dial' : 'bulb')));
        await wait(0.6);
        await h.shot(`plate-${renderer}-${mode}${tag}`);
        await page.keyboard.press('Escape');
        await wait(0.5);
        assert.equal((await state()).closeup, null);
        assert.equal(await looking(), 'right', 'back where he was looking');
      }
      await g((game) => { game.controls.setMode('right'); game.time.advance(0.2); });
    });

    await check(say('only the plate itself is touched, not the wall or the door beside it; and not from the front'), async () => {
      const s = await g((game) => {
        const { group } = game.room.spot('plate');
        const V = game.camera.position.constructor;
        const at = (x, y) => {
          const p = game.debug.screenOf(group.localToWorld(new V(x, y, 1)));
          return game.interactables.pick(game.pointer.ray((p.x / innerWidth) * 2 - 1, 1 - (p.y / innerHeight) * 2))?.it.id ?? null;
        };
        return [at(0, 0), at(-4.5, 7), at(4.5, -7), at(-8, 0), at(8, 0), at(0, 10.5)];
      });
      assert.deepEqual(s, ['plate', 'plate', 'plate', null, null, null]);
    });

    await check(say('a finger flips each switch with a click: the room goes dark behind the panel, the panel stays as it is'), async () => {
      await open();
      const { left, top, width, height } = await g((game) => game.closeups.opening);
      const room = size[0] > size[1] ? [4, top + 10, left - 14, top + height - 10] : [4, top - 54, size[0] - 4, top - 14];
      const wall = [left + 6, top + height * 0.75, left + (size[0] > size[1] ? width * 0.15 : width * 0.06), top + height - 8];
      await away();
      const lit = [await light(room), await light(wall)];
      for (const [name, label] of [['bulb', 'Ceiling light'], ['lamp', 'Desk lamp']]) {
        await click(name);
        assert.equal((await state())[name], false);
        assert.equal(await line(), `${label}: off`);
        assert.deepEqual(await played(), ['plate.off']);
      }
      await away();
      assert.equal(await line(), 'Room temperature: 20\u00a0°C');
      await h.shot(`plate-dark${tag}`);
      const dark = [await light(room), await light(wall)];
      assert(dark[0] < lit[0] * 0.75, `the room: ${lit[0]} → ${dark[0]}`);
      assert(Math.abs(dark[1] - lit[1]) < 2, `the panel: ${lit[1]} → ${dark[1]}`);
      await click('lamp');
      assert.deepEqual([(await state()).bulb, (await state()).lamp, await played()], [false, true, ['plate.on']]);
      await click('bulb');
      assert.equal((await state()).bulb, true);
      return { room: [lit[0], dark[0]].map(Math.round), panel: [lit[1], dark[1]].map(Math.round) };
    });

    await check(say('the lamp touched on the desk moves its switch too'), async () => {
      const tilt = () => g((game) => { game.time.advance(0.1); return Math.sign(game.closeups.current.parts.find(({ id }) => id === 'lamp').object3D.rotation.x); });
      assert.equal(await tilt(), -1);
      await g((game) => void game.interactables.get('lamp').onPoke({}));
      assert.equal(await tilt(), 1);
      await g((game) => void game.scenes.setLamp(true));
      assert.equal(await tilt(), -1);
    });

    await check(say('the buttons beside the dial: a degree each, and no further than the ends'), async () => {
      await click('warmer');
      assert.equal((await state()).temperature, 21);
      assert.deepEqual((await played(2)).sort(), ['plate.button', 'plate.degree']);
      await click('cooler');
      await click('cooler');
      assert.equal((await state()).temperature, 19);
      await g((game) => { game.room.temperature = 30; game.time.advance(0.1); });
      await click('warmer');
      assert.deepEqual([(await state()).temperature, await line(), await played()], [30, 'Room temperature: 30\u00a0°C', ['plate.button']]);
      await h.shot(`plate-warm${tag}`);
      await g((game) => { game.room.temperature = 10; game.time.advance(0.1); });
      await click('cooler');
      assert.equal((await state()).temperature, 10);
      await g((game) => { game.room.temperature = 20; game.time.advance(0.1); });
    });

    await check(say('the dial: around it, straight along, very slowly, with the wheel and the keys, and a stop at each end'), async () => {
      const [cx, cy] = await place('dial');
      const out = {};
      const turn = async (points, steps = 1) => {
        await page.mouse.move(...points[0]);
        await wait(0.4);
        await page.mouse.down();
        await wait(0.05);
        for (const p of points.slice(1)) {
          await page.mouse.move(...p, { steps });
          await wait(1 / 60);
        }
        const now = (await state()).temperature;
        await wait(0.3);
        await h.shot(`plate-turning${tag}`);
        await page.mouse.up();
        await wait(0.4);
        return now;
      };
      const r = size[0] > size[1] ? 60 : 42;
      out.around = await turn(Array.from({ length: 31 }, (_, i) => { const a = (i / 30) * (Math.PI / 2); return [cx + Math.sin(a) * r, cy - Math.cos(a) * r]; }));
      assert(out.around >= 24 && out.around <= 26, `a quarter turn: ${out.around}`);
      await g((game) => { game.room.temperature = 20; game.time.advance(0.1); });
      // A px at a time: far less than a degree each frame.
      out.slow = await turn(Array.from({ length: 81 }, (_, i) => [cx - 10 + i, cy]));
      assert(out.slow >= 22, `80 px to the right, slowly: ${out.slow}`);
      assert.equal((await state()).temperature, out.slow, 'let go, it stays');
      await g((game) => { game.room.temperature = 20; game.time.advance(0.1); });
      out.back = await turn(Array.from({ length: 41 }, (_, i) => [cx, cy + i * 6]));
      assert(out.back === 10 || out.back < 15, `down: ${out.back}`);
      await page.mouse.move(cx, cy);
      await wait(0.4);
      await g((game) => { game.room.temperature = 20; game.time.advance(0.1); });
      for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -100); await wait(0.1); }
      out.wheel = (await state()).temperature;
      assert(out.wheel > 24, `wheel: ${out.wheel}`);
      for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, -200); await wait(0.02); }
      assert.equal((await state()).temperature, 30);
      await g((game) => { game.room.temperature = 20; game.time.advance(0.1); });
      await away();
      const seen = [];
      for (const key of ['ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'Space', 'ArrowRight', 'Space', 'ArrowRight', 'ArrowRight', 'ArrowUp']) {
        await page.keyboard.press(key);
        await wait(0.6);
        const s = await state();
        seen.push(`${s.temperature}${s.bulb ? 'b' : ''}`);
      }
      assert.deepEqual(seen, ['20b', '21b', '22b', '21b', '21b', '22b', '22b', '22', '22', '22', '21']);
      assert.equal(await looking(), 'right', 'the arrows did not turn the head');
      await page.keyboard.press('Escape');
      await wait(0.5);
      return out;
    });

    await check(say('two fingers in both hands: one on each switch'), async () => {
      const s = await g((game) => {
        game.reset.scene();
        game.controls.setMode('both');
        game.closeups.open('plate');
        game.time.advance(0.5);
        const touch = (type, id, pointerId) => { const p = game.debug.screenOf(game.closeups.at(id)); game.debug.pointer(type, p.x, p.y, { pointerType: 'touch', pointerId }); };
        touch('down', 'bulb', 11);
        touch('down', 'lamp', 12);
        game.time.advance(0.05);
        touch('up', 'bulb', 11);
        touch('up', 'lamp', 12);
        game.time.advance(0.6);
        const { bulb, lamp } = game.room.lights.state();
        game.closeups.close({ now: true });
        game.controls.setMode('right');
        game.time.advance(0.2);
        return [bulb, lamp];
      });
      assert.deepEqual(s, [false, false]);
    });

    await check(say('the temperature of the room: whole degrees within its range, one event for a change, nothing else follows'), async () => {
      const s = await g((game) => {
        const log = [];
        const off = game.events.on('temperature', ({ celsius }) => log.push(celsius));
        const heat = () => JSON.stringify([game.gotchii.care, game.gotchii.wet]);
        game.time.advance(0);
        const before = heat();
        for (const c of [22.4, 22, 99, -5]) game.room.temperature = c;
        let threw = 0;
        for (const c of [NaN, 'warm']) try { game.room.temperature = c; } catch { threw++; }
        off();
        return { log, threw, same: heat() === before, now: game.room.temperature, range: game.room.temperatureRange };
      });
      assert.deepEqual(s, { log: [22, 30, 10], threw: 2, same: true, now: 10, range: { min: 10, max: 30 } });
    });

    await check(say('in French; over a reload; in the address; Reset › Scene, in silence'), async () => {
      const load = async (query) => {
        await page.goto(`${new URL(page.url()).origin}/?paused=1&mode=right&footsteps=0&vision=full&${query}`);
        await page.waitForFunction(() => window.__game?.ready);
        await g((game) => game.ready.then(() => null));
        await wait(0.6);
      };
      await g((game) => { game.room.temperature = 17; game.room.lights.set('bulb', false); return game.store.save(); });
      await load('lang=fr&closeup=plate&look=right');
      assert.deepEqual(await state(), { bulb: false, lamp: false, temperature: 17, closeup: 'plate' });
      assert.equal(await line(), 'Température de la chambre\u00a0: 17\u00a0°C');
      await click('bulb');
      assert.equal(await line(), 'Lumière du plafond\u00a0: allumée');
      const [box, button] = [await ui('closeup-says').boundingBox(), await ui('closeup-close').boundingBox()];
      assert(box.x + box.width <= button.x, JSON.stringify([box, button]));
      await h.shot(`plate-fr${tag}`);
      await load('lang=en&temperature=26&look=right');
      assert.deepEqual([(await state()).temperature, await looking()], [26, 'right']);
      await h.shot(`plate-26${tag}`);
      // What the address said is the game's from then on, as with the lamps; what makes no sense changes nothing.
      await load('lang=en&temperature=soup');
      assert.equal((await state()).temperature, 26);
      await load('lang=en');
      assert.deepEqual([(await state()).temperature, await looking()], [26, 'front'], 'the look of the address was not stored, the degrees are the game’s');
      const s = await g((game) => {
        void game.scenes.look('right', { duration: 0 });
        game.closeups.open('plate');
        game.time.advance(0.5);
        const n = game.sound.played.filter((name) => name.startsWith('plate')).length;
        game.reset.scene();
        game.time.advance(0.1);
        return [game.room.temperature, game.room.lights.state(), game.scenes.looking, game.state().closeup, game.sound.played.filter((name) => name.startsWith('plate')).length - n];
      });
      assert.deepEqual(s, [20, { bulb: true, lamp: true, daylight: true, nightstand: true }, 'front', null, 0]);
    });

    await check(say('another shape of window meanwhile, the smallest and the largest pixels, every texel group on: no error'), async () => {
      await open();
      await page.setViewportSize({ width: size[1], height: size[0] });
      await page.waitForFunction((w) => window.__game.pipeline.sizes.css[0] === w, size[1]);
      await wait(0.4);
      await click('warmer');
      assert.equal((await state()).temperature, 21);
      await page.setViewportSize({ width: size[0], height: size[1] });
      await page.waitForFunction((w) => window.__game.pipeline.sizes.css[0] === w, size[0]);
      await g((game) => { game.pipeline.stable.setTexels(true); game.debug.moveTo(game.closeups.at('warmer')); game.time.advance(0.4); });
      for (const step of [0, 4]) {
        await g((game, step) => { game.pipeline.setDensity(step); game.time.advance(0.1); }, step);
        await h.shot(`plate-density-${step}${tag}`);
      }
      assert.deepEqual(await g((game) => [game.debug.errors, game.pipeline.rendererId]), [[], 'stable']);
    });
  } finally {
    await h.close();
  }
}
console.log(`plate ok, ${count} checks`);
