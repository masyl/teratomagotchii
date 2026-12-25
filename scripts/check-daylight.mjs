#!/usr/bin/env bun
/**
 * The game's clock and the daylight (ARCHITECTURE §4, §10.1), every package real, at 1280×800 and 390×844: the time, its periods and
 * how it is kept; what comes in at the window by the hour, where the sun falls, the night without any of it; the time selector.
 * Then shots/day-<period>-<look>-<renderer>*.png: every period, from the front of the desk and toward the window.
 *   --shots   only the pictures
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { pressBar } from './lib/bar.mjs';

const only = process.argv.includes('--shots');
let count = 0;
async function check(name, fn) {
  count++;
  let note;
  try {
    note = await fn();
  } catch (err) {
    throw new Error(`${name}: ${err.message}`, { cause: err });
  }
  console.log(`ok  ${name}${note ? `  ${JSON.stringify(note)}` : ''}`);
}

/** Helpers in the page, as window.d. */
const install = (game) => {
  const V = game.camera.position.constructor;
  const lightness = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
  window.d = {
    V,
    lightness,
    async view(look) {
      await game.scenes.look(look, { duration: 0 });
      game.debug.moveTo([22, 0, 10]);
      game.time.advance(1);
    },
    at: (target, r = 3) => Math.round(lightness(game.debug.colorAt(target, r))),
    /** The whole picture: its mean lightness, the 5th and the 95th percentile, and the share that is as good as white. */
    picture() {
      const { data } = game.debug.pixels();
      const all = [];
      for (let i = 0; i < data.length; i += 4) all.push(lightness(data.subarray(i, i + 3)));
      all.sort((a, b) => a - b);
      return { mean: Math.round(all.reduce((a, b) => a + b) / all.length), low: Math.round(all[Math.floor(all.length * 0.05)]), high: Math.round(all[Math.floor(all.length * 0.95)]), white: all.filter((v) => v > 245).length / all.length };
    },
    raw: () => new Uint32Array(game.debug.pixels().data.buffer),
    local: () => {
      const now = game.clock.now();
      return [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes()];
    },
    /** Whether the sun reaches a point of the room, by the plan alone: the way to it leaves through the glass. */
    sunny([x, y, z]) {
      const [dx, dy, dz] = game.room.daylight.sun.direction;
      const t = (game.room.plan.minX - 15 - x) / dx;
      const [wy, wz] = [y + dy * t, z + dz * t];
      return { through: wy > 16 && wy < 112 && wz > -18 && wz < 76 && Math.abs(wz - 29) > 7 && Math.abs(wy - 83.4) > 4, beside: wy < 4 || wy > 124 || wz < -30 || wz > 88 };
    },
  };
};

const ui = (name) => `[data-ui="${name}"]`;
const PERIODS = ['dawn', 'morning', 'noon', 'afternoon', 'dusk', 'evening', 'night'];

