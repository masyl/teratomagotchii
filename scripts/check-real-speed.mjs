#!/usr/bin/env bun
/**
 * How long the view `real` keeps one waiting (docs/REALROOM.md part 2.2), on a build as the site has it, with nothing kept by the browser: from the address to the first
 * picture, from a press on a place to its picture, and back to the place just left.
 *   bun scripts/check-real-speed.mjs [desk bed …]     --first: each place as the first one too     --parts: what the time went into     --size 1280x800
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { serveSite } from './lib/site.mjs';

const [first, parts] = ['--first', '--parts'].map((one) => process.argv.includes(one));
const at = process.argv.indexOf('--size');
const size = (at > 0 ? process.argv[at + 1] : '1280x800').split('x').map(Number);
const chosen = process.argv.slice(2).filter((one, i) => !one.startsWith('--') && i + 2 !== at + 1);
const ids = chosen.length ? chosen : ['desk', 'bed', 'window', 'floor', 'mirror'];
const site = serveSite();
/** Until its picture is there → ms on the page's clock. */
const there = (h, id) => h.page.evaluate((want) => new Promise((done) => {
  (function look() {
    const now = window.__ttg?.views[0]?.picture;
    if (now?.place === want && now.drawn > 0) done(performance.now());
    else requestAnimationFrame(look);
  })();
}), id);
const told = async (h) => (parts ? `\n      ${JSON.stringify(await h.page.evaluate(() => ({ web: window.__web, ...window.__told, heavy: 0 })))}` : '');
const open = (id) => launch({ url: site.url, view: 'real', query: `fresh=1&scene=${id}`, size, density: 2 });
try {
  if (first) for (const id of ids) {
    const h = await open(id);
    try {
      console.log(`first ${id}: ${((await there(h, id)) / 1000).toFixed(2)} s${await told(h)}`);
    } finally { await h.close(); }
  }
  const h = await open(ids[0]);
  try {
    console.log(`first ${ids[0]}: ${((await there(h, ids[0])) / 1000).toFixed(2)} s${await told(h)}`);
    const go = async (id, word) => {
      await h.page.evaluate(() => new Promise((r) => setTimeout(r, 1500)));
      const from = await h.page.evaluate((to) => { const t = performance.now(); document.querySelector(`[data-ui="real-place-${to}"]`).click(); return t; }, id);
      const ms = (await there(h, id)) - from;
      console.log(`${word} ${id}: ${(ms / 1000).toFixed(2)} s${await told(h)}`);
      return ms;
    };
    for (const id of ids.slice(1)) await go(id, 'to');
    if (ids.length > 1) await go(ids.at(-2), 'back to');
  } finally { await h.close(); }
} finally {
  site.close();
}
