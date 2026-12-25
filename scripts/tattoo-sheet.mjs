#!/usr/bin/env bun
/**
 * The water tattoos as pictures, to be looked at:
 *   bun scripts/tattoo-sheet.mjs                 all 24, four pages of six with their names, 2400 px wide → shots/tattoos-24.png
 *   bun scripts/tattoo-sheet.mjs snail,bat 600   these alone, that many px each, and small beside it (as on him) → shots/tattoos-look.png
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';

const [asked, size = '600'] = process.argv.slice(2);
mkdirSync('shots', { recursive: true });

/** In the page: some designs, large, small, and their line. */
async function closely({ ids, size }) {
  const { tattoo } = await import('/src/tattoos/index.js');
  const across = Math.min(3, ids.length);
  const tall = size + 130;
  const sheet = new OffscreenCanvas(across * size, Math.ceil(ids.length / across) * tall);
  const g = sheet.getContext('2d');
  g.fillStyle = '#d9a088';
  g.fillRect(0, 0, sheet.width, sheet.height);
  ids.forEach((id, i) => {
    const [x, y] = [(i % across) * size, Math.floor(i / across) * tall];
    g.drawImage(tattoo(id, size).print, x, y);
    [110, 76, 48].forEach((s, k) => g.drawImage(tattoo(id, s * 2).print, x + 20 + k * 120, y + size + 8, s, s));
    g.drawImage(tattoo(id, 220).line, x + size - 120, y + size + 8, 110, 110);
  });
  return base64(sheet);
}
/** In the page: the four pages, two beside two. */
async function whole() {
  const { tattoo, SHINES } = await import('/src/tattoos/index.js');
  const { TATTOOS } = await import('/src/tattoos/strings.js');
  const { PAGES } = await import('/src/game/tattoos.js');
  const [wide, edge, cell, head, tall] = [2400, 40, 366, 96, 452];
  const page = [(wide - 3 * edge) / 2, head + 2 * tall + 22];
  const sheet = new OffscreenCanvas(wide, 2 * page[1] + 3 * edge);
  const g = sheet.getContext('2d');
  g.fillStyle = '#24465c';
  g.fillRect(0, 0, sheet.width, sheet.height);
  const font = (weight, px) => (g.font = `${weight} ${px}px ui-rounded, 'SF Pro Rounded', system-ui, sans-serif`);
  Object.entries(PAGES).forEach(([name, ids], n) => {
    const [x, y] = [edge + (n % 2) * (page[0] + edge), edge + Math.floor(n / 2) * (page[1] + edge)];
    g.fillStyle = '#f3ead7';
    g.beginPath();
    g.roundRect(x, y, ...page, 18);
    g.fill();
    g.fillStyle = ['#2f9e4f', '#3b63d6', '#d8362f', '#d9539b'][n];
    font(900, 50);
    g.textAlign = 'left';
    g.fillText(`${n + 1}  ${TATTOOS.en[`tattoos.page.${name}`]}`, x + 30, y + 66);
    ids.forEach((id, i) => {
      const [cx, cy] = [x + 18 + (i % 3) * (cell + 7), y + head + Math.floor(i / 3) * tall];
      g.fillStyle = '#fffdf8';
      g.beginPath();
      g.roundRect(cx, cy, cell, tall - 14, 12);
      g.fill();
      g.strokeStyle = 'rgb(120 90 60 / 0.25)';
      g.lineWidth = 2;
      g.stroke();
      g.drawImage(tattoo(id, 336).print, cx + (cell - 336) / 2, cy + 10);
      g.textAlign = 'center';
      g.fillStyle = '#2b2533';
      font(800, 26);
      g.fillText(TATTOOS.en[`tattoos.${id}`], cx + cell / 2, cy + 378);
      g.fillStyle = '#7a5cc0';
      font(600, 20);
      g.fillText([TATTOOS.fr[`tattoos.${id}`], SHINES[id] && TATTOOS.en[`tattoos.${SHINES[id]}`]].filter(Boolean).join('  ·  '), cx + cell / 2, cy + 410);
    });
  });
  return base64(sheet);
}
const inPage = async (sheet) => {
  const bytes = new Uint8Array(await (await sheet.convertToBlob()).arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
};

const h = await launch({ view: 'told' });
try {
  const data = await h.page.evaluate(`((base64) => (${asked ? closely : whole})(${JSON.stringify({ ids: asked?.split(','), size: Number(size) })}))(${inPage})`);
  const file = `shots/${asked ? 'tattoos-look' : 'tattoos-24'}.png`;
  writeFileSync(file, Buffer.from(data, 'base64'));
  console.log(file);
} finally {
  await h.close();
}
