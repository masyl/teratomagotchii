#!/usr/bin/env bun
/**
 * Where a thing is that was carried off (ARCHITECTURE §11): the place menu names what lies at a place that is not its own, and a line says once
 * that one went home for want of room. Every package real, the game's own places, at 1280x800, 390x844 and a phone held sideways.
 * → shots/whereabouts-*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const ui = (name) => `[data-ui="${name}"]`;
const PLACES = ['desk', 'bed', 'window', 'mirror', 'floor'];

/** In the page: carry `id` from its place to another one and put it down there. */
const install = (game) => {
  window.where = {
    said: [],
    async go(id) {
      const there = game.scenes.goTo(id, { fade: 0 });
      game.time.advance(0.3);
      await there;
    },
    async bring(id, from, to) {
      await where.go(from);
      const it = game.objects.get(id);
      game.controls.setMode(it.grab.hands === 'two' ? 'both' : 'right');
      game.debug.moveTo(id);
      game.time.advance(0.4);
      game.debug.click(id);
      game.time.advance(0.6);
      if (!it.heldBy.length) throw new Error(`${id} was not taken`);
      await where.go(to);
    },
    drop: () => (game.controls.drop('all'), game.time.advance(1), game.controls.holding('left') === null && game.controls.holding('right') === null),
  };
  game.events.on('home', (it) => where.said.push(it));
};

