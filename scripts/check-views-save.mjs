#!/usr/bin/env bun
/**
 * One save for every view (docs/VIEWS.md parts 8 and 13.2): the visitor's story played by its parts in one view after another, the page loaded anew between them, each
 * time while a hand holds something. Every view that is built has every part once, with a mouse at 1280 × 800 and with fingers at 390 × 844; after each step the
 * facts are those of the game played alone. → shots/save-*.png
 */
import assert from 'node:assert/strict';
import { VIEWS } from '../src/views/index.js';
import { agrees, drive } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { VISITOR } from './lib/playthrough.mjs';

const built = Object.keys(VIEWS).filter((id) => !VIEWS[id].stub && !VIEWS[id].looks);
/** Where the page is loaded anew: with the wet sponge, the towel, the full spoon, the brush in the hand. */
const CUTS = ['Toma dips the Sponge in the Basin.', 'Toma dries Gotchii.', 'Toma dips the Spoon in the Bowl.', 'Toma takes the Brush.'].map((sentence) => VISITOR.steps.indexOf(sentence) + 1);
const parts = [0, ...CUTS.slice(0, built.length - 1), VISITOR.steps.length];
const held = ({ hands }) => hands.right ?? hands.left;

for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  for (let first = 0; first < built.length; first++) {
    const order = built.map((_, i) => built[(first + i) % built.length]);
    const h = await launch({ view: order[0], query: 'fast=1&fresh=1&story=visitor&mode=right&footsteps=0', size, phone });
    /** The page as the player opens it again, in that view. */
    const open = async (view) => {
      const url = new URL(h.page.url());
      for (const key of ['fresh', 'story']) url.searchParams.delete(key);
      url.searchParams.set('view', view);
      await h.page.goto(url.href);
      await h.page.waitForFunction((id) => window.__ttg?.ready && window.__ttg.ids?.[0] === id, view);
      await h.ttg((ttg) => ttg.ready.then(() => null));
    };
    try {
      const left = [];
      let facts = null;
      for (const [i, view] of order.entries()) {
        if (i) await open(view);
        const state = await drive(h, view, VISITOR, { from: parts[i], to: parts[i + 1], touch: phone });
        if (i < order.length - 1) assert(held(state), `nothing in the hand after "${VISITOR.steps[parts[i + 1] - 1]}"`);
        if (i) await h.shot(`save-${order.join('-')}-${i}-${size[0]}`);
        facts = state.facts;
        left.push(`${view}${held(state) ? ` (${held(state)})` : ''}`);
      }
      // And the last one leaves it to the first.
      await open(order[0]);
      assert.deepEqual(await h.ttg((ttg) => [...ttg.link.state.facts]), facts, 'the end of it');
      await agrees(h, order[0]);
      console.log(`ok  ${size.join('x')} one story, one save: ${left.join(', ')}, ${order[0]}`);
    } finally {
      await h.close();
    }
  }
}
console.log('views save ok');
