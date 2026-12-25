#!/usr/bin/env bun
/**
 * Gotchii at his places in the view `real` (docs/REALROOM.md part 2.1): each place opens where the game has him, he is in the picture, nothing goes wrong; what the
 * game says of the lamp and of a thing that a hand took is seen.
 *   bun scripts/check-real-places.mjs [desk bed …]      --shots: a picture of each at 1280 × 800 and 390 × 844, as the player has it; --turn=180: from another side; MORE='&…' in the environment: more of the address
 *   --pace: the time between two pictures at 1280 × 800 in double density, ms, on this machine as it is now
 */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { PLACES } from '../src/views/real/facts.js';
import { launch } from './lib/harness.mjs';

const [shots, pace] = ['--shots', '--pace'].map((one) => process.argv.includes(one));
const turn = Number(process.argv.find((one) => one.startsWith('--turn='))?.slice(7) ?? 0);
const chosen = process.argv.slice(2).filter((one) => !one.startsWith('--'));
const ids = chosen.length ? chosen : Object.values(PLACES);
mkdirSync('shots', { recursive: true });
const nameOf = (id) => Object.keys(PLACES).find((name) => PLACES[name] === id);
const view = (h) => h.ttg((ttg) => ttg.views[0].picture);
async function ready(h, id) {
  await h.page.waitForFunction((want) => window.__ttg?.views[0]?.picture?.place === want, id, { timeout: 90000 });
  await h.ttg((ttg) => ttg.views[0].settled());
}
/** The middle of the picture in 24 × 24 spots of grey. */
const seen = async (h) => h.page.evaluate(async (one) => {
  const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${one}`)).blob());
  const pen = new OffscreenCanvas(24, 24).getContext('2d');
  pen.drawImage(picture, 0, 0, 24, 24);
  const { data } = pen.getImageData(0, 0, 24, 24);
  return Array.from({ length: 576 }, (_, i) => (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3);
}, (await h.page.screenshot()).toString('base64'));
const mean = (a) => a.reduce((sum, v) => sum + v, 0) / a.length;
const apart = (a, b) => mean(a.map((v, i) => Math.abs(v - b[i])));

if (shots || pace) {
  for (const id of ids) for (const phone of pace ? [false] : [false, true]) {
    const h = await launch({ view: 'real', query: `scene=${id}&${phone ? 'graphics=low' : 'quality=full'}${pace ? '&fresh=1' : '&fresh=1&fast=1'}${process.env.MORE ?? ''}`, size: phone ? [390, 844] : [1280, 800], phone, density: 2 });
    try {
      await ready(h, id);
      if (turn) await h.page.evaluate(async (turn) => {
        window.__ttg.views[0].scene.camera.turn(turn, 0);
        await window.__ttg.views[0].settled();
      }, turn);
      if (shots) await h.shot(`real-place-${id}${turn ? `-turned-${turn}` : ''}${phone ? '-390' : ''}`);
      if (pace) {
        const told = await h.page.evaluate(async () => {
          const many = async (n) => {
            const times = [];
            let last = await new Promise(requestAnimationFrame);
            for (let i = 0; i < n; i++) { const next = await new Promise(requestAnimationFrame); times.push(next - last); last = next; }
            return times.sort((a, b) => a - b)[n >> 1];
          };
          const first = await many(60);
          await many(420);
          return [first, await many(120)];
        });
        const { fine, level } = await view(h);
        console.log(`${id}: ${told[0].toFixed(1)} ms at first, ${told[1].toFixed(1)} ms after a while (${level}, ${fine} of the width)`);
      }
    } finally {
      await h.close();
    }
  }
  process.exit(0);
}

const h = await launch({ view: 'real', query: `fresh=1&fast=1&scene=${ids[0]}`, size: [800, 500] });
try {
  for (const id of ids) {
    if (id !== ids[0]) await h.page.locator(`[data-ui="real-place-${id}"]`).click();
    await ready(h, id);
    const state = await h.ttg((ttg) => ttg.link.state.here);
    assert.equal(state, nameOf(id), 'the game has him there too');
    const now = await view(h);
    const [x, y] = await h.ttg((ttg) => ttg.views[0].where('eye'));
    assert(x > 0.25 && x < 0.75 && y > 0.15 && y < 0.85, `${id}: his eye is at ${x}, ${y}`);
    const lit = await seen(h);
    assert(mean(lit) > 12 && Math.max(...lit) - Math.min(...lit) > 40, `${id}: nothing to be seen (${mean(lit)})`);
    assert.equal(await h.page.locator('[data-ui="real-picture"] canvas').count(), 1);
    // Another of the three, there too.
    await h.page.keyboard.press('2');
    await h.ttg((ttg) => ttg.views[0].settled());
    assert(apart(lit, await seen(h)) > 0.4, `${id}: upright he looks the same`);
    await h.page.keyboard.press('1');
    await h.ttg((ttg) => ttg.views[0].settled());
    // The light of the game.
    await h.ttg((ttg) => ttg.link.control('set', 'Bulb is Off.'));
    await h.ttg((ttg) => ttg.views[0].settled());
    const dark = await seen(h);
    assert(apart(lit, dark) > 1.5, `${id}: the bulb out makes no difference (${apart(lit, dark)})`);
    await h.ttg((ttg) => ttg.link.control('set', 'Bulb is On.'));
    await h.ttg((ttg) => ttg.views[0].settled());
    if (id === 'desk') {
      assert(now.things.find((one) => one.id === 'sponge').seen);
      await h.ttg((ttg) => ttg.link.do('Toma takes Sponge.'));
      await h.ttg((ttg) => ttg.views[0].settled());
      assert(!(await view(h)).things.find((one) => one.id === 'sponge').seen, 'the sponge that a hand holds is not on the desk');
      await h.ttg((ttg) => ttg.link.do('Toma puts Sponge on Desk.'));
    }
    console.log(`ok   ${id}: grey ${mean(lit).toFixed(0)}, without the bulb ${mean(dark).toFixed(0)}; his eye at ${x.toFixed(2)}, ${y.toFixed(2)}`);
  }
} finally {
  await h.close();
}
console.log('check-real-places: ok');
