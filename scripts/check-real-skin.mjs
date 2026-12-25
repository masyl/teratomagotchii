#!/usr/bin/env bun
/**
 * The real skin (docs/BODY.md part 8 and part 10, body-skin) in headless Chrome: all three versions, both sides of the skin, the three levels, three tones, a dent and
 * the flush after it, dirt, water, a flashlight that shows what is hidden, made and disposed twice. Every one of them must change the picture as it says.
 *
 *   bun scripts/check-real-skin.mjs            the check, and its pictures: shots/real-skin-*.png
 *   bun scripts/check-real-skin.mjs --bench    what a frame of the skin alone costs here, at 1280 × 800, once and twice as dense
 * Pictures of anything else: scripts/skin-stills.mjs.
 */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';

const bench = process.argv.includes('--bench');
mkdirSync('shots', { recursive: true });
const game = await launch({ view: 'told', withEngine: true, size: [1280, 800] });
const say = (text) => console.log(`ok  ${text}`);
try {
  if (bench) {
    const rows = await game.page.evaluate(async () => (await import('/scripts/lib/skin-shot.js')).benchSkin());
    for (const row of rows) console.log(row);
  } else {
    // Each body, each level, both sides, three tones.
    for (const name of ['slumps', 'rises', 'spreads']) for (const inside of [false, true]) {
      // The finest once: what differs from version to version and from side to side is the same at each level.
      const levels = name === 'slumps' ? ['full', 'light'] : ['light'];
      const told = await game.page.evaluate(async (one) => (await import('/scripts/lib/skin-shot.js')).tonesOf(one), { name, inside, levels });
      for (const { level, tone, middle, bad, error } of told) {
        assert.equal(error, 0, `${name} ${level}: WebGL error ${error}`);
        assert.equal(bad, 0, `${name} ${level} ${tone}: ${bad} pixels without a colour or far too bright`);
        assert(middle[0] > 14 && middle[0] >= middle[2], `${name} ${level} ${tone}: ${middle}`);
      }
      for (const level of levels) {
        const of = (tone) => told.find((one) => one.level === level && one.tone === tone).middle;
        const [pale, dark, pink] = ['#f3dccb', '#4a2c1e', '#e58f98'].map(of);
        const lum = ([r, g, b]) => r + g + b;
        // Inside he is wet and pink whatever his skin is, a little darker in dark skin.
        if (inside) assert(lum(pale) >= lum(dark) && dark[0] > dark[1] * 1.25, JSON.stringify({ pale, dark }));
        else {
          assert(lum(pale) > lum(dark) * 1.6, JSON.stringify({ pale, dark }));
          assert(pink[0] / pink[1] > pale[0] / pale[1], JSON.stringify({ pink, pale }));
        }
      }
    }
    say('three versions, both sides of the skin, one of them at the finest level too, porcelain, ebony and pink: no WebGL error, no broken pixel, each in its own colour');

    const facts = await game.page.evaluate(async () => (await import('/scripts/lib/skin-shot.js')).factsOf());
    assert(facts.dent.pressed > facts.dent.rest * 1.02 || facts.dent.redPressed < facts.dent.redRest, JSON.stringify(facts.dent));
    assert(facts.dent.redAfter > facts.dent.redRest * 1.02, `no flush after a dent: ${JSON.stringify(facts.dent)}`);
    assert(facts.dent.redLater < facts.dent.redAfter, JSON.stringify(facts.dent));
    say(`a dent goes pale, flushes when let go, and forgets it: red to green ${['redRest', 'redPressed', 'redAfter', 'redLater'].map((k) => facts.dent[k].toFixed(3)).join(' → ')}`);
    const { slack, taut } = facts.pull;
    assert(taut.sum > slack.sum * 1.03 && taut.red < slack.red * 0.97 && taut.grain < slack.grain * 0.9, `pulling him is not felt: ${JSON.stringify(facts.pull)}`);
    say(`pulled wide he is lighter (${slack.sum.toFixed(0)} → ${taut.sum.toFixed(0)}), less red (${slack.red.toFixed(3)} → ${taut.red.toFixed(3)}) and smoother (${slack.grain.toFixed(2)} → ${taut.grain.toFixed(2)})`);
    assert(facts.dirt < facts.clean * 0.93, JSON.stringify(facts));
    assert(facts.wetSparks > facts.drySparks * 1.3, JSON.stringify(facts));
    say(`dirt darkens (${facts.clean.toFixed(0)} → ${facts.dirt.toFixed(0)}), water sparkles (${facts.drySparks} → ${facts.wetSparks} bright spots)`);
    assert(facts.torch.dark < facts.torch.plain * 0.9, `the flashlight shows nothing: ${JSON.stringify(facts.torch)}`);
    say(`a flashlight through him: ${facts.torch.dark.toFixed(1)} where a tooth is hidden, ${facts.torch.plain.toFixed(1)} without it`);
    assert(facts.marked.ink < facts.marked.plain * 0.8, JSON.stringify(facts.marked));
    say(`a line of a pen from the recipe is on him (${facts.marked.plain.toFixed(0)} → ${facts.marked.ink.toFixed(0)})`);
    assert.deepEqual(facts.left, { geometries: 0, textures: 0, error: 0 });
    assert.equal(facts.both, 0);
    say('made and disposed twice, and a second one beside the first: nothing left on the card');
    assert(facts.steady < 1.5, `without a change the picture changes by ${facts.steady}`);

    for (const [i, shot] of facts.shots.entries()) writeFileSync(`shots/real-skin-${i + 1}.png`, Buffer.from(shot.split(',')[1], 'base64'));
    console.log(`shots/real-skin-1.png … ${facts.shots.length}: the three by lamp, by day, from behind`);
  }
} finally {
  await game.close();
}