for (const size of [[1280, 800], [390, 844], [844, 390]]) {
  const name = size.join('x');
  const tag = size[0] === 1280 ? '' : `-${name}`;
  const h = await launch({ size, query: 'mode=right&footsteps=0&fresh=1&lang=en' });
  const { page, game: g } = h;
  const ready = async () => {
    await page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(installOverlap);
    await g(install);
  };
  /** What the menu says under each place that has a line; the menu is closed again. */
  const menu = async (shot) => {
    await page.click(ui('place'));
    const lines = {};
    for (const id of PLACES) {
      const node = page.locator(ui(`things-${id}`));
      if (await node.isVisible()) lines[id] = await node.textContent();
    }
    const box = await page.locator(ui('place-menu')).boundingBox();
    assert(box.x >= 0 && box.x + box.width <= size[0] && box.y + box.height <= size[1], `${JSON.stringify(box)}`);
    const wide = await page.locator(ui('place-menu')).evaluate((el) => [el.scrollWidth, el.clientWidth]);
    assert(wide[0] <= wide[1], `nothing runs past the menu: ${wide}`);
    if (shot) await h.shot(`whereabouts-${shot}${tag}`);
    await page.keyboard.press('Escape');
    return lines;
  };
  const line = () => page.locator(ui('went-home'));
  try {
    await g(installOverlap);
    await g(install);
    assert.deepEqual(await menu(), {}, 'everything is at home');

    await g(() => where.bring('rabbit', 'bed', 'desk'));
    assert.deepEqual(await menu(), {}, 'what is in the hand is not looked for');
    assert.equal(await g(() => where.drop()), true);
    assert.deepEqual(await menu(), { desk: 'Also here: Plush rabbit' });
    await g(async () => (await where.bring('sponge', 'desk', 'bed'), where.drop()));
    await g(async () => (await where.bring('bottle', 'bed', 'floor'), where.drop()));
    await g(async () => (await where.bring('flashlight', 'bed', 'floor'), where.drop()));
    const all = { desk: 'Also here: Plush rabbit', bed: 'Also here: Sponge', floor: 'Also here: Hot-water bottle, Flashlight' };
    assert.deepEqual(await menu('menu'), all, 'seen from the rug');
    await g(async (game) => (await where.go('window'), game.i18n.setLang('fr')));
    assert.deepEqual(await menu('menu-fr'), { desk: 'Aussi ici : Lapin en peluche', bed: 'Aussi ici : Éponge', floor: 'Aussi ici : Bouillotte, Lampe de poche' });
    await g(async (game) => (game.i18n.setLang('en'), await game.store.save()));
    await page.reload();
    await ready();
    assert.deepEqual(await menu(), all, 'after a reload');
    // The way there: the button with the name on it.
    await page.click(ui('place'));
    await page.click(ui('place-floor'));
    assert.deepEqual(await g((game) => (game.time.advance(1.2), [game.scenes.current.id, !!game.objects.get('flashlight'), document.activeElement === document.body])), ['floor', true, true]);
    // The player's own reset says nothing: it is what he asked for.
    await g((game) => (game.reset.scene(), game.time.advance(0.5)));
    assert.deepEqual([await menu(), await line().isVisible()], [{ desk: all.desk, bed: all.bed }, false]);
    console.log(`ok  ${name} the place menu names what lies elsewhere`);

    // No room: the desk has no square for it when the player comes back (a stand-in for a smaller screen).
    await g(async (game) => {
      await where.go('floor');
      const real = game.placement.find;
      game.placement.find = (it, at, how) => (it.id === 'rabbit' && game.scenes.current.id === 'desk' ? null : real(it, at, how));
      await where.go('desk');
      game.placement.find = real;
    });
    assert.equal(await line().textContent(), 'No room here. Gone home: Plush rabbit (Bed)');
    assert.deepEqual(await g(() => where.said.map(({ id, to }) => [id, to])), [['rabbit', 'bed']]);
    const over = await page.evaluate((names) => {
      const box = (n) => document.querySelector(`[data-ui="${n}"]`)?.getBoundingClientRect();
      const a = box('went-home');
      const hits = names.filter((n) => { const b = box(n); return b?.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; });
      return [hits, a.left >= 0 && a.right <= innerWidth && a.bottom <= innerHeight];
    }, ['mode-left', 'mode-right', 'mode-both', 'place', 'time', 'vision', 'lang', 'reset', 'turn-left', 'turn-right', 'action']);
    assert.deepEqual(over, [[], true]);
    await h.shot(`whereabouts-home${tag}`);
    await g((game) => (game.closeups.open('radio'), game.time.advance(1)));
    assert.equal(await line().isVisible(), false, 'not over a close-up');
    await g((game) => (game.closeups.close(), game.time.advance(1)));
    assert.equal(await line().isVisible(), true);
    await g((game) => game.time.advance(5));
    assert.equal(await line().isVisible(), false, 'it goes away');
    await g(async () => (await where.go('bed'), await where.go('desk')));
    assert.deepEqual([await line().isVisible(), await menu()], [false, { bed: all.bed }], 'said once');
    assert.equal(await g(async (game) => (await where.go('bed'), !!game.objects.get('rabbit'))), true);
    console.log(`ok  ${name} a line says that it went home, once`);

    // For real: a desk full of things on a large screen, then the game on this one.
    await page.setViewportSize({ width: 1280, height: 800 });
    await g((game) => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))).then(() => (game.reset.scene(), game.time.advance(1))));
    const left = await g(async () => {
      const out = [];
      for (const [id, from] of [['pillow', 'bed'], ['bottle', 'bed'], ['musicbox', 'bed'], ['paper', 'floor'], ['controller', 'floor'], ['magnifier', 'window'], ['camera', 'mirror']]) {
        await where.bring(id, from, 'desk');
        if (where.drop()) out.push(id);
      }
      return out;
    });
    assert.equal(left.length, 7, `${left}`);
    await g((game) => game.store.save());
    await page.setViewportSize({ width: size[0], height: size[1] });
    await page.reload();
    await ready();
    await g((game) => (game.i18n.setLang('fr'), game.time.advance(0.5)));
    const s = await g((game) => ({ here: game.objects.away().filter(({ at }) => at === 'desk').map(({ id }) => id), faults: solid.faults() }));
    const text = await line().isVisible() ? await line().textContent() : '';
    const gone = left.filter((id) => !s.here.includes(id));
    assert.deepEqual(s.faults, []);
    for (const id of gone) assert(text.includes(await g((game, id) => game.i18n.t(`object.${id}`), id)), `${id}: ${text}`);
    for (const id of s.here) assert(!text.includes(await g((game, id) => game.i18n.t(`object.${id}`), id)), `${id} is here: ${text}`);
    if (size[0] === 390) assert(gone.length > 0, 'the desk of a phone has room for all of it');
    await h.shot(`whereabouts-many${tag}`);
    await menu('menu-many');
    console.log(`ok  ${name} a full desk on a smaller screen`, JSON.stringify({ gone, text }));
  } catch (err) {
    h.errors.push(err.stack);
  } finally {
    await h.close();
  }
}
console.log('whereabouts ok');
