#!/usr/bin/env node
/**
 * Thumbnail check (plain node, no browser):
 *
 *   npm run check:thumbs
 *
 * - Every pose and emote has public/thumbs/{poses,emotes}/<id>.png: a THUMB_SPEC.size square RGBA
 *   PNG (transparent background). A missing or malformed one fails.
 * - Stale ones (rendered from another pose, clip or spec than the current one, by the hash each PNG
 *   carries) and files no pose or emote uses are reported as warnings.
 *
 * Fix with `npm run thumbs` (all) or `npm run thumbs -- --stale` (only what this reports).
 * Exits with code 1 if any check fails.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCE_KEY, pngInfo, sourceHash, thumbItems } from './thumbs-lib.mjs';
import { THUMB_DIR, THUMB_SPEC } from '../src/render/thumbSpec.js';

const publicDir = resolve(dirname(fileURLToPath(import.meta.url)), '../public');
const RGBA = 6;

let failures = 0;
let warnings = 0;
const fail = (text) => {
  failures++;
  console.log(`FAIL ${text}`);
};
const warn = (text) => {
  warnings++;
  console.log(`warn ${text}`);
};

const items = thumbItems();
let fresh = 0;
for (const item of items) {
  const file = resolve(publicDir, item.file);
  const name = `${item.kind.slice(0, -1)} "${item.id}"`;
  if (!existsSync(file)) {
    fail(`${name} has no thumbnail (public/${item.file})`);
    continue;
  }
  let info;
  try {
    info = pngInfo(readFileSync(file));
  } catch (error) {
    fail(`public/${item.file}: ${error.message}`);
    continue;
  }
  const { size } = THUMB_SPEC;
  if (info.width !== size || info.height !== size) fail(`public/${item.file} is ${info.width}×${info.height}, not ${size}×${size}`);
  else if (info.colorType !== RGBA) fail(`public/${item.file} has no alpha channel (PNG colour type ${info.colorType}, not 6)`);
  else if (info.text[SOURCE_KEY] !== sourceHash(item)) warn(`${name}: thumbnail is stale (its ${item.kind === 'poses' ? 'pose' : 'clip'} or the spec changed since)`);
  else fresh++;
}

// Files nothing uses (a pose renamed or removed).
const used = new Set(items.map((item) => item.file));
for (const kind of ['poses', 'emotes']) {
  const dir = join(publicDir, THUMB_DIR, kind);
  if (!existsSync(dir)) continue;
  for (const entry of readdirSync(dir)) {
    const file = `${THUMB_DIR}/${kind}/${entry}`;
    if (!used.has(file)) warn(`public/${file} belongs to no ${kind === 'poses' ? 'pose' : 'emote'}`);
  }
}

console.log(`${fresh}/${items.length} thumbnails up to date${warnings ? `, ${warnings} warning(s)` : ''}${failures ? `, ${failures} failure(s)` : ''}.`);
if (failures || warnings) console.log('Re-render with: npm run thumbs -- --stale');
if (failures) process.exitCode = 1;
