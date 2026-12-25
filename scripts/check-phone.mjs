#!/usr/bin/env bun
/**
 * The game on a phone, upright and held sideways, with fingers (`launch({ phone: true })`): nothing of the HUD runs off the screen or lies under
 * something else, in any language, place, vision or time of day; every menu can be read and used to its end; the debug panel can be closed; the
 * fixtures and the close-ups; every object is taken, used and put down at its place. Shots: shots/phone-*.png.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { pressBar } from './lib/bar.mjs';

const MENUS = ['place', 'time', 'sound', 'skin', 'render', 'reset', 'hair', 'condition'];
const failed = [];
let count = 0;
async function check(name, fn) {
  count++;
  try {
    const note = await fn();
    console.log(`ok    ${name}${note ? `  ${typeof note === 'string' ? note : JSON.stringify(note)}` : ''}`);
  } catch (err) {
    failed.push(name);
    console.log(`FAIL  ${name}\n      ${err.message.split('\n').slice(0, 10).join('\n      ')}`);
  }
}

/** Each control of the HUD that shows and that a finger would not get, at its middle or near one of its corners: off the screen, or under another one. */
const buried = () =>
  [...document.querySelectorAll('#hud button, #hud input, #hud .lock')]
    .filter((node) => node.checkVisibility({ visibilityProperty: true }))
    .flatMap((node) => {
      const r = node.getBoundingClientRect();
      const list = node.closest('.scroll, .menu')?.getBoundingClientRect();
      const points = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 3, r.top + 3], [r.right - 3, r.top + 3], [r.left + 3, r.bottom - 3], [r.right - 3, r.bottom - 3]];
      const bad = points.filter(([x, y]) => {
        if (list && x > list.left && x < list.right && (y < list.top + 1 || y > list.bottom - 1)) return false; // (it comes when the list is scrolled)
        const top = document.elementFromPoint(x, y);
        return node.classList.contains('lock') ? top?.id !== 'view' : !node.contains(top); // (the lock's line lets fingers through)
      });
      return bad.length ? [node.dataset.ui] : [];
    });
/** The boxes of the page that stick out of the screen. */
const outside = () =>
  [...document.querySelectorAll('#hud .menu, #hud .tools, #hud .story-act, #hud .panel, #hud .lock, #hud .closeup-says, #hud .bar button, #hud .turn, #hud .action')]
    .filter((node) => node.checkVisibility())
    .filter((node) => {
      const r = node.getBoundingClientRect();
      // Under the drawer of the smallest screens a menu is longer than what is left, and scrolls: above and below, its list cuts it off (see `unreached`).
      const isListed = (innerWidth < 390 || innerHeight <= 390) && !!node.parentElement.closest('.menu');
      return r.left < 0 || r.right > innerWidth || (!isListed && (r.top < 0 || r.bottom > innerHeight));
    })
    .map((node) => node.dataset.ui ?? node.className);

/** The buttons of the open menu whose words do not fit in them. */
const tight = () =>
  [...document.querySelectorAll('#hud .menu button')]
    .filter((node) => node.checkVisibility())
    .filter((node) => {
      const words = document.createRange();
      words.selectNodeContents(node);
      const [r, box] = [words.getBoundingClientRect(), node.getBoundingClientRect()];
      return r.width && (r.left < box.left || r.right > box.right || r.top < box.top || r.bottom > box.bottom);
    })
    .map((node) => node.dataset.ui);

/** The controls of the open menu that no scrolling brings whole into its box. */
const unreached = () => {
  const list = [...document.querySelectorAll('#hud .menu')].find((node) => node.checkVisibility());
  if (!list) return ['no menu'];
  const bad = [...list.querySelectorAll('button, input')].filter((node) => node.checkVisibility()).filter((node) => {
    node.scrollIntoView({ block: 'nearest' });
    const [r, box] = [node.getBoundingClientRect(), list.getBoundingClientRect()];
    return r.top < box.top - 1 || r.bottom > box.bottom + 1 || r.left < box.left || r.right > box.right;
  });
  list.scrollTop = 0;
  return bad.map((node) => node.dataset.ui);
};

