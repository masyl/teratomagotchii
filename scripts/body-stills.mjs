#!/usr/bin/env bun
/**
 * Clay pictures of Gotchii's body, without a browser (scripts/lib/clay.mjs) → shots/body-<name>.png, each from the front, his left, the back and his right.
 *   bun scripts/body-stills.mjs [names…] [--inside] [--closer] [--rough] [--size 420]      the versions of src/body/first/; none named: all, and a sheet of them
 */
import { join } from 'node:path';
import { createBody, prove } from '../src/body/index.js';
import { SHAPES as FIRST } from '../src/body/first/index.js';
import { drawClay, savePng, stack } from './lib/clay.mjs';

const args = process.argv.slice(2);
const edge = args.includes('--rough') ? 0.4 : 0.22;
const flag = (name) => args.includes(`--${name}`);
const size = Number(args[args.indexOf('--size') + 1]) || 420;
const names = args.filter((a) => FIRST[a]);
const root = join(import.meta.dirname, '..', 'shots');
const sheets = [];
for (const name of names.length ? names : Object.keys(FIRST)) {
  const recipe = FIRST[name];
  const { volume, wrong } = prove(recipe);
  const body = createBody(recipe, { inside: flag('inside') });
  const eye = body.parts.find(({ kind, open }) => kind === 'eye' && open > 0) ?? body.parts[0];
  const picture = flag('closer')
    ? drawClay(body, { size: size * 1.5, span: 9, edge: 0.13, middle: eye.position, views: [-25, 10, 45].map((turn) => ({ azimuth: (Math.atan2(eye.out[0], eye.out[2]) * 180) / Math.PI + turn, elevation: 15 })) })
    : drawClay(body, { size, edge });
  const path = join(root, `body-${name}${flag('inside') ? '-inside' : ''}${flag('closer') ? '-closer' : ''}.png`);
  savePng(path, picture);
  sheets.push(picture);
  console.log(name, volume.toFixed(0), 'cm³', wrong.length ? wrong.join('; ') : 'holds', body.parts.map(({ id, seen }) => `${id}: ${seen}`).join(', '), path);
}
if (sheets.length > 1) savePng(join(root, `body-first${flag('inside') ? '-inside' : ''}${flag('closer') ? '-closer' : ''}.png`), stack(sheets));