for (const size of [[1280, 800], [390, 844]]) {
  const narrow = size[0] < size[1];
  const tag = narrow ? '-390x844' : '';
  const say = (name) => `${name} (${size.join('x')})`;
  const h = await launch({ query: 'footsteps=0&mode=right', size });
  const g = h.game;
  const origin = new URL(h.page.url()).origin;
  const open = async (query) => {
    await h.page.goto(`${origin}/?paused=1&footsteps=0&mode=right${query}`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
  };
  try {
    await g(install);
    if (!only) {
      await check(say('the clock: the device’s time until it is set, then as far from it; the periods; midnight'), async () => {
        const s = await g(async (game) => {
          const { clock, events } = game;
          const out = { start: d.local(), device: Math.abs(clock.now() - Date.now()) < 60000, isDevice: clock.isDevice };
          const log = [];
          const off = events.on('clock', (e) => log.push([e.period, e.set, e.now instanceof Date]));
          out.periods = Array.from({ length: 24 }, (_, hour) => (clock.setTime(hour), clock.period()));
          clock.setTime(6, 10);
          out.dawn = [...d.local(), clock.isDevice];
          clock.now().setFullYear(1999); // a copy
          clock.set(new Date(2027, 1, 28, 23, 59));
          log.length = 0;
          await game.link.control('pulse', 60);
          out.next = [...d.local(), log.slice()];
          for (const bad of [new Date('no'), '2026-12-23', null]) try { clock.set(bad); out.bad = true; } catch {}
          clock.reset();
          out.back = Math.abs(clock.now() - Date.now()) < 60000 && clock.isDevice;
          off();
          return out;
        });
        assert.deepEqual(s.start, [2026, 12, 23, 22, 30]);
        assert(s.device && s.isDevice && s.back && !s.bad, JSON.stringify(s));
        const spans = [['night', 5], ['dawn', 2], ['morning', 4], ['noon', 3], ['afternoon', 3], ['dusk', 2], ['evening', 3], ['night', 2]];
        assert.deepEqual(s.periods, spans.flatMap(([id, n]) => Array(n).fill(id)));
        assert.deepEqual(s.dawn, [2026, 12, 23, 6, 10, false]);
        assert.deepEqual(s.next, [2027, 3, 1, 0, 0, [['night', false, true]]]);
      });

      await check(say('a reload keeps the time; the one of the address is the game’s from then on; Reset › Scene goes back to the device'), async () => {
        await g((game) => (game.clock.set(new Date(2026, 11, 25, 9, 0)), game.store.save()));
        await open('');
        const kept = await g(() => d.local());
        await open('&clock=2026-12-31T12:20');
        const address = await g((game) => [d.local(), game.room.daylight.strength > 0.9, game.store.save()].slice(0, 2));
        await open('');
        const again = await g((game) => [d.local(), game.room.daylight.strength > 0.8]);
        await open('&clock=nonsense');
        const nonsense = await g(() => d.local());
        await g((game) => (game.reset.scene(), game.store.save()));
        await open('');
        const reset = await g((game) => [d.local(), game.clock.isDevice]);
        assert.deepEqual(kept.slice(0, 4), [2026, 12, 25, 9]);
        assert.deepEqual([address[0].slice(0, 4), address[1]], [[2026, 12, 31, 12], true]);
        assert.deepEqual([again[0].slice(0, 4), again[1]], [[2026, 12, 31, 12], true]);
        assert.deepEqual(nonsense.slice(0, 4), [2026, 12, 31, 12]);
        assert.deepEqual([reset[0].slice(0, 4), reset[1]], [[2026, 12, 23, 22], true]);
      });

      for (const renderer of ['stable', 'classic']) {
        await check(say(`the light by the hour, as Toma sees it: light by day, nothing at night, never washed out (${renderer})`), async () => {
          const s = await g(async (game, renderer) => {
            game.pipeline.setRenderer(renderer);
            await d.view('front');
            const out = {};
            for (const { id, at } of game.clock.periods) {
              game.clock.setTime(...at);
              game.time.advance(0.1);
              out[id] = { ...d.picture(), strength: game.room.daylight.strength, sun: game.room.daylight.sun.strength, hand: d.at(game.hands.right.markerWorld('back_center', new d.V()), 2) };
            }
            return out;
          }, renderer);
          const by = (key) => PERIODS.map((id) => s[id][key]);
          // (The sky gives most at noon; the picture is lightest when the sun also reaches the middle of the desk.)
          assert.equal(s.noon.strength, Math.max(...by('strength')));
          assert(Math.min(s.morning.mean, s.noon.mean, s.afternoon.mean) > Math.max(s.dawn.mean, s.dusk.mean) + 15, JSON.stringify(by('mean')));
          for (const [a, b] of [['dawn', 'night'], ['dusk', 'evening']]) assert(s[a].mean > s[b].mean + 3, `${a} over ${b}: ${JSON.stringify(by('mean'))}`);
          assert(s.evening.mean >= s.night.mean && s.noon.hand > s.night.hand + 15, JSON.stringify(s));
          assert.deepEqual([s.night.strength, s.night.sun, s.evening.sun], [0, 0, 0]);
          for (const id of PERIODS) assert(s[id].white < 0.02 && s[id].high - s[id].low > 60, `${id}: ${JSON.stringify(s[id])}`);
          return { mean: by('mean'), white: by('white').map((v) => Math.round(v * 1000) / 1000) };
        });
      }

      await check(say('at night the picture is the same with the window shut out; at noon that takes the day away, and the switch is kept'), async () => {
        const s = await g(async (game) => {
          const { room, clock, events, link } = game;
          const log = [];
          const off = events.on('light', (e) => log.push([e.name, e.on]));
          const differ = (a, b) => a.filter((v, i) => v !== b[i]).length;
          clock.setTime(23);
          const night = d.raw();
          room.lights.set('daylight', false);
          const out = { night: differ(night, d.raw()) };
          clock.setTime(12);
          out.shut = differ(night, d.raw());
          out.strength = room.daylight.strength;
          room.lights.set('daylight', true);
          out.noon = differ(night, d.raw()) / night.length;
          room.lights.set('daylight', false);
          game.time.advance(0.1);
          out.stored = link.state.facts.includes('Daylight is On.');
          clock.setTime(23);
          await link.control('reset', 'scene');
          out.reset = room.lights.get('daylight');
          off();
          return { ...out, log };
        });
        assert.deepEqual([s.night, s.shut, s.strength, s.stored, s.reset], [0, 0, 0, false, true], JSON.stringify(s));
        assert(s.noon > 0.5, `${s.noon}`);
        assert.deepEqual(s.log, [false, true, false, true].map((on) => ['daylight', on]));
      });

      await check(say('the sun falls through the panes, on the table and what stands there, and moves with the hour'), async () => {
        const s = await g(async (game) => {
          game.vision.set('full');
          game.room.lights.set('bulb', false);
          game.scenes.setLamp(false);
          await d.view('front');
          const onView = (p) => { const { x, y } = game.debug.screenOf(p); return x > 20 && x < innerWidth - 20 && y > innerHeight * 0.3 && y < innerHeight * 0.75; };
          const out = {};
          for (const hour of [9, 12, 15.5]) {
            game.clock.setTime(Math.floor(hour), (hour % 1) * 60);
            // The table's own colour at each place: without the sun, under the same sky.
            const meshes = game.world.getObjectsByProperty('isMesh', true).filter((m) => m.visible && m.layers.mask & 1);
            const open = (p) => {
              const { x, y } = game.debug.screenOf(p);
              const ray = game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
              return !meshes.some((m) => { const c = m.geometry.boundingSphere ?? (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere); return m.geometry.boundingSphere.radius < 20 && ray.distanceToPoint(m.localToWorld(c.center.clone())) < c.radius + 1; });
            };
            const points = [];
            for (let x = -36; x <= 36; x += 4) for (let z = -24; z <= 16; z += 4) if (onView([x, 0, z]) && open([x, 0, z])) points.push([x, 0, z]);
            const sun = game.room.group.getObjectByName('sun');
            const read = () => { const { w, h, data } = game.debug.pixels(); return points.map((p) => { const { x, y } = game.debug.screenOf(p); const [cx, cy] = [Math.floor((x / innerWidth) * w), Math.floor((1 - y / innerHeight) * h)]; let sum = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) sum += d.lightness(data.subarray(((cy + j) * w + cx + i) * 4, ((cy + j) * w + cx + i) * 4 + 3)) / 9; return sum; }); };
            const lit = read();
            const { intensity } = sun;
            sun.intensity = 0;
            const unlit = read();
            sun.intensity = intensity;
            const gain = (want) => points.flatMap((p, i) => (d.sunny(p)[want] ? [lit[i] - unlit[i]] : []));
            out[hour] = { through: gain('through'), beside: gain('beside') };
          }
          game.room.lights.set('bulb', true);
          game.scenes.setLamp(true);
          game.vision.set('toma');
          return out;
        });
        let [inside, outside] = [0, 0];
        for (const [hour, { through, beside }] of Object.entries(s)) {
          inside += through.length;
          outside += beside.length;
          for (const v of through) assert(v > 12, `${hour} h, in the sun: ${JSON.stringify(through)}`);
          for (const v of beside) assert(Math.abs(v) < 4, `${hour} h, beside it: ${JSON.stringify(beside)}`);
        }
        assert(inside > 6 && outside > 4, JSON.stringify([inside, outside]));
        return { inside, outside };
      });

      await check(say('behind the panes: a light sky by day, a dark one at night'), async () => {
        const s = await g(async (game) => {
          game.pipeline.setRenderer('stable');
          await d.view('left');
          // Where the view shows: what changes when it is painted black.
          const { color } = game.room.group.getObjectByName('outside').material;
          game.clock.setTime(12);
          const full = d.raw().slice();
          color.setScalar(0);
          const places = [...d.raw().keys()].filter(((black) => (i) => black[i] !== full[i])(d.raw()));
          const out = {};
          for (const { id, at } of game.clock.periods) {
            game.clock.setTime(...at);
            const { data } = game.debug.pixels();
            const all = places.map((i) => d.lightness(data.subarray(i * 4, i * 4 + 3)));
            out[id] = Math.round(all.reduce((a, b) => a + b, 0) / all.length);
          }
          await d.view('front');
          return { ...out, places: places.length };
        });
        assert(s.places > 2000, JSON.stringify(s));
        assert(Math.min(s.morning, s.noon, s.afternoon) > Math.max(s.dawn, s.dusk) + 15 && Math.min(s.dawn, s.dusk) > Math.max(s.evening, s.night) + 15, JSON.stringify(s));
        return s;
      });

      await check(say('the selector: the period with the time in the bar, each jump, the device’s time, both languages, no focus'), async () => {
        const read = () => g((game) => { game.hud.refresh(); const now = game.clock.now(); return { text: document.querySelector('[data-ui="time"] .label').textContent, h: now.getHours(), m: now.getMinutes(), day: now.getDate(), period: game.clock.period(), free: document.activeElement === document.body }; });
        const EN = { dawn: 'Dawn', morning: 'Morning', noon: 'Noon', afternoon: 'Afternoon', dusk: 'Dusk', evening: 'Evening', night: 'Night' };
        const FR = { dawn: 'Aube', morning: 'Matin', noon: 'Midi', afternoon: 'Après-midi', dusk: 'Crépuscule', evening: 'Soir', night: 'Nuit' };
        const seen = [];
        for (const [lang, names] of [['en', EN], ['fr', FR]]) {
          await g((game, lang) => game.i18n.setLang(lang), lang);
          await pressBar(h.page, 'time');
          for (const id of PERIODS) {
            await h.page.click(ui(`time-${id}`));
            const { text, h: hour, m, day, period, free } = await read();
            assert.equal(period, id);
            assert(free && day === 23, `${id}: ${day}`);
            const mm = String(m).padStart(2, '0');
            assert.equal(text, `${names[id]} · ${lang === 'en' ? `${hour % 12 || 12}:${mm} ${hour < 12 ? 'AM' : 'PM'}` : `${hour}\u00a0h\u00a0${mm}`}`);
            assert.deepEqual(await g(() => [...document.querySelectorAll('[data-ui="time-menu"] [aria-pressed="true"]')].map((n) => n.dataset.ui)), [`time-${id}`]);
            seen.push(text.replaceAll('\u00a0', ' '));
          }
          const box = await h.page.locator(ui('time-menu')).boundingBox();
          assert(box.x >= 0 && box.x + box.width <= size[0] && box.y + box.height <= size[1], JSON.stringify(box));
          await h.shot(`day-menu-${lang}${tag}`);
          await h.page.click(ui('time-device'));
          assert(await g((game) => game.clock.isDevice));
          await h.page.keyboard.press('Escape');
          assert(!(await h.page.locator(ui('time-menu')).isVisible()));
        }
        await g((game) => game.i18n.setLang('en'));
        return seen.filter((_, i) => i % 7 === 0 || i % 7 === 3);
      });
    }

    const wanted = narrow ? [['stable', 'toma']] : [['stable', 'toma'], ['classic', 'toma'], ['stable', 'full']];
    for (const [renderer, vision] of wanted) for (const look of ['front', 'left']) {
      await g(async (game, [renderer, vision, look]) => {
        game.pipeline.setRenderer(renderer);
        game.vision.set(vision);
        await d.view('front');
        await d.view(look);
      }, [renderer, vision, look]);
      for (const id of PERIODS) {
        await g((game, id) => (game.clock.setTime(...game.clock.periods.find((p) => p.id === id).at), game.time.advance(0.1), null), id);
        await h.shot(`day-${id}-${look}-${renderer}-${vision}${tag}`);
      }
    }
    // By the window's light alone.
    await g(async (game) => {
      game.pipeline.setRenderer('stable');
      game.vision.set('toma');
      await d.view('front');
      game.room.lights.set('bulb', false);
      game.scenes.setLamp(false);
    });
    for (const id of ['dawn', 'noon', 'dusk']) {
      await g((game, id) => (game.clock.setTime(...game.clock.periods.find((p) => p.id === id).at), game.time.advance(0.1), null), id);
      await h.shot(`day-${id}-window-only${tag}`);
    }
    await g((game) => (game.reset.scene(), null));
  } finally {
    await h.close();
  }
}
console.log(`daylight ok, ${count} checks`);