async function phone(size, query, body) {
  const h = await launch({ size, phone: true, query: `footsteps=0&${query}` });
  const cdp = await h.page.context().newCDPSession(h.page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(({ x, y }, id) => ({ x, y, id })) });
  const wait = (s) => h.game((game, s) => game.time.advance(s), s);
  const p = {
    ...h,
    touch,
    wait,
    at: (target) => h.game((game, target) => game.debug.screenOf(target), target),
    /** A finger down and up again on a point of the screen, whatever is there. */
    async tap(point, settle = 0.8) {
      await touch('touchStart', [point]);
      await wait(0.1);
      await touch('touchEnd', []);
      await wait(settle);
    },
    async drag(from, to, steps = 12) {
      await touch('touchStart', [from]);
      for (let i = 1; i <= steps; i++) {
        await touch('touchMove', [{ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }]);
        await wait(0.03);
      }
      await touch('touchEnd', []);
      await wait(0.4);
    },
    async ui(name, settle = 0.7) {
      await pressBar(h.page, name, async (button) => {
        const box = await button.boundingBox();
        assert(box, `${name} shows`);
        await p.tap({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, settle);
      });
    },
    menu: () => h.game((game) => game.hud.menu),
    held: () => h.game((game) => ['left', 'right'].map((side) => game.controls.holding(side)?.id ?? null)),
    go: (id) => h.game(async (game, id) => (game.scenes.goTo(id, { fade: 0 }), game.time.advance(1)), id),
    async clear(what) {
      assert.deepEqual(await h.game(buried), [], `${what}: every control can be tapped`);
      assert.deepEqual(await h.game(outside), [], `${what}: all of it is on the screen`);
    },
  };
  await wait(1);
  try {
    await body(p);
  } finally {
    await h.close();
  }
}

// --- The controls alone, at more sizes than are played: from a small phone to a tablet ---
for (const size of [[320, 568], [360, 640], [390, 844], [844, 390], [667, 375], [740, 360], [768, 1024], [1024, 768]]) {
  await check(`${size.join('x')}: no control lies on another, in any language, place, vision and time of day; the menus, the debug panel`, async () => {
    await phone(size, '', async (p) => {
      const small = size[0] <= 720 || size[1] <= 480;
      const [langs, places, visions] = await p.game((game) => [game.i18n.langs, game.scenes.list(), game.vision.modes]);
      for (const lang of langs) {
        for (const place of places) {
          await p.game((game, [lang, place]) => (game.i18n.setLang(lang), game.scenes.goTo(place, { fade: 0 }), game.time.advance(0.5)), [lang, place]);
          for (const vision of visions) {
            for (let period = 0; period < 7; period++) {
              await p.game((game, [vision, i]) => (game.vision.set(vision), game.clock.setTime(...game.clock.periods[i].at), game.hud.refresh()), [vision, period]);
              await p.clear([lang, place, vision, period].join(' '));
            }
          }
          if (!small) continue;
          await p.game((game) => game.hud.setShelf('tools'));
          for (let period = 0; period < 7; period++) {
            await p.game((game, i) => (game.clock.setTime(...game.clock.periods[i].at), game.hud.refresh()), period);
            await p.clear([lang, place, period, 'the drawer'].join(' '));
          }
          await p.game((game) => game.hud.setShelf('modes'));
          await p.clear([lang, place, 'the hands'].join(' '));
          await p.game((game) => game.hud.close());
        }
        for (const menu of MENUS) {
          await p.game((game, menu) => game.hud.setMenu(menu), menu);
          assert.deepEqual(await p.game(outside), [], `${lang} ${menu}: the menu is on the screen`);
          assert.deepEqual(await p.game(tight), [], `${lang} ${menu}: every word fits in its button`);
          assert.deepEqual(await p.game(unreached), [], `${lang} ${menu}: all of it can be reached`);
        }
        await p.game((game) => (game.hud.close(), game.hud.setDebug(true)));
        const under = await p.game(buried);
        assert.deepEqual(under.filter((id) => !id.startsWith('turn-') || size[0] < 720 || size[1] < 480), [], `${lang}: the debug panel hides no control (on a tablet it may lie over the arrow)`);
        await p.game((game) => game.hud.setDebug(false));
      }
    });
  });
}

