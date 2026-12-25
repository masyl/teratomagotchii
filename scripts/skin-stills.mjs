#!/usr/bin/env bun
/**
 * The real skin in pictures to be looked at (docs/BODY.md part 10, body-skin), all of them from one browser: hair and parts are the stand-ins, or none.
 *
 *   bun scripts/skin-stills.mjs <shot> [<shot> …] [--name word]
 *
 * A shot: words with a colon and commas between them, "slumps,lamp,turn:20,rise:15,close:eye:0.25,tone:#4a2c1e,wet:0.8,inside,bare,level:light,size:800x600".
 *   slumps rises spreads · lamp day behind torch: the light · turn, rise: from where · away: 1 is all of him · close:<part>:<away>, or close:<az>/<el>:<away>, that spot in the middle
 *   tone, wet, dirt, dry, flush · inside · bare: without hair and parts · dent:<az>/<el>:<cm> · pull:<wide>:<tall> · level · size · as:<word>, in the name of the picture
 * → shots/skin-<n>-<words>.png, and shots/skin-<name>.png with all of them on one sheet.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--name');
const sheet = at < 0 ? null : args.splice(at, 2)[1];
const shots = args.map((text) => {
  const shot = { name: 'slumps', light: 'lamp', turn: 0, rise: 14, away: 1, look: {}, level: 'full', size: [1200, 900], text };
  for (const word of text.split(',')) {
    const [key, a, b] = word.split(':');
    if (['slumps', 'rises', 'spreads'].includes(key)) shot.name = key;
    else if (['lamp', 'day', 'behind', 'torch'].includes(key)) shot.light = key;
    else if (['turn', 'rise', 'away'].includes(key)) shot[key] = Number(a);
    else if (key === 'close') Object.assign(shot, { close: a, away: Number(b ?? 0.3) });
    else if (key === 'tone') shot.look.tone = a;
    else if (['wet', 'dirt', 'dry', 'flush'].includes(key)) shot.look[key] = Number(a);
    else if (['inside', 'bare'].includes(key)) shot[key] = true;
    else if (key === 'dent') shot.dent = { at: a.split('/').map(Number), deep: Number(b ?? 1.2) };
    else if (key === 'pull') shot.pull = { wide: Number(a), tall: Number(b ?? 1) };
    else if (key === 'level') shot.level = a;
    else if (key === 'size') shot.size = a.split('x').map(Number);
    else if (key === 'as') shot.as = a;
    else throw new Error(`no such word: ${word}`);
  }
  return shot;
});

mkdirSync('shots', { recursive: true });
const game = await launch({ view: 'told', withEngine: true, size: [1200, 900] });
try {
  const pictures = [];
  for (const [i, shot] of shots.entries()) {
    const told = await game.page.evaluate(async (shot) => {
      const { drawSkin } = await import('/scripts/lib/skin-shot.js');
      return drawSkin(shot);
    }, shot);
    const file = `shots/skin-${sheet ? `${sheet}-` : ''}${shot.as ?? i + 1}.png`;
    writeFileSync(file, Buffer.from(told.picture.split(',')[1], 'base64'));
    pictures.push(told.picture);
    console.log(`${file}: ${shot.text} (made in ${told.made} ms${told.error ? `, WebGL error ${told.error}` : ''})`);
  }
  if (sheet && pictures.length > 1) {
    const all = await game.page.evaluate(async (list) => {
      const images = await Promise.all(list.map((src) => new Promise((done) => { const one = new Image(); one.onload = () => done(one); one.src = src; })));
      const wide = Math.min(2, images.length);
      const w = 1000;
      const h = Math.round((w * images[0].height) / images[0].width);
      const canvas = Object.assign(document.createElement('canvas'), { width: w * wide, height: h * Math.ceil(images.length / wide) });
      const c = canvas.getContext('2d');
      images.forEach((one, i) => c.drawImage(one, (i % wide) * w, Math.floor(i / wide) * h, w, h));
      return canvas.toDataURL('image/png');
    }, pictures);
    writeFileSync(`shots/skin-${sheet}.png`, Buffer.from(all.split(',')[1], 'base64'));
  }
} finally {
  await game.close();
}
