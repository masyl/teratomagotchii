#!/usr/bin/env bun
/**
 * Pictures of the view `real` as the page shows it, to be looked at: each of the three whole and close, at 1280 × 800 and on a phone, and the three side by side
 * (docs/BODY.md part 9). He is washed, dried and brushed first, by sentences; --as-he-is: not.
 *   bun scripts/real-stills.mjs [slumps rises spreads round three] [--light lamp|day|behind] [--skin ebony] [--vision full] [--phone | --desk] [--name word] [--do "sentence;sentence"] [--away 0.12] [--at eye]
 * → shots/real-<version>[-close][-390][-<word>].png, shots/real-three[-<word>].png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';

const flags = {};
const names = [];
const args = process.argv.slice(2);
while (args.length) {
  const one = args.shift();
  if (!one.startsWith('--')) names.push(one);
  else flags[one.slice(2)] = ['phone', 'desk', 'as-he-is'].includes(one.slice(2)) ? true : args.shift();
}
const FIRSTS = ['slumps', 'rises', 'spreads', 'round'];
const wanted = names.length ? names : ['slumps', 'rises', 'spreads', 'three'];
const CLEAN = ['Toma takes Sponge.', 'Toma dips Sponge in Basin.', ...Array(5).fill('Toma washes Gotchii.'), 'Toma puts Sponge on Desk.', 'Toma takes Towel.', ...Array(5).fill('Toma dries Gotchii.'), 'Toma puts Towel on Desk.', 'Toma takes Brush.', ...Array(6).fill('Toma brushes Gotchii.'), 'Toma puts Brush on Desk.'];
const said = flags.do ? flags.do.split(';').map((one) => one.trim()) : flags['as-he-is'] ? [] : CLEAN;
const word = flags.name ? `-${flags.name}` : '';
const more = ['light', 'skin', 'vision'].filter((key) => flags[key]).map((key) => `&${key}=${flags[key]}`).join('');

mkdirSync('shots', { recursive: true });
/** Every picture for `--three` is of the same height, cut out of the middle. */
const cut = [];
for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  if ((phone && flags.desk) || (!phone && flags.phone)) continue;
  for (const first of FIRSTS) {
    const isAsked = wanted.includes(first);
    if (!isAsked && (phone || first === 'round' || !wanted.includes('three'))) continue;
    const h = await launch({ view: 'real', query: `fresh=1&first=${first}${phone ? '&graphics=low' : '&quality=full'}${more}`, size, phone, density: 2 });
    try {
      await h.page.waitForFunction(() => window.__ttg.views[0]?.picture, null, { timeout: 60000 });
      const settled = () => h.ttg((ttg) => ttg.views[0].settled());
      const answers = await h.page.evaluate(async (all) => {
        const out = [];
        for (const one of all) out.push([one, await window.__ttg.link.do(one)]);
        return out.filter(([, turn]) => !turn.ok).map(([one, turn]) => `${one} ${turn.code}`);
      }, said);
      if (flags.do && answers.length) console.log(answers.join('\n'));
      await settled();
      await new Promise((r) => setTimeout(r, 1300));
      const file = `real-${first}${phone ? '-390' : ''}${word}`;
      if (isAsked) console.log(await h.shot(file));
      if (!phone && first !== 'round' && wanted.includes('three')) {
        await h.page.addStyleTag({ content: '.low, .menu { visibility: hidden; }' });
        cut.push((await h.page.screenshot({ clip: { x: 220, y: 90, width: 840, height: 640 } })).toString('base64'));
        await h.page.addStyleTag({ content: '.low, .menu { visibility: visible !important; }' });
      }
      if (!isAsked) continue;
      const spot = await h.page.evaluate((id) => {
        const canvas = document.querySelector('[data-ui="real-picture"]').getBoundingClientRect();
        const at = window.__ttg.views[0].where(id);
        return at && [canvas.left + at[0] * canvas.width, canvas.top + at[1] * canvas.height];
      }, flags.at ?? 'eye');
      const isNear = () => h.ttg((ttg) => ttg.views[0].picture.away);
      if (phone) {
        const cdp = await h.page.context().newCDPSession(h.page);
        const touch = (type, apart) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [-1, 1].map((side, id) => ({ x: spot[0] + side * apart, y: spot[1], id })) });
        await touch('touchStart', 14);
        for (let apart = 16; apart <= 14 / Number(flags.away ?? 0.3); apart += 2) await touch('touchMove', apart);
        await touch('touchEnd');
      } else {
        await h.page.mouse.move(...spot);
        for (let i = 0; i < 80 && (await isNear()) > Number(flags.away ?? 0.3); i++) await h.page.mouse.wheel(0, -60);
      }
      await settled();
      await new Promise((r) => setTimeout(r, 700));
      console.log(await h.shot(`real-${first}-close${phone ? '-390' : ''}${word}`), await isNear());
    } finally {
      await h.close();
    }
  }
}
if (cut.length === 3) {
  const h = await launch({ view: 'told' });
  try {
    const whole = await h.page.evaluate(async (all) => {
      const pictures = await Promise.all(all.map(async (one) => createImageBitmap(await (await fetch(`data:image/png;base64,${one}`)).blob())));
      const sheet = Object.assign(document.createElement('canvas'), { width: pictures.reduce((sum, { width }) => sum + width, 0), height: pictures[0].height });
      pictures.reduce((x, one) => (sheet.getContext('2d').drawImage(one, x, 0), x + one.width), 0);
      return sheet.toDataURL('image/png');
    }, cut);
    writeFileSync(`shots/real-three${word}.png`, Buffer.from(whole.split(',')[1], 'base64'));
    console.log(`shots/real-three${word}.png`);
  } finally {
    await h.close();
  }
}