// --- Played, upright and sideways ---
for (const size of [[390, 844], [844, 390]]) {
  const tag = size.join('x');
  const upright = size[0] < size[1];
  const shot = (p, name) => p.shot(`phone-${name}-${tag}`);
  await phone(size, 'lang=fr&vision=full', async (p) => {
    await check(`${tag}: the menus by finger: the last thing in each is reached, a tap beside closes it and does nothing else`, async () => {
      const last = { time: 'time-device', sound: 'sound-volume', render: 'render-texels' };
      for (const menu of MENUS) {
        await p.ui(menu);
        assert.equal(await p.menu(), menu);
        await shot(p, `menu-${menu}`);
        if (last[menu]) {
          const box = async () => p.page.locator(`[data-ui="${last[menu]}"]`).boundingBox();
          const frame = await p.page.locator(`[data-ui="${menu}-menu"]`).boundingBox();
          for (let i = 0; i < 6 && (await box()).y + (await box()).height > frame.y + frame.height; i++) await p.drag({ x: frame.x + 5, y: frame.y + frame.height - 20 }, { x: frame.x + 5, y: frame.y + 20 });
          assert((await box()).y + (await box()).height <= frame.y + frame.height, `${last[menu]} comes into view`);
        }
        if (menu === 'sound') {
          const track = await p.page.locator('[data-ui="sound-volume"]').boundingBox();
          await p.tap({ x: track.x + track.width * 0.25, y: track.y + track.height / 2 });
          assert(Math.abs((await p.game((game) => game.sound.volume)) - 0.25) < 0.08, 'the volume follows the finger');
        }
        const presses = await p.game((game) => ((window.presses = 0), (window.count ??= game.events.on('pointerdown', () => window.presses++)), window.presses));
        const { y, height } = await p.page.locator(`[data-ui="${menu}-menu"]`).boundingBox();
        await p.tap({ x: ['place', 'condition'].includes(menu) ? size[0] - 30 : 30, y: upright ? Math.max(size[1] / 2, y + height + 30) : size[1] / 2 });
        assert.equal(await p.menu(), null, `${menu} closes`);
        assert.equal(await p.game(() => window.presses), presses, 'the tap does not reach the room');
      }
    });

    await check(`${tag}: a menu that is too long scrolls, also after the phone was turned`, async () => {
      await p.ui('sound');
      // (Not lower: a finger that starts within some 90 px of the lower edge of a turned Chrome window scrolls nothing, on any page.)
      await p.page.setViewportSize({ width: 667, height: 320 });
      await p.page.waitForFunction(() => innerHeight === 320 && document.querySelector('[data-ui="sound-menu"]').getBoundingClientRect().bottom <= 320);
      assert(await p.game(() => ((box) => box.scrollHeight > box.clientHeight)(document.querySelector('[data-ui="sound-menu"]'))), 'there is more than what shows');
      // A thumb on one of its buttons drags the list and switches nothing.
      const box = (name) => p.page.locator(`[data-ui="${name}"]`).boundingBox();
      const active = await p.game((game) => game.sound.active);
      const from = await box('sound-tv');
      await p.drag({ x: from.x + 40, y: from.y + 15 }, { x: from.x + 40, y: from.y - 185 });
      await p.page.waitForFunction(() => document.querySelector('[data-ui="sound-menu"]').scrollTop > 0, null, { timeout: 3000 });
      await p.page.waitForFunction(() => ((track, menu) => track.bottom <= menu.bottom)(document.querySelector('[data-ui="sound-volume"]').getBoundingClientRect(), document.querySelector('[data-ui="sound-menu"]').getBoundingClientRect()), null, { timeout: 3000 });
      assert.deepEqual(await p.game((game) => game.sound.active), active, 'the drag switches nothing');
      const track = await box('sound-volume');
      await p.tap({ x: track.x + track.width * 0.75, y: track.y + track.height / 2 });
      assert(Math.abs((await p.game((game) => game.sound.volume)) - 0.75) < 0.08, 'the volume at its end is reached');
      await p.page.setViewportSize({ width: size[0], height: size[1] });
      await p.page.waitForFunction((h) => innerHeight === h, size[1]);
      await p.wait(0.3);
      await p.game((game) => game.hud.close());
    });

    await check(`${tag}: the debug panel closes with its button, and leaves the lower row free`, async () => {
      await p.game((game) => game.hud.setDebug(true));
      await shot(p, 'debug');
      await p.ui('turn-left');
      assert.equal(await p.game((game) => game.scenes.looking), 'left');
      await p.ui('turn-right');
      await p.ui('debug-close');
      assert.equal(await p.game((game) => game.hud.debugOpen), false);
    });

    await check(`${tag}: the lamp, and the three close-ups: opened by a tap in the room, every part, closed by its button and by a tap beside it`, async () => {
      await p.go('desk');
      for (const on of [false, true]) {
        await p.tap(await p.at('lamp'));
        assert.equal(await p.game((game) => game.state().lamp), on);
      }
      const open = () => p.game((game) => game.closeups.current?.id ?? null);
      const shown = () => p.game((game) => JSON.stringify([game.state().radio, game.state().lights, game.room.temperature, game.clock.now().toDateString()]));
      for (const id of ['radio', 'calendar', 'plate']) {
        if (id === 'plate') await p.ui('turn-right');
        await p.tap(await p.at(id), 1);
        assert.equal(await open(), id, 'a tap in the room opens it');
        await p.clear(id);
        await shot(p, `closeup-${id}`);
        const parts = await p.game((game) => game.closeups.current.parts.map((part) => part.id));
        for (const part of id === 'calendar' ? [parts[10], parts[17]] : parts) {
          const { x, y, turns } = await p.game((game, id) => ({ ...game.debug.screenOf(game.closeups.at(id)), turns: !!game.closeups.current.parts.find((one) => one.id === id).turn }), part);
          const before = await shown();
          if (turns) await p.drag({ x, y }, { x: x + 40, y });
          else await p.tap({ x, y });
          assert.notEqual(await shown(), before, `${id}: ${part} does something`);
        }
        await p.ui('closeup-close');
        assert.equal(await open(), null, 'its button closes it');
        await p.game((game, id) => (game.closeups.open(id), game.time.advance(1)), id);
        // Under it on an upright phone, beside it on one held sideways: where a thumb is.
        const { left, top, width, height } = await p.game((game) => game.closeups.opening);
        await p.tap(upright ? { x: size[0] / 2, y: (top + height + size[1]) / 2 } : { x: (left + width + size[0]) / 2, y: size[1] / 2 });
        assert.equal(await open(), null, 'a tap beside it closes it');
        await p.game((game) => (game.reset.scene(), game.time.advance(0.6)));
      }
    });

    await check(`${tag}: every object at its place: taken, its button free, put down again`, async () => {
      const said = [];
      for (const place of await p.game((game) => game.scenes.list())) {
        await p.game(async (game, id) => (game.controls.setMode('right'), game.scenes.goTo(id, { fade: 0 }), game.reset.scene(), game.reset.gotchii(), game.time.advance(1.5)), place);
        const ids = await p.game((game) => game.objects.list.filter((it) => (!it.slot || game.scenes.current.seats[it.id]) && !it.def.of && it.def.home === game.scenes.current.id).map((it) => it.id));
        for (const id of ids) {
          await p.game((game) => (game.controls.drop('all', { force: true }), game.reset.scene(), game.time.advance(1.5)));
          await p.tap(await p.at(id));
          assert((await p.held()).includes(id), `${place}: a tap on ${id} takes it`);
          await p.clear(`${place}: holding ${id}`);
          if (['camera', 'controller-2', 'flashlight'].includes(id)) await shot(p, `held-${id}`);
          // To the place that is nearest to where it was, as a player would tap it.
          const spot = await p.game((game, id) => {
            const it = game.interactables.get(id);
            const [x, , z] = game.scenes.current.spawns[id] ?? [0, 0, 12];
            const to = game.placement.find(it, { x, z, yaw: 0 });
            return to && game.debug.screenOf([to.x, 0.5, to.z]);
          }, id);
          assert(spot, `${place}: there is room for ${id}`);
          assert.equal(await p.game((_, { x, y }) => document.elementFromPoint(x, y)?.id, spot), 'view', `${place}: no control over the place of ${id}`);
          await p.tap(spot, 1.2);
          assert.deepEqual(await p.held(), [null, null], `${place}: ${id} is put down`);
        }
        said.push(`${place}: ${ids.length}`);
      }
      return said.join(', ');
    });

    await check(`${tag}: Gotchii lifted with both hands, turned with the button, squeezed with two fingers, put down; washed with the left hand`, async () => {
      await p.go('desk');
      await p.game((game) => (game.reset.scene(), game.reset.gotchii(), game.time.advance(1.5)));
      await p.ui('mode-both');
      await p.tap(await p.at('gotchii'), 1);
      assert.deepEqual(await p.held(), ['gotchii', 'gotchii']);
      await p.clear('holding him');
      await shot(p, 'gotchii');
      for (const flipped of [true, false]) {
        await p.ui('action', 2);
        assert.equal(await p.game((game) => game.gotchii.flipped), flipped);
      }
      const { x, y } = await p.at('gotchii');
      const fingers = (d) => [{ x: x - d, y }, { x: x + d, y }];
      await p.touch('touchStart', fingers(60));
      await p.wait(0.2);
      for (let d = 60; d > 20; d -= 4) await p.touch('touchMove', fingers(d)), await p.wait(0.05);
      assert((await p.game((game) => game.controls.state().spread)) < 0.7, 'two fingers squeeze him');
      await p.touch('touchEnd', []);
      await p.wait(0.5);
      await p.tap(await p.at([0, 0, 6]), 1.2);
      assert.deepEqual(await p.held(), [null, null]);
      await p.ui('mode-left');
      await p.tap(await p.at('sponge'));
      await p.tap(await p.at('basin'), 1);
      await p.game((game) => game.gotchii.setCare({ dirt: 0.8 }));
      const him = await p.at('gotchii');
      for (let i = 0; i < 4; i++) await p.drag({ x: him.x - 25, y: him.y }, { x: him.x + 25, y: him.y + 5 }, 20);
      assert((await p.game((game) => game.gotchii.care.dirt)) < 0.7, 'a finger that rubs washes him');
      assert.deepEqual(await p.held(), ['sponge', null], 'and does not put the sponge down');
      await p.game((game) => (game.controls.drop('all', { force: true }), game.controls.setMode('right'), game.time.advance(1)));
    });

    await check(`${tag}: at the mirror: a photo is taken, pulled out of the camera, stuck on the glass and peeled off`, async () => {
      await p.go('mirror');
      await p.tap(await p.at('camera'));
      await p.ui('action', 3);
      await p.tap(await p.game((game) => ((to) => game.debug.screenOf([to.x, 0.5, to.z]))(game.placement.find(game.interactables.get('camera'), { x: -13, z: 5, yaw: 0 }))), 1.2);
      const photo = await p.game((game) => game.objects.list.find((it) => it.def.made === 'photo')?.id);
      assert(photo, 'there is a photo');
      await p.tap(await p.at(photo), 1);
      assert((await p.held()).includes(photo));
      await p.tap(await p.at('glass-1'), 1.2);
      assert.equal(await p.game((game, id) => game.objects.get(id).slot, photo), 'glass-1.photo');
      await shot(p, 'photo');
      await p.tap(await p.at(photo), 1);
      assert((await p.held()).includes(photo), 'peeled off');
    });
  });
}

console.log(failed.length ? `${failed.length} of ${count} failed` : `phone ok, ${count} checks`);
process.exit(failed.length ? 1 : 0);
