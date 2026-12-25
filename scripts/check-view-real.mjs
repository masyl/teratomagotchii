#!/usr/bin/env bun
/**
 * The view `real` (docs/BODY.md part 7): Gotchii as he would look, alone on the simple desk (at his places: check-real-places.mjs). Without a page: its words, how it finds what the machine can draw, that the
 * camera never stands in him. Then with a real mouse, keys and fingers, at 1280 × 800 and 390 × 844.
 *   bun scripts/check-view-real.mjs            the checks
 *   bun scripts/check-view-real.mjs --bench    how long a picture takes at 1280 × 800 in double density, whole and close, on this machine as it is now
 */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { FIRST, SHAPES } from '../src/body/first/index.js';
import { createBody } from '../src/body/index.js';
import { visible } from '../src/game/read.js';
import { createCamera } from '../src/views/real/camera.js';
import { createIdle } from '../src/views/real/idle.js';
import { LIGHTS } from '../src/views/real/lights.js';
import { FINE, createPace } from '../src/views/real/pace.js';
import { STRINGS } from '../src/views/real/strings.js';
import { launch } from './lib/harness.mjs';
import { serveSite } from './lib/site.mjs';

mkdirSync('shots', { recursive: true });
let count = 0;
async function check(name, fn) {
  const more = await fn();
  count++;
  console.log(`ok   ${name}${more ? `  (${more})` : ''}`);
}
const FIRSTS = Object.keys(FIRST);
/** Until the picture is there and stands still. */
async function ready(h) {
  await h.page.waitForFunction(() => window.__ttg.views[0]?.picture, null, { timeout: 60000 });
  await h.ttg((ttg) => ttg.views[0].settled());
}
const now = (h) => h.ttg((ttg) => ttg.views[0].picture);
const settled = (h) => h.ttg((ttg) => ttg.views[0].settled());
const ui = (h, name) => h.page.locator(`[data-ui="${name}"]`);
const kept = (h) => h.page.evaluate(() => JSON.parse(localStorage.getItem('ttg:real') ?? '{}'));
const named = (h) => ui(h, 'real-picture').getAttribute('aria-label');
/** How the picture is, in 48 × 30 patches: 0 … 255 each of red, green, blue. */
const look = (page, bytes) => page.evaluate(async (one) => {
  const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${one}`)).blob());
  const sheet = new OffscreenCanvas(48, 30);
  const pen = sheet.getContext('2d');
  pen.drawImage(picture, 0, 0, 48, 30);
  return [...pen.getImageData(0, 0, 48, 30).data].filter((_, i) => i % 4 < 3);
}, bytes.toString('base64'));
const seen = async (h, clip) => look(h.page, await h.page.screenshot(clip && { clip }));
const apart = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
const bright = (a) => a.reduce((sum, v) => sum + v, 0) / a.length;

if (process.argv.includes('--bench')) {
  for (const level of ['full', 'middle', null]) {
    const h = await launch({ view: 'real', query: `fresh=1${level ? `&quality=${level}` : ''}&light=lamp`, density: 2 });
    try {
      await ready(h);
      const rate = async () => h.page.evaluate(async () => {
        const times = [];
        let last = await new Promise(requestAnimationFrame);
        for (let i = 0; i < 180; i++) {
          const next = await new Promise(requestAnimationFrame);
          times.push(next - last);
          last = next;
        }
        return times.sort((a, b) => a - b)[90].toFixed(1);
      });
      if (!level) await new Promise((r) => setTimeout(r, 6000));
      const whole = [await rate(), (await now(h)).fine, (await now(h)).level];
      await h.page.mouse.move(420, 330);
      for (let i = 0; i < 40; i++) await h.page.mouse.wheel(0, -60);
      if (!level) await new Promise((r) => setTimeout(r, 6000));
      console.log(`${level ?? 'by itself'}: ${whole[0]} ms between two pictures, whole (${whole[2]}, ${whole[1]} of its size); ${await rate()} ms from ${(await now(h)).away.toFixed(2)} (${(await now(h)).level}, ${(await now(h)).fine})`);
    } finally {
      await h.close();
    }
  }
  process.exit(0);
}

// ─── Without a page ───

await check('its words: the same in both languages, none empty, and none says what Toma looks like', () => {
  assert.deepEqual(Object.keys(STRINGS.en), Object.keys(STRINGS.fr));
  for (const lang of ['en', 'fr']) for (const [key, text] of Object.entries(STRINGS[lang])) {
    assert(text.trim(), key);
    assert(!/toma/i.test(text), `${key}: ${text}`);
  }
  for (const id of Object.keys(SHAPES)) assert(STRINGS.en[`real.first.${id}`] && STRINGS.en[`real.name.${id}`], id);
  for (const id of Object.keys(LIGHTS)) assert(STRINGS.en[`real.light.${id}`] && STRINGS.en[`real.name.${id}`], id);
});
await check('its pace: less of the picture when it is late, more again when there is room, and a simpler one only at the end', () => {
  const run = (pace, ms, frames, away = 1) => { for (let i = 0; i < frames; i++) pace.frame(ms, away); };
  const slow = createPace(['full', 'middle', 'light']);
  run(slow, 26, 40);
  assert.equal(slow.fine, 1, 'the first forty say nothing: the page is still busy');
  run(slow, 26, 32);
  assert.equal(slow.fine, FINE[1], 'one step');
  assert.equal(slow.level, 'full');
  run(slow, 26, 600);
  assert.equal(slow.level, 'light', 'everything there is, one after the other');
  run(slow, 70, 800);
  assert.equal(slow.isPoor, true);
  const good = createPace(['full', 'middle']);
  run(good, 45, 72);
  assert(good.fine < FINE[1], 'far too slow: two steps at once');
  run(good, 16.7, 2000);
  assert.equal(good.fine, 1, 'back up');
  assert.equal(good.level, 'full');
  // A machine that can do the second step and not the first: it does not go up and down all the time.
  const edge = createPace(['full']);
  let changes = 0;
  for (let i = 0; i < 60 * 60 * 3; i++) if (edge.frame(edge.fine === 1 ? 23 : 16.7)) changes++;
  assert(changes < 16, `${changes} changes in three minutes`);
  // Made simpler while the machine had other things to do: the level comes back by itself, first with fewer spots.
  const back = createPace(['full', 'middle', 'light']);
  run(back, 70, 800);
  assert.equal(back.level, 'light');
  run(back, 16.7, 60 * 60);
  assert.deepEqual([back.level, back.fine], ['full', 1], 'a minute later everything is there again');
  // A machine that can do `middle` and not `full`: tried less and less often.
  const between = createPace(['full', 'middle']);
  let levels = 0;
  for (let i = 0, was = between.level; i < 60 * 60 * 10; i++) {
    between.frame(between.level === 'full' ? 30 : 16.7);
    if (between.level !== was) levels++, was = between.level;
  }
  assert(levels > 1 && levels < 9, `${levels} changes of level in ten minutes`);
  // Not while he is turned.
  const turned = createPace(['full', 'middle'], 1);
  for (let i = 0; i < 6000; i++) turned.frame(16.7, 1, false);
  assert.equal(turned.level, 'middle');
  const fast = createPace(['full']);
  run(fast, 8.3, 600);
  assert.equal(fast.fine, 1);
  // A page that was away is not a slow one.
  for (let i = 0; i < 200; i++) fast.frame(i % 5 ? 16 : 3000);
  assert.equal(fast.fine, 1);
  return `${changes} changes in three minutes on the edge, ${levels} of the level in ten`;
});
await check('the camera: all the way round, 3° to 85°, and close to every side of all four it never stands in him', () => {
  let nearest = Infinity;
  for (const first of Object.keys(SHAPES)) {
    const body = createBody(SHAPES[first]);
    const at = { turn: 0, rise: 12, away: 1, spot: null };
    const camera = createCamera({ at, ground: (from, way) => body.hit(from, way) });
    camera.home(first, true);
    camera.near(0.1);
    for (let i = 0; i < 40; i++) camera.step(1 / 60);
    for (let i = 0; i < 48; i++) {
      camera.turn(15, i % 16 < 8 ? 9 : -9);
      for (let k = 0; k < 40; k++) camera.step(1 / 60);
      assert(at.rise >= 3 && at.rise <= 85, `${at.rise}°`);
      const [t, r] = [at.turn, at.rise].map((v) => (v * Math.PI) / 180);
      const side = [Math.sin(t) * Math.cos(r), Math.sin(r), Math.cos(t) * Math.cos(r)];
      // About as near as the stage goes, from the spot that it looks at.
      const eye = at.spot.map((v, a) => v + side[a] * 3.4);
      const { depth } = body.where(eye);
      nearest = Math.min(nearest, -depth);
      assert(depth < 0, `${first}, ${at.turn}°, ${at.rise}°: ${depth} % in him`);
    }
    camera.home(first);
    for (let i = 0; i < 90; i++) camera.step(1 / 60);
    assert(Math.abs(at.away - 1) < 0.01);
  }
  return `the nearest ${nearest.toFixed(0)} % of his size out of him`;
});
await check('by himself: he sags by less than a twentieth, and looks at the pointer now and then, never always', () => {
  const idle = createIdle(1107);
  let [looks, least, frames] = [0, 1, 60 * 240];
  for (let i = 0; i < frames; i++) {
    const { squeeze, gaze } = idle.step(1 / 60, { pointer: [40, 5] });
    least = Math.min(least, squeeze.tall);
    assert(Math.abs(gaze[0]) <= 24);
    if (gaze[0]) looks++;
  }
  assert(least < 0.995 && least > 0.95, `${least}`);
  assert(looks > frames * 0.1 && looks < frames * 0.7, `${looks / frames}`);
  for (let i = 0; i < 600; i++) assert.deepEqual(idle.step(1 / 60, { pointer: [40, 5], asleep: true }).gaze, [0, 0]);
  return `${Math.round((looks / frames) * 100)} % of the time`;
});

// ─── With a mouse and keys ───
{
  const h = await launch({ view: 'real', query: 'fresh=1&fast=1&quality=middle&light=lamp' });
  const { page } = h;
  const middle = [640, 330];
  try {
    await ready(h);
    await check('he is there, in lamplight, the first of the three; the game as it is is in its words, and it says where he is cared for', async () => {
      assert.deepEqual([(await now(h)).first, (await now(h)).light, (await now(h)).inside], ['slumps', 'lamp', false]);
      const state = await h.ttg((ttg) => ttg.link.state);
      assert.deepEqual(await h.ttg((ttg) => ttg.views[0].shown()), visible(state));
      assert.match(await named(h), /^Gotchii on the desk, slumped, in lamplight, seen from the front: .*half-open eye/);
      assert.match(await ui(h, 'real-note').textContent(), /cared for in the other views/);
      const patches = await seen(h, { x: 340, y: 160, width: 600, height: 440 });
      assert(bright(patches) > 40, `too dark: ${bright(patches)}`);
      const [r, , b] = [0, 1, 2].map((c) => patches.filter((_, i) => i % 3 === c).reduce((sum, v) => sum + v, 0));
      assert(r > b * 1.25, 'warm, like skin in lamplight');
      assert.equal(await h.ttg((ttg) => ttg.views[0].plan('Toma washes Gotchii.')), null, 'it does nothing in the game');
    });
    await check('a drag goes round him, and the keys; what is seen from there is said anew', async () => {
      const before = await now(h);
      const was = await seen(h);
      await page.mouse.move(...middle);
      await page.mouse.down();
      await page.mouse.move(middle[0] - 150, middle[1] + 40, { steps: 6 });
      await page.mouse.up();
      await settled(h);
      const after = await now(h);
      assert(after.turn > before.turn + 20 && after.rise > before.rise + 4, JSON.stringify(after));
      assert(apart(was, await seen(h)) > 2);
      for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
      await settled(h);
      assert((await now(h)).turn > after.turn + 60);
      const heard = await ui(h, 'real-heard').textContent();
      assert.match(heard, /seen from the (right|back)/);
      assert.equal(heard, await named(h));
      for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowDown');
      await settled(h);
      assert.equal((await now(h)).rise, 3, 'not under the desk');
      await page.keyboard.press('0');
      await settled(h);
      assert(Math.abs(((((await now(h)).turn - before.turn) % 360) + 360) % 360) < 0.5);
    });
    await check('the wheel comes closer to what is under the pointer, + and − too, and two taps go back', async () => {
      const where = (id) => h.ttg((ttg, one) => ttg.views[0].where(one), id);
      const eye = await where('eye');
      await page.mouse.move(eye[0] * 1280, eye[1] * 800);
      for (let i = 0; i < 60; i++) await page.mouse.wheel(0, -60);
      await settled(h);
      const near = await now(h);
      assert.equal(near.away, 0.12);
      const [x, y] = await where('eye');
      assert(Math.abs(x - 0.5) < 0.2 && Math.abs(y - 0.5) < 0.25, `the eye is at ${x}, ${y}`);
      await h.shot('view-real-near');
      await page.mouse.dblclick(...middle);
      await settled(h);
      assert.equal((await now(h)).away, 1);
      await page.keyboard.press('+');
      await page.keyboard.press('+');
      await settled(h);
      const closer = (await now(h)).away;
      assert(closer < 0.9);
      await page.keyboard.press('-');
      await settled(h);
      assert((await now(h)).away > closer);
      await page.keyboard.press('0');
      await settled(h);
    });
    await check('a finger that lies still presses into him, and he comes back', async () => {
      const box = { x: 500, y: 330, width: 200, height: 160 };
      const before = await seen(h, box);
      await page.mouse.move(600, 420);
      await page.mouse.down();
      await new Promise((r) => setTimeout(r, 1200));
      const pressed = apart(before, await seen(h, box));
      await page.mouse.up();
      assert(pressed > 1.5, `nothing gave way: ${pressed}`);
      await settled(h);
      await new Promise((r) => setTimeout(r, 9000));
      await settled(h);
      const left = apart(before, await seen(h, box));
      assert(left < pressed * 0.45, `${left} of ${pressed} is left`);
      return `${pressed.toFixed(1)}, then ${left.toFixed(1)}`;
    });
    await check('only the chosen one is seen: the others are behind "Other shapes", which Esc, its button and a choice close', async () => {
      const list = ui(h, 'real-shapes');
      const pressed = () => page.locator('[data-ui="real-shapes"] .row [aria-pressed="true"]').textContent();
      assert.deepEqual([await list.isVisible(), await page.locator('[data-ui="real-set"] button').count()], [false, 3], 'one button, the light, and the folder of tattoos');
      await ui(h, 'real-shapes-open').click();
      assert.deepEqual(await page.locator('[data-ui="real-shapes"] .row button').allTextContents(), ['Slumped', 'Round', 'Upright', 'Spread out']);
      assert.equal(await pressed(), 'Slumped');
      await h.shot('view-real-shapes');
      await page.keyboard.press('Escape');
      assert.equal(await list.isVisible(), false);
      // With the keys alone: into the menu, a number in it, and out.
      await ui(h, 'real-shapes-open').focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.activeElement.dataset.ui === 'real-slumps', null, { timeout: 5000 });
      await page.keyboard.press('3');
      await settled(h);
      assert.deepEqual([await list.isVisible(), (await now(h)).first], [false, 'spreads']);
      assert.match(await ui(h, 'real-shapes-open').getAttribute('aria-label'), /^Other shapes.*Spread out/);
      await page.evaluate(() => document.activeElement.blur());
      await ui(h, 'real-shapes-open').click();
      await ui(h, 'real-shapes-close').click();
      assert.equal(await list.isVisible(), false);
    });
    await check('the menu and the keys 1, 2, 3 change which one he is; the light goes round lamp, day, from behind; no control keeps the keys', async () => {
      const looks = [];
      for (const [i, first] of FIRSTS.entries()) {
        if (i === 1) await page.keyboard.press('2');
        else {
          await ui(h, 'real-shapes-open').click();
          await ui(h, `real-${first}`).click();
        }
        await settled(h);
        assert.equal((await now(h)).first, first);
        assert.equal(await ui(h, `real-${first}`).getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('[data-ui="real-shapes"] [aria-pressed="true"]').count(), 1);
        looks.push(await seen(h));
      }
      assert(apart(looks[0], looks[1]) > 4 && apart(looks[1], looks[2]) > 4 && apart(looks[0], looks[2]) > 4);
      const lights = [await seen(h)];
      await ui(h, 'real-light').click();
      await settled(h);
      assert.equal((await now(h)).light, 'day');
      assert.match(await named(h), /in daylight/);
      lights.push(await seen(h));
      await page.keyboard.press('k');
      await settled(h);
      assert.equal((await now(h)).light, 'behind');
      lights.push(await seen(h));
      assert(apart(lights[0], lights[1]) > 5 && apart(lights[1], lights[2]) > 5);
      assert.equal(await page.evaluate(() => document.activeElement === document.body), true);
      assert.deepEqual(await kept(h), { shape: 'spreads', seen: 'behind' });
      assert.equal(await page.locator('canvas').count(), 1);
    });
    await check('the page: L the language, V the way Toma sees, O the menu, the skin from the settings', async () => {
      await page.keyboard.press('l');
      assert.equal(await ui(h, 'real-slumps').textContent(), 'Affalé');
      assert.match(await named(h), /^Gotchii sur le bureau, étalé, la lumière derrière lui, vu de face :/);
      const word = await page.evaluate(() => document.documentElement.lang);
      assert.equal(word, 'fr');
      await page.keyboard.press('l');
      // By way of the room, which is not waited for.
      await page.keyboard.press('k');
      await page.keyboard.press('k');
      await settled(h);
      const toma = await seen(h);
      await page.keyboard.press('v');
      await settled(h);
      const full = await seen(h);
      const vivid = (a) => a.reduce((sum, v, i) => (i % 3 ? sum : sum + v - a[i + 2]), 0);
      assert(vivid(full) > vivid(toma) * 1.04, 'full colour has more colour');
      await h.ttg((ttg) => ttg.page.set('skin', 'ebony'));
      await settled(h);
      const box = { x: 440, y: 260, width: 380, height: 240 };
      const dark = bright(await seen(h, box));
      await h.ttg((ttg) => ttg.page.set('skin', 'porcelain'));
      await settled(h);
      const pale = bright(await seen(h, box));
      assert(pale > dark * 1.6, `${pale} ${dark}`);
      await page.keyboard.press('o');
      assert.equal(await ui(h, 'page-menu-list').isVisible(), true);
      assert.equal(await page.locator('[data-menu="show-told"]').isVisible(), true);
      await page.keyboard.press('Escape');
    });
    await check('kept over a reload; the address goes before it and is not kept', async () => {
      await page.evaluate(() => history.replaceState(null, '', '?view=real&fast=1&quality=middle&paused=1'));
      await page.reload();
      await h.ready();
      await ready(h);
      assert.deepEqual([(await now(h)).first, (await now(h)).light], ['spreads', 'lamp']);
      await page.evaluate(() => history.replaceState(null, '', '?view=real&fast=1&quality=light&paused=1&first=rises&light=day'));
      await page.reload();
      await h.ready();
      await ready(h);
      assert.deepEqual([(await now(h)).first, (await now(h)).light, (await now(h)).level], ['rises', 'day', 'light']);
      assert.deepEqual(await kept(h), { shape: 'spreads', seen: 'lamp' });
      // `first` was kept while the three were there to be tried: it is no choice.
      await page.evaluate(() => {
        localStorage.setItem('ttg:real', JSON.stringify({ first: 'rises', seen: 'lamp' }));
        history.replaceState(null, '', '?view=real&fast=1&quality=light&paused=1');
      });
      await page.reload();
      await h.ready();
      await ready(h);
      assert.equal((await now(h)).first, 'slumps');
    });
    await check('the round one, as in the pixel 3D: by the address, by the key 4, kept over a reload; both eyes wide open and nothing else on him than hair and a mouth', async () => {
      const open = async (more) => {
        await page.evaluate((one) => history.replaceState(null, '', `?view=real&fast=1&quality=middle&paused=1${one}`), more);
        await page.reload();
        await h.ready();
        await ready(h);
      };
      await open('&first=round');
      assert.equal((await now(h)).first, 'round');
      await open('');
      assert.equal((await now(h)).first, 'slumps', 'the address is not kept');
      await page.keyboard.press('4');
      await settled(h);
      assert.match(await named(h), /^Gotchii on the desk, round, in lamplight, seen from the front: big round eyes, a small open mouth with one tooth, hair$/);
      await h.shot('view-real-round');
      await open('');
      assert.deepEqual([(await now(h)).first, (await kept(h)).shape], ['round', 'round']);
    });
    await check('the radio of the desk plays on here as in the other views, and he adds nothing to it', async () => {
      assert.equal((await h.ttg((ttg) => ttg.radio.state())).isLoaded, false, 'off, so not loaded');
      await h.ttg((ttg) => ttg.link.do('Toma pokes Radio.'));
      await page.mouse.click(...middle);
      await page.waitForFunction(() => window.__ttg.radio.state().peak > 0.002, null, { timeout: 30000 });
      await h.ttg((ttg) => ttg.link.do('Toma pokes Radio.'));
    });
    await check('when the card is lost it says so, and shows him again when asked', async () => {
      await page.evaluate(() => document.querySelector('[data-ui="real-picture"] canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await ui(h, 'real-again').waitFor({ state: 'visible' });
      assert.match(await ui(h, 'real-words').textContent(), /picture was lost/);
      await ui(h, 'real-again').click();
      await ready(h);
      assert.equal(await ui(h, 'real-again').isVisible(), false);
      assert.equal(await page.locator('[data-ui="real-picture"] canvas').count(), 1);
    });
  } finally {
    await h.close();
  }
}

// ─── The game beside it ───
{
  const h = await launch({ view: 'told,real', query: 'fresh=1&quality=middle&light=lamp' });
  const { page } = h;
  const [told, real] = ['told', 'real'].map((id) => page.frameLocator(`.panes iframe[data-view="${id}"]`));
  const picture = real.locator('[data-ui="real-picture"]');
  const inReal = (fn, arg) => page.evaluate(({ source, arg: given }) => (0, eval)(`(${source})`)(window.__ttg.views[1], given), { source: String(fn), arg });
  const say = async (sentence) => {
    await told.locator(`[data-do="${sentence}"]`).first().click();
    await page.evaluate(() => window.__ttg.views[0].settled());
    await inReal((view) => view.settled());
  };
  try {
    await page.waitForFunction(() => window.__ttg.views[1]?.picture, null, { timeout: 60000 });
    await inReal((view) => view.settled());
    await check('beside the text: what is done there is seen here, down to inside out and back', async () => {
      const box = await picture.boundingBox();
      const clip = { x: box.x + box.width * 0.2, y: box.y + box.height * 0.3, width: box.width * 0.6, height: box.height * 0.4 };
      const same = async () => assert.deepEqual(await inReal((view) => view.shown()), visible(await h.ttg((ttg) => ttg.link.state)));
      const dirty = await seen(h, clip);
      await say('Toma takes Sponge.');
      await say('Toma dips Sponge in Basin.');
      for (let i = 0; i < 3; i++) await say('Toma washes Gotchii.');
      await same();
      const wet = await seen(h, clip);
      assert(apart(dirty, wet) > 1.5, `washed: ${apart(dirty, wet)}`);
      await h.shot('view-real-washed');
      await say('Toma puts Sponge on Desk.');
      await say('Toma flips Gotchii.');
      await same();
      assert.equal((await inReal((view) => view.picture)).inside, true);
      assert.match(await picture.getAttribute('aria-label'), /inside out/);
      assert(apart(wet, await seen(h, clip)) > 4);
      await h.shot('view-real-inside');
      await say('Toma flips Gotchii.');
      assert.equal((await inReal((view) => view.picture)).inside, false);
      assert.equal(await picture.getAttribute('data-inside'), 'false');
    });
    await check('while the other view is played in, it draws eight pictures a second at most', async () => {
      await told.locator('body').click({ position: { x: 5, y: 5 } });
      const from = (await inReal((view) => view.picture)).drawn;
      await new Promise((r) => setTimeout(r, 2500));
      const drawn = (await inReal((view) => view.picture)).drawn - from;
      assert(drawn >= 4 && drawn <= 21, `${drawn} in two and a half seconds`);
      await picture.click({ position: { x: 20, y: 200 } });
      const again = (await inReal((view) => view.picture)).drawn;
      await new Promise((r) => setTimeout(r, 2500));
      const more = (await inReal((view) => view.picture)).drawn - again;
      assert(more > drawn, `${more} with the keys, ${drawn} without`);
      return `${drawn} in 2.5 s, ${more} when it has the keys`;
    });
  } finally {
    await h.close();
  }
}

// ─── Not shown, not loaded; not possible, said ───
{
  const h = await launch({ view: 'told', query: 'fresh=1&fast=1' });
  try {
    await check('another view loads nothing of it, nor three.js; its name is in the menu, and it goes away whole', async () => {
      const loaded = await h.page.evaluate(() => performance.getEntriesByType('resource').map(({ name }) => name).filter((name) => /\/views\/real\/|three/.test(name)));
      assert.deepEqual(loaded, []);
      await h.page.keyboard.press('o');
      const entry = h.page.locator('[data-menu="show-real"]');
      assert.equal(await entry.textContent(), '3D realism');
      await entry.click();
      await h.page.waitForFunction(() => window.__ttg?.ids?.[0] === 'real' && window.__ttg.views[0]?.picture, null, { timeout: 60000 });
      await h.ttg((ttg) => ttg.views[0].unmount());
      assert.equal(await h.page.locator('canvas, [data-ui="real-picture"]').count(), 0);
    });
  } finally {
    await h.close();
  }
}
{
  const h = await launch({ view: 'told', query: 'fresh=1&fast=1' });
  try {
    await check('without WebGL 2 it says so in words, and the other views are in reach', async () => {
      await h.page.addInitScript(() => {
        const own = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...more) {
          return kind === 'webgl2' ? null : own.call(this, kind, ...more);
        };
      });
      await h.page.evaluate(() => history.replaceState(null, '', '?view=real&fast=1&paused=1'));
      await h.page.reload();
      await h.ready();
      await h.ttg((ttg) => ttg.views[0].settled());
      assert.match(await ui(h, 'real-words').textContent(), /needs WebGL 2/);
      assert.equal(await ui(h, 'real-set').isVisible(), false, 'nothing to choose');
      const loaded = await h.page.evaluate(() => performance.getEntriesByType('resource').map(({ name }) => name).filter((name) => /node_modules\/three/.test(name)));
      assert.deepEqual(loaded, []);
      await h.shot('view-real-none');
      await ui(h, 'page-menu-open').click();
      assert.equal(await h.page.locator('[data-menu="show-3d"]').isVisible(), true);
      assert.deepEqual(await h.ttg((ttg) => ttg.views[0].shown()), visible(await h.ttg((ttg) => ttg.link.state)));
    });
  } finally {
    await h.close();
  }
}

// ─── With fingers ───
{
  const h = await launch({ view: 'real', query: 'fresh=1&fast=1&lang=fr&light=lamp', size: [390, 844], phone: true, density: 2 });
  const { page } = h;
  try {
    await ready(h);
    await check('on a phone: the light level, every control in reach and apart, one finger turns, two come closer, two taps go back', async () => {
      assert.equal((await now(h)).level, 'light');
      const boxes = [];
      for (const name of ['real-shapes-open', 'real-light', 'page-menu-open']) {
        const box = await ui(h, name).boundingBox();
        assert(box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 844 && box.height >= 36 && box.width >= 36, `${name} ${JSON.stringify(box)}`);
        for (const other of boxes) assert(box.x >= other.x + other.width - 1 || other.x >= box.x + box.width - 1 || box.y >= other.y + other.height || other.y >= box.y + box.height, `${name} lies over another`);
        boxes.push(box);
      }
      await ui(h, 'real-shapes-open').tap();
      for (const name of ['real-slumps', 'real-round', 'real-rises', 'real-spreads', 'real-shapes-close']) {
        const box = await ui(h, name).boundingBox();
        assert(box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= boxes[0].y && box.height >= 44 && box.width >= 44, `${name} ${JSON.stringify(box)}`);
      }
      await h.shot('view-real-shapes-390');
      await ui(h, 'real-rises').tap();
      assert.equal(await ui(h, 'real-shapes').isVisible(), false);
      await settled(h);
      assert.equal((await now(h)).first, 'rises');
      const cdp = await page.context().newCDPSession(page);
      const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
      const before = await now(h);
      await touch('touchStart', [[200, 420]]);
      for (let i = 1; i <= 6; i++) await touch('touchMove', [[200 - i * 12, 420]]);
      await touch('touchEnd', []);
      await settled(h);
      assert((await now(h)).turn > before.turn + 8);
      await touch('touchStart', [[180, 420], [210, 420]]);
      for (let i = 1; i <= 8; i++) await touch('touchMove', [[180 - i * 8, 420], [210 + i * 8, 420]]);
      await touch('touchEnd', []);
      await settled(h);
      assert((await now(h)).away < 0.35, JSON.stringify(await now(h)));
      await h.shot('view-real-near-390');
      await page.touchscreen.tap(195, 420);
      await page.touchscreen.tap(195, 420);
      await settled(h);
      assert.equal((await now(h)).away, 1);
      assert.equal(await page.evaluate(() => [scrollX, scrollY, document.documentElement.scrollWidth <= innerWidth].join()), '0,0,true');
    });
  } finally {
    await h.close();
  }
}

// ─── A build, as the site serves it ───
const site = serveSite();
try {
  const h = await launch({ view: 'real', query: 'fresh=1&fast=1&quality=middle&first=rises', url: site.url });
  try {
    await check('a build: he is made in a worker there too', async () => {
      await ready(h);
      assert.equal((await now(h)).first, 'rises');
      const loaded = await h.page.evaluate(() => performance.getEntriesByType('resource').map(({ name }) => name));
      assert(loaded.some((name) => /weaver-[^/]*\.js$/.test(name)), loaded.join(' '));
      assert(bright(await seen(h, { x: 440, y: 200, width: 400, height: 360 })) > 40);
      const size = await h.page.evaluate(() => performance.getEntriesByType('resource').filter(({ name }) => /\.js$/.test(name)).reduce((sum, one) => sum + one.decodedBodySize, 0));
      return `${Math.round(size / 1024)} kB of scripts`;
    });
  } finally {
    await h.close();
  }
} finally {
  site.close();
}
console.log(`check-view-real ok, ${count} checks`);
