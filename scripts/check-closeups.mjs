#!/usr/bin/env bun
/**
 * Close-ups (ARCHITECTURE §10.2) and the radio's: opened and closed in every way, worked with the mouse, two
 * fingers and the keys, in every hand mode, in both renderers, at 1280x800 and 390x844; the room behind it, the sound of the
 * dial between two stations, a reload and a reset. Nobody listens here: it measures. Shots: shots/closeup-*.png.
 */
import assert from 'node:assert/strict';
import { CARE } from '../src/gotchii/careConfig.js';
import { launch } from './lib/harness.mjs';
import { pressBar } from './lib/bar.mjs';

let count = 0;
async function check(name, fn) {
  const note = await fn();
  count++;
  console.log(`ok  ${name}${note ? `  ${typeof note === 'string' ? note : JSON.stringify(note)}` : ''}`);
}

for (const size of [[1280, 800], [390, 844]]) {
  const narrow = size[0] < size[1];
  const tag = narrow ? '-390x844' : '';
  const say = (name) => `${name} (${size.join('x')})`;
  const h = await launch({ size, query: 'mode=right&lang=en&footsteps=0&volume=1' });
  const { page, game: g } = h;
  const ui = (name) => page.locator(`[data-ui="${name}"]`);
  const wait = (s) => g((game, s) => void game.time.advance(s), s);
  const current = () => g((game) => game.state().closeup);
  const radio = () => g((game) => game.state().radio);
  const place = (id) => g((game, id) => { const { x, y } = game.debug.screenOf(game.closeups.current ? game.closeups.at(id) : id); return [x, y]; }, id);
  const targets = () => g((game) => game.state().controls.targets);
  const click = async (x, y) => {
    await page.mouse.move(x, y);
    await wait(0.4);
    await page.mouse.down();
    await wait(0.1);
    await page.mouse.up();
    await wait(0.4);
  };
  const open = async () => {
    await g((game) => { game.closeups.close({ now: true }); game.closeups.open('radio'); game.time.advance(0.5); });
    assert.equal(await current(), 'radio');
  };
  const near = (a, b, slack = 1e-6) => assert(Math.abs(a - b) <= slack, `${a} is not ${b}`);
  /** Press on a part and move by these steps, CSS px. */
  const drag = async (id, way) => {
    const [x, y] = await place(id);
    await page.mouse.move(x, y);
    await wait(0.4);
    await page.mouse.down();
    await wait(0.05);
    for (const [dx, dy] of way) {
      await page.mouse.move(x + dx, y + dy);
      await wait(1 / 60);
    }
  };
  const line = (dx, dy = 0, n = 20) => Array.from({ length: n }, (_, i) => [(dx * (i + 1)) / n, (dy * (i + 1)) / n]);

  try {
    await check(say('a touch of the desk radio opens it, in every mode and both renderers; the room is as it was afterwards'), async () => {
      for (const renderer of ['classic', 'stable']) {
        for (const mode of ['left', 'right', 'both']) {
          await g((game, [renderer, mode]) => { game.pipeline.setRenderer(renderer); game.controls.setMode(mode); game.time.advance(0.3); }, [renderer, mode]);
          const before = await g((game) => [game.camera.position.toArray(), game.camera.fov]);
          // The hands are there at once: they do not fly over from the room.
          await page.mouse.move(...(await place('radio')));
          await wait(0.4);
          await page.mouse.down();
          await wait(0.05);
          await page.mouse.up();
          const flight = await g((game) => {
            const out = [];
            for (let i = 0; i < 40; i++) {
              game.time.advance(1 / 60);
              if (game.closeups.current) out.push(Math.max(...Object.values(game.hands).map((hand) => Math.abs(hand.state().wrist[2] + 1000))));
            }
            return out;
          });
          assert(flight.length > 5 && flight.slice(2).every((far) => far < 40), `${renderer} ${mode}: ${flight.map(Math.round)}`);
          await wait(0.3);
          assert.equal(await current(), 'radio', `${renderer} ${mode}`);
          assert.equal((await radio()).on, false, 'the touch itself switches nothing');
          await page.mouse.move(...(await place('power')));
          await wait(0.6);
          const { left, right } = await targets();
          assert.deepEqual([left, right].filter(Boolean), ['power'], `${renderer} ${mode}`);
          if (mode !== 'both') assert.equal(mode === 'left' ? left : right, 'power');
          await h.shot(`closeup-radio-${renderer}-${mode}${tag}`);
          await page.keyboard.press('Escape');
          await wait(0.5);
          assert.equal(await current(), null);
          assert.deepEqual(await g((game) => [game.camera.position.toArray(), game.camera.fov]), before);
          assert.equal(await g((game) => game.pipeline.backdrop), null);
        }
      }
      assert.deepEqual(await g((game) => game.state().controls.holding), { left: null, right: null });
      await g((game) => { game.controls.setMode('right'); game.time.advance(0.2); });
    });

    await check(say('it covers about 80 % of the picture, clear of the bar; the close control is inside it'), async () => {
      await page.mouse.move(size[0] / 2, size[1] / 2);
      await open();
      const o = await g((game) => game.closeups.opening);
      const share = (o.width * o.height) / (size[0] * size[1]);
      assert(share > 0.72 && share < 0.88, `${share}`);
      const button = await ui('closeup-close').boundingBox();
      assert(button.x >= o.left && button.x + button.width <= o.left + o.width && button.y >= o.top, JSON.stringify([button, o]));
      for (const id of ['mode-left', 'mode-right', 'mode-both', 'reset', 'sound', 'action']) {
        if (!(await ui(id).count()) || !(await ui(id).isVisible())) continue;
        const box = await ui(id).boundingBox();
        assert(box.y + box.height <= o.top || id === 'action', `${id} is over the panel: ${JSON.stringify([box, o])}`);
        assert(box.x + box.width <= button.x || box.x >= button.x + button.width || box.y + box.height <= button.y || box.y >= button.y + button.height, `${id} and the close control`);
      }
      const parts = await g((game) => game.closeups.current.parts.map(({ id }) => [id, game.debug.screenOf(game.closeups.at(id))]));
      for (const [id, { x, y }] of parts) assert(x > o.left && x < o.left + o.width && y > o.top && y < o.top + o.height, id);
      return { share: +share.toFixed(2) };
    });

    await check(say('closed by the control, by a tap outside and by Escape; that tap does nothing in the room, and an open menu goes first'), async () => {
      await open();
      await ui('closeup-close').click();
      await wait(0.5);
      assert.equal(await current(), null);
      assert.deepEqual(await g((game) => game.sound.played.slice(-2)), ['closeup.open', 'closeup.close']);
      assert.equal(await page.evaluate(() => document.activeElement === document.body), true);
      await open();
      const before = await g((game) => { window.touched = []; game.events.on('touch', ({ id }) => window.touched.push(id)); game.events.on('grab', ({ id }) => window.touched.push(id)); return game.state().objects; });
      await click(3, size[1] - 5);
      await wait(0.6);
      assert.equal(await current(), null);
      assert.deepEqual(await g(() => window.touched), []);
      assert.deepEqual((await g((game) => game.state().objects)).map(({ id }) => id), before.map(({ id }) => id));
      await open();
      // Inside, where nothing is: it stays.
      const o = await g((game) => game.closeups.opening);
      await click(o.left + o.width / 2, o.top + 12);
      assert.equal(await current(), 'radio');
      await pressBar(page, 'sound');
      await page.keyboard.press('Escape');
      await wait(0.5);
      assert.deepEqual([await ui('sound-menu').isVisible(), await current()], [false, 'radio']);
      await page.keyboard.press('Escape');
      await wait(0.5);
      assert.equal(await current(), null);
    });

    await check(say('the switch, by the finger: on and off'), async () => {
      await open();
      const said = [];
      for (const on of [true, false, true]) {
        await click(...(await place('power')));
        assert.equal((await radio()).on, on);
        said.push(await ui('closeup-says').textContent());
      }
      assert.deepEqual(said, ['Smooth jazz', 'Off', 'Smooth jazz']);
      assert.equal(await g((game) => game.sound.played.at(-1)), 'radio.on');
    });

    await check(say('the tuning knob: straight, around, to both ends, with nothing between the stations; let go near one, it slips into it'), async () => {
      const px = await g((game) => { const a = game.closeups.at('tuning'); return game.debug.screenOf([a[0] + 1, a[1], a[2]]).x - game.debug.screenOf(a).x; });
      const R = narrow ? 4.3 : 3.9;
      await drag('tuning', line(0.1 * 3 * Math.PI * R * px));
      near((await radio()).dial, 0.2, 0.01);
      assert.equal(await ui('closeup-says').textContent(), 'Between two stations');
      assert(await g((game) => game.sound.radio.clear < 0.05));
      assert.equal(await g((game) => game.sound.played.at(-1)), 'radio.dial');
      await h.shot(`closeup-radio-between${tag}`);
      await page.mouse.up();
      await wait(0.2);
      near((await radio()).dial, 0.2, 0.01);
      await drag('tuning', line(0.08 * 3 * Math.PI * R * px));
      await page.mouse.up();
      await wait(0.2);
      assert.deepEqual([(await radio()).station, (await radio()).dial], ['rock', 0.3]);
      // Around: a quarter turn from the top to the right is a sixth of the dial.
      const [x, y] = await place('tuning');
      const r = R * 0.8 * px;
      const arc = Array.from({ length: 31 }, (_, i) => [Math.sin((i / 30) * Math.PI / 2) * r, -Math.cos((i / 30) * Math.PI / 2) * r]);
      await page.mouse.move(x + arc[0][0], y + arc[0][1]);
      await wait(0.4);
      await page.mouse.down();
      for (const [dx, dy] of arc) {
        await page.mouse.move(x + dx, y + dy);
        await wait(1 / 60);
      }
      near((await radio()).dial, 0.3 + 1 / 6, 0.025);
      await page.mouse.up();
      await wait(0.2);
      for (const [way, end, name] of [[900, 1, 'lofi'], [-1800, 0, 'jazz']]) {
        await g((game) => game.sound.radio.tune(game.sound.radio.stations[2]));
        await drag('tuning', line(Math.sign(way) * 0.62 * 3 * Math.PI * R * px, 0, 40));
        assert.deepEqual([(await radio()).dial, (await radio()).station], [end, name]);
        await page.mouse.up();
        await wait(0.2);
      }
    });

    await check(say('the volume knob, and the wheel over it'), async () => {
      await drag('volume', line(0, -400));
      assert.equal((await radio()).volume, 1);
      assert.equal(await ui('closeup-says').textContent(), 'Volume: 100%');
      assert.equal(await g((game) => game.sound.played.at(-1)), 'radio.knob');
      await h.shot(`closeup-radio-volume${tag}`);
      await page.mouse.up();
      await wait(0.2);
      await drag('volume', line(0, 200, 30));
      await page.mouse.up();
      await wait(0.2);
      const low = (await radio()).volume;
      assert(low < 0.6, `${low}`);
      await page.mouse.move(...(await place('volume')));
      await wait(0.3);
      await page.mouse.wheel(0, -120);
      await page.waitForFunction((low) => window.__game.sound.radio.volume > low, low, { timeout: 3000 });
      await wait(0.6);
      assert.equal(await current(), 'radio');
    });

    await check(say('with the keys alone: from part to part, turn, press, close'), async () => {
      await g((game) => { game.sound.radio.reset(); game.time.advance(0.2); });
      await page.mouse.move(size[0] / 2, size[1] - 3);
      await wait(0.3);
      const seen = [];
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press('ArrowRight');
        await wait(0.5);
        seen.push((await targets()).right);
      }
      assert.deepEqual(seen, ['power', 'volume', 'tuning']);
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press('ArrowUp');
        await wait(0.5);
      }
      near((await radio()).dial, 0.2);
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Space');
      await wait(0.3);
      assert.equal((await radio()).station, 'rock', 'Space: the next station');
      await page.keyboard.press('ArrowRight');
      await wait(0.4);
      await page.keyboard.press('Space');
      await wait(0.5);
      assert.equal((await radio()).on, true);
      await page.keyboard.press('Escape');
      await wait(0.5);
      assert.equal(await current(), null);
    });

    await check(say('two fingers: one hand turns the volume while the other one tunes'), async () => {
      await g((game) => { game.sound.radio.reset(); game.controls.setMode('both'); game.closeups.open('radio'); game.time.advance(0.5); });
      const held = await g((game) => {
        const at = (id) => game.debug.screenOf(game.closeups.at(id));
        const [a, b] = [at('volume'), at('tuning')];
        const touch = (type, p, pointerId, dx = 0) => game.debug.pointer(type, p.x + dx, p.y, { pointerType: 'touch', pointerId });
        touch('down', a, 11);
        touch('down', b, 12);
        game.time.advance(0.2);
        for (let i = 1; i <= 20; i++) {
          touch('move', a, 11, -i);
          touch('move', b, 12, i * 2);
          game.time.advance(1 / 60);
        }
        const { left, right } = game.state().controls.targets;
        return { left, right, ...game.state().radio };
      });
      await h.shot(`closeup-radio-two${tag}`);
      await g((game) => {
        for (const pointerId of [11, 12]) game.debug.pointer('up', 0, 0, { pointerType: 'touch', pointerId });
        game.time.advance(0.3);
        game.controls.setMode('right');
      });
      assert.deepEqual([held.left, held.right].sort(), ['tuning', 'volume']);
      assert(held.volume < 0.59 && held.dial > 0.12, JSON.stringify(held));
      return held;
    });

    await check(say('what is held is put down first; the room goes on behind it; a cut, a reset and another window size end well'), async () => {
      const s = await g((game) => {
        game.closeups.close({ now: true });
        game.debug.click('sponge');
        game.time.advance(0.6);
        const held = game.state().controls.holding.right;
        const opened = game.closeups.open('radio');
        return { held, opened, again: game.closeups.open('radio'), unknown: game.closeups.open('nothing'), now: game.state().controls.holding.right };
      });
      assert.deepEqual(s, { held: 'sponge', opened: true, again: false, unknown: false, now: null });
      await wait(1);
      // Time comes to him with the pulse of the game (docs/VIEWS.md part 5.1) and shows over the seconds after it, here as fast as in the room.
      const lived = await g(async (game) => {
        const { ok } = await game.link.control('pulse', 15);
        const from = game.state().gotchii.care;
        const seen = [1, 4].map((seconds) => (game.time.advance(seconds), game.state().gotchii.care));
        return { ok, open: game.closeups.current?.id, from, seen };
      });
      assert.deepEqual([lived.ok, lived.open], [true, 'radio']);
      // The game keeps his numbers to a hundredth: so much can be missing of what a pulse of 15 s does.
      for (const [name, rate] of Object.entries(CARE.rise)) [1, 5].forEach((seconds, i) => near(lived.seen[i][name] - lived.from[name], rate * seconds, (0.01 * seconds) / 15));
      const view = await g((game) => game.pipeline.backdrop.camera.position.toArray());
      await page.setViewportSize({ width: size[1], height: size[0] });
      await page.waitForFunction((w) => window.__game.pipeline.sizes.css[0] === w, size[1]);
      await wait(0.4);
      await click(...(await place('power')));
      assert.equal((await radio()).on, true);
      if (!narrow) await h.shot('closeup-radio-turned');
      await page.setViewportSize({ width: size[0], height: size[1] });
      await page.waitForFunction((w) => window.__game.pipeline.sizes.css[0] === w, size[0]);
      await wait(0.4);
      await g(async (game) => { const cut = game.scenes.goTo('desk'); game.time.advance(1.2); await cut; game.time.advance(0.1); });
      assert.equal(await current(), null);
      assert.deepEqual(await g((game) => game.camera.position.toArray()), view);
      await open();
      await g((game) => { game.reset.scene(); game.time.advance(0.1); });
      assert.deepEqual([await current(), await radio()], [null, { on: false, station: 'jazz', dial: 0.1, volume: 0.6 }]);
      assert.deepEqual(await g((game) => game.camera.position.toArray()), view);
      assert.deepEqual(await g((game) => game.debug.errors), []);
    });

    await check(say('with every texel group on, without forearms, in French and in every pixel size: it opens and closes without an error'), async () => {
      await g((game) => { game.pipeline.stable.setTexels(true); game.handLook.setForearms(false); game.i18n.setLang('fr'); game.time.advance(0.2); });
      for (const step of [0, 1, 4]) {
        await g((game, step) => { game.pipeline.setDensity(step); game.closeups.open('radio'); game.time.advance(0.5); game.debug.moveTo(game.closeups.at('power')); game.time.advance(0.4); }, step);
        assert.equal(await ui('closeup-says').textContent(), 'Éteinte');
        assert.equal(await ui('closeup-close').getAttribute('aria-label'), 'Fermer (Esc)');
        await h.shot(`closeup-radio-texels-${step}${tag}`);
        await g((game) => { game.closeups.close(); game.time.advance(0.5); });
      }
      assert.deepEqual(await g((game) => [game.debug.errors, game.pipeline.rendererId, game.closeups.current]), [[], 'stable', null]);
      await g((game) => { game.pipeline.stable.setTexels(false); game.handLook.setForearms(true); game.i18n.setLang('en'); game.pipeline.setDensity(1); game.time.advance(0.2); });
    });

    await check(say('a tool in one hand and a touch with the other; a window, a skin and a reset of Gotchii that change meanwhile'), async () => {
      const s = await g((game) => {
        game.controls.setMode('right');
        game.debug.click('sponge');
        game.time.advance(0.6);
        game.controls.setMode('both');
        game.time.advance(0.4);
        const held = game.state().controls.holding.right;
        game.debug.click('radio');
        game.time.advance(0.6);
        const { closeup, controls } = game.state();
        game.controls.setMode('right');
        return { held, closeup, holding: controls.holding };
      });
      assert.deepEqual(s, { held: 'sponge', closeup: 'radio', holding: { left: null, right: null } });
      // The other shape of window, and closed there: the room's view fits it.
      await page.setViewportSize({ width: size[1], height: size[0] });
      await page.waitForFunction((w) => window.__game.pipeline.sizes.css[0] === w, size[1]);
      await wait(0.3);
      await page.keyboard.press('Escape');
      await wait(0.5);
      const closed = await g((game) => game.camera.fov);
      await g(async (game) => { const cut = game.scenes.goTo('desk'); game.time.advance(1.2); await cut; game.time.advance(0.1); });
      near(closed, await g((game) => game.camera.fov));
      await page.setViewportSize({ width: size[0], height: size[1] });
      await page.waitForFunction((w) => window.__game.pipeline.sizes.css[0] === w, size[0]);
      await wait(0.3);
      const same = await g((game) => {
        const look = () => JSON.stringify([game.hands.right.material.uniforms, game.handLook.chunk.uniforms].flatMap((all) => Object.entries(all)).filter(([k]) => /Skin|Tone|Tint|Ink|Room|Light|Ambient|Cone/i.test(k)).map(([k, { value }]) => [k, value]));
        const wear = (id) => (game.skin.set(id), game.time.advance(0.2), look());
        const [beige, ebony] = [wear('beige'), wear('ebony')];
        wear('beige');
        const crowd = () => {
          game.objects.reset();
          game.objects.get('sponge').onRelease({ spot: game.placement.find(game.interactables.get('sponge'), { x: 0, z: -2 }) });
          game.gotchii.reset();
          game.time.advance(1);
        };
        const spots = () => JSON.stringify(game.objects.list.map((it) => it.object3D.position.toArray().map((v) => +v.toFixed(2))));
        const plain = () => (crowd(), game.reset.gotchii(), game.time.advance(1.5), spots());
        plain(); // from wherever the checks before left things
        const without = plain();
        crowd();
        game.closeups.open('radio');
        game.time.advance(0.5);
        wear('ebony');
        game.reset.gotchii();
        game.closeups.close();
        game.time.advance(1.5);
        const out = [look() === ebony, beige !== ebony, spots() === without, plain() === without];
        wear('beige');
        game.reset.scene();
        return out;
      });
      assert.deepEqual(same, [true, true, true, true]);
    });

    await check(say('the sound: loud on a station, static between two, the volume knob, silence; and all of it after a reload'), async () => {
      await page.mouse.move(size[0] / 2, size[1] - 3);
      await g((game) => { game.time.resume(); game.sound.setEffects(false); });
      await page.mouse.click(size[0] / 2, size[1] * 0.94);
      /** The mean level over some time, once the knobs have settled. */
      const level = async () => {
        await page.waitForTimeout(900);
        return g(async (game) => {
          let sum = 0;
          for (let i = 0; i < 60; i++) {
            sum += game.sound.state().level;
            await new Promise((r) => setTimeout(r, 25));
          }
          return sum / 60;
        });
      };
      const set = (f) => g(f);
      await set((game) => { game.sound.radio.set(true); });
      const clear = await level();
      const quiet = await (await set((game) => game.sound.radio.setVolume(0.15)), level());
      await set((game) => { game.sound.radio.setVolume(0.6); game.sound.radio.setDial(0.2); });
      const noise = await level();
      const playing = await g((game) => game.sound.radio.playing().map(({ id }) => id));
      const zero = await (await set((game) => game.sound.radio.setVolume(0)), level());
      const db = (x) => +(20 * Math.log10(x + 1e-9)).toFixed(1);
      const out = { clear: db(clear), quiet: db(quiet), noise: db(noise), zero: db(zero) };
      assert(clear > 5e-3 && quiet < clear * 0.45 && quiet > 1e-4 && noise > clear * 0.1 && noise < clear * 2 && zero < 1e-4, JSON.stringify(out));
      assert(playing.includes('radio static'));
      await set((game) => { game.sound.radio.setDial(0.27); game.sound.radio.setVolume(0.35); game.store.save(); });
      // The station is the game's; how far the needle stands beside it is not kept.
      const kept = { on: true, station: 'rock', dial: 0.3, volume: 0.35 };
      const load = async (query) => {
        await page.goto(`${new URL(page.url()).origin}/?paused=1&mode=right&lang=en&footsteps=0${query}`);
        await page.waitForFunction(() => window.__game?.ready);
        await g((game) => game.ready.then(() => null));
      };
      await load('');
      assert.deepEqual([await radio(), await current()], [kept, null]);
      await load('&closeup=radio&dial=0.9&radiovolume=1&radio=0');
      assert.deepEqual([await radio(), await current()], [{ on: false, station: 'lofi', dial: 0.9, volume: 1 }, 'radio']);
      await g((game) => game.store.save());
      await load('');
      assert.deepEqual(await radio(), { ...kept, on: false, station: 'lofi', dial: 0.9 }, 'the volume of the address is not saved; that it is off, and at which station, is the game’s from then on');
      return out;
    });
  } finally {
    await h.close();
  }
}
console.log(`closeups ok, ${count} checks`);
